import { readSmallBodyReports } from './smallBodies';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RAD } from '../../src/core/math/angles';
import { add, angleBetween, scale, sub, type Vec3 } from '../../src/core/math/vec3';
import { systemState } from '../../src/core/ephemeris/system';
import { orbitNormal } from '../../src/core/ephemeris/conic';
import { elementsAt } from '../../src/core/ephemeris/planetApprox';
import { poleEcliptic } from '../../src/core/frames/rotation';
import { EphemerisTableSchema, type ChebyshevFile, type EphemerisTable, type ExhibitRef, type ImageryFile } from '../../src/core/catalog/schema';
import { imagerySpec } from '../textures/manifest';
import { toSource } from '../sources/registry';
import { chebyshevRange } from '../../src/core/ephemeris/chebyshev';
import type { FetchedText } from '../lib/fetchCached';
import { checks as dwarfChecks, dwarfPages, tables as dwarfTables } from '../../src/test/dwarfCatalog';
import { DESCRIPTION_PAGES } from '../sources/nasaScience';
import type { HorizonsMoonCheck, HorizonsReference } from '../sources/horizons';
import { SATELLITE_SYNC_NOTE } from '../sources/nssdcSatelliteSheet';
import { parseGmKernel } from '../sources/naifGm';
import type { EphemerisCheck } from '../lib/tableCheck';
import { buildSolarSystem, centreCheck } from './buildSolarSystem';
import { MOON_SPECS } from './moonSpecs';
import { validateOutput } from './validate';

const fixture = (name: string): FetchedText => ({ text: readFileSync(`pipeline/fixtures/${name}`, 'utf8'), retrievedAt: '2026-10-04', fromCache: true });
const descriptions = Object.fromEntries(
  Object.keys(DESCRIPTION_PAGES).map((id) => [id, { text: `<meta name="description" content="Test description for ${id}.">`, retrievedAt: '2026-10-04', fromCache: true }]),
) as Record<keyof typeof DESCRIPTION_PAGES, FetchedText>;
const horizons = JSON.parse(readFileSync('pipeline/reference/horizons-heliocentric.json', 'utf8')) as HorizonsReference;
const moonTable = JSON.parse(readFileSync('public/data/solar-system/ephemeris/moon.json', 'utf8')) as ChebyshevFile;
const moonCheck = JSON.parse(readFileSync('pipeline/reference/horizons-moon-check.json', 'utf8')) as HorizonsMoonCheck;
const dwarfs = {
  pages: dwarfPages,
  plutoCentre: JSON.parse(readFileSync('pipeline/reference/horizons-pluto-centre.json', 'utf8')) as HorizonsReference,
};
// Include all committed tables and checks so a missing orbit fails the assembly test.
const ephemerisTables = new Map<string, EphemerisTable>(MOON_SPECS.map(({ id }) =>
  [id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/ephemeris/${id}.json`, 'utf8')))]));
const ephemerisChecks = new Map<string, EphemerisCheck>(MOON_SPECS.map(({ id }) =>
  [id, JSON.parse(readFileSync(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8')) as EphemerisCheck]));
for (const [id, table] of dwarfTables) ephemerisTables.set(id, table);
for (const [id, check] of dwarfChecks) ephemerisChecks.set(id, check);
const smallBodyReports = readSmallBodyReports();
for (const id of smallBodyReports.keys()) {
  ephemerisTables.set(id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/ephemeris/${id}.json`, 'utf8'))));
}
const ephemeris = new Map<string, unknown>([['solar-system/ephemeris/moon.json', moonTable]]);
for (const [id, table] of ephemerisTables) ephemeris.set('solar-system/ephemeris/' + id + '.json', table);
const imagery = JSON.parse(readFileSync('public/textures/imagery.json', 'utf8')) as ImageryFile;

const inputs = { approxPos: fixture('approx_pos.html'), planetSheet: fixture('planet-factsheet.html'), sunSheet: fixture('sun-factsheet.html'), pck: fixture('pck00011.tpc'), gmKernel: fixture('gm_de440.tpc'), moonSheet: fixture('moonfact.html'), satElemPage: fixture('jpl-sat-elem-moon.html'), moonTable, moonCheck, descriptions, horizons, imagery,
  satelliteSheets: { mars: fixture('planets/marsfact.html'), jupiter: fixture('joviansatfact.html'), saturn: fixture('saturniansatfact.html'), neptune: fixture('neptuniansatfact.html') },
  satPhysPage: fixture('jpl-sats-phys.html'), ephemerisTables, ephemerisChecks, smallBodyReports, dwarfs };
const out = buildSolarSystem(inputs, '2026-10-04T12:00:00.000Z');
const body = (id: string) => out.bodies.bodies.find((b) => b.id === id)!;

describe('buildSolarSystem', () => {
  it('merges Exhibit refs and deduplicates their sources with imagery', () => {
    const ref: ExhibitRef = { file: 'solar-system/exhibit/mars.json', sha256: 'a'.repeat(64), bytes: 230,
      paletteSize: 8, reliefExaggeration: 4, elevation: null, colour: { sourceId: null, derivation: 'fixture' },
      illustrative: false, noData: null };
    const source = toSource(imagerySpec('usgs-venus-magellan-topography'), '2026-12-02');
    const merged = buildSolarSystem({ ...inputs, exhibit: { schemaVersion: 1, bodies: { mars: ref },
      sources: [source, ...imagery.sources] } }, out.bodies.generatedAt);
    expect(merged.bodies.bodies.find(body => body.id === 'mars')?.exhibit).toEqual(ref);
    expect(merged.sources.sources).toHaveLength(out.sources.sources.length + 1);
    expect(merged.sources.sources).toContainEqual(source);
  });
  it('produces valid, fully sourced output', () => {
    expect(validateOutput(out, ephemeris)).toEqual([]);
  });

  it('rejects stale corrections and wrong SBDB solutions', () => {
    const reports = structuredClone(smallBodyReports);
    const record = reports.get('halley')!;
    record.body.solution.solutionId = '99';
    expect(() => buildSolarSystem({ ...inputs, smallBodyReports: reports }, out.bodies.generatedAt)).toThrow(/SBDB/);
    record.sha256 = '0'.repeat(64);
    expect(() => buildSolarSystem({ ...inputs, smallBodyReports: reports }, out.bodies.generatedAt)).toThrow(/correction/);
  });

  it('contains all 35 bodies in catalogue order', () => {
    expect(out.bodies.bodies.map((b) => b.id)).toEqual(['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon',
      'phobos', 'deimos', 'io', 'europa', 'ganymede', 'callisto', 'mimas', 'enceladus', 'titan', 'iapetus', 'triton',
      'pluto', 'charon', 'ceres', 'vesta', 'eris', 'makemake', 'haumea', 'eros', 'itokawa', 'ryugu', 'pallas', 'psyche', 'halley', '67p']);
  });

  it('maps Jupiter facts with SI units and sources, omitting unknown values', () => {
    const j = body('jupiter');
    expect(j.facts.massKg?.value).toBeCloseTo(1.898e27, -22);
    expect(j.facts.massKg?.sourceId).toBe('nssdca-planetary-fact-sheet');
    expect(j.facts.meanDistanceFromSunKm?.value).toBe(778.5e6);
    expect(j.facts.surfacePressureBar).toBeUndefined();
    expect(j.facts.semiMajorAxisAu).toMatchObject({ value: 5.202887, sourceId: 'jpl-approx-pos' });
    expect(j.shape).toEqual({ equatorialRadiusKm: 71492, polarRadiusKm: 66854, sourceId: 'naif-pck00011' });
    expect(j.description).toEqual({ text: 'Test description for jupiter.', sourceId: 'nasa-science-jupiter' });
  });

  it('maps the Sun from the Sun fact sheet', () => {
    const s = body('sun');
    expect(s.facts.massKg?.value).toBeCloseTo(1.9884e30, -25);
    expect(s.facts.spectralType?.value).toBe('G2 V');
    expect(s.orbit).toMatchObject({ type: 'fixed', positionKm: [0, 0, 0] });
  });

  it('marks Earth as the Earth-Moon barycentre and uses calendar-derived table ranges', () => {
    const orbit = body('earth').orbit;
    if (orbit.type !== 'planet-approx') throw new Error('expected planet-approx');
    expect(orbit.represents).toBe('earth-moon-barycenter');
    expect(orbit.tables.map((t) => [t.id, t.validFromJdTdb, t.validToJdTdb])).toEqual([
      ['1800-2050', 2378496.5, 2470172.5],
      ['3000BC-3000AD', 625673.5, 2817152.5],
    ]);
  });

  it('records the error measured against Horizons, showing Neptune exceeds the JPL nominal', () => {
    const orbit = body('neptune').orbit;
    if (orbit.type !== 'planet-approx') throw new Error('expected planet-approx');
    const t1 = orbit.tables[0]!;
    expect(t1.horizonsCheck?.sampleCount).toBe(6);
    expect(t1.horizonsCheck?.sourceId).toBe('jpl-horizons');
    expect(t1.horizonsCheck!.maxDistanceErrorKm).toBeGreaterThan(t1.nominalError.distanceKm);
    expect(orbit.tables[1]!.horizonsCheck?.sampleCount).toBe(3);
  });

  it('agrees with NSSDCA obliquity within 0.15 deg (IAU poles; retrograde rotators measured from the IAU north pole)', () => {
    for (const id of ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
      const b = body(id);
      if (b.orbit.type !== 'planet-approx' || !b.rotation) throw new Error(id);
      const angle = angleBetween(poleEcliptic(b.rotation, 2451545.0), orbitNormal(elementsAt(b.orbit.tables[0]!, 2451545.0))) * RAD;
      const obliquity = b.facts.obliquityDeg!.value as number;
      const expected = obliquity > 90 ? 180 - obliquity : obliquity;
      expect(Math.abs(angle - expected), id).toBeLessThanOrEqual(0.15);
    }
  });

  it('attaches official imagery to planets and cites every image', () => {
    expect(body('earth').imagery?.color?.sourceId).toBe('nasa-blue-marble-ng');
    expect(body('saturn').imagery?.rings?.innerKm.value).toBeGreaterThan(70000);
    expect(body('venus').imagery?.color).toBeUndefined();
    expect(body('venus').imagery?.radar?.sourceId).toBe('usgs-venus-magellan-c3');
    expect(out.sources.sources.map((s) => s.id)).toEqual(expect.arrayContaining(['stsci-opal', 'nssdca-saturn-rings', 'nasa-svs-deep-star-maps']));
    expect(validateOutput(out, ephemeris)).toEqual([]);
  });

  it('adds the Moon as a satellite of Earth', () => {
    const m = body('moon');
    expect(m).toMatchObject({ name: 'Moon', category: 'moon', parentId: 'earth', naifId: 301 });
    expect(m.orbit.type).toBe('satellite');
    expect(m.shape).toMatchObject({ equatorialRadiusKm: 1737.4, polarRadiusKm: 1737.4, sourceId: 'naif-pck00011' });
    expect(m.description).toEqual({ text: 'Test description for moon.', sourceId: 'nasa-science-moon' });
    expect(m.facts.massKg?.value).toBeCloseTo(7.346e22, -18);
    expect(m.facts.meanDistanceFromParentKm).toMatchObject({ value: 384400, sourceId: 'nssdca-moon-fact-sheet' });
    expect(m.facts.periapsisKm?.value).toBeCloseTo(363300, 0);
    expect(m.facts.apoapsisKm?.value).toBeCloseTo(405500, 0);
    expect(m.facts.synodicPeriodDays?.value).toBe(29.53);
    expect(m.facts.orbitalPeriodDays).toMatchObject({ value: 27.3217, note: 'About Earth.' });
    expect(m.facts.equatorialDiameterKm).toMatchObject({ value: 3475, sourceId: 'nssdca-planetary-fact-sheet' });
    expect(m.facts.moonCount?.value).toBe(0);
    expect(m.facts.hasGlobalMagneticField?.value).toBe(false);
    expect(validateOutput(out, ephemeris)).toEqual([]);
  });

  it('the Moon has no heliocentric orbit facts', () => {
    const keys = Object.keys(body('moon').facts);
    for (const k of ['meanDistanceFromSunKm', 'perihelionKm', 'aphelionKm', 'semiMajorAxisAu']) expect(keys).not.toContain(k);
  });

  it('μ is 0.01215 to 4 significant figures, cited to the NAIF GM kernel', () => {
    const orbit = body('moon').orbit;
    if (orbit.type !== 'satellite') throw new Error('expected satellite');
    expect(Number(orbit.barycentre!.massRatio.value)).toBeCloseTo(0.01215, 5);
    expect(orbit.barycentre!.massRatio.sourceId).toBe('naif-gm-de440');
    expect(out.sources.sources.find((s) => s.id === 'naif-gm-de440')?.publisher).toMatch(/NAIF/);
    expect(out.sources.sources.map((s) => s.id)).toEqual(expect.arrayContaining(['jpl-sats-elem', 'nssdca-moon-fact-sheet', 'nasa-science-moon']));
  });

  it("the Moon's table check is ≤ 1 km and spans the committed table's range", () => {
    const orbit = body('moon').orbit;
    if (orbit.type !== 'satellite') throw new Error('expected satellite');
    const range = chebyshevRange(moonTable);
    expect([orbit.table.validFromJdTdb, orbit.table.validToJdTdb]).toEqual([range.fromJdTdb, range.toJdTdb]);
    expect(orbit.table.horizonsCheck).toEqual({ ...moonCheck.heldOutSummary, sourceId: 'jpl-horizons' });
    expect(orbit.table.horizonsCheck.maxDistanceErrorKm).toBeLessThanOrEqual(1);
    expect(orbit.meanElements).toMatchObject({ aKm: 384400, e: 0.0554, sourceId: 'jpl-sats-elem', validFromJdTdb: 625673.5, validToJdTdb: 2817152.5 });
    expect(orbit.meanElements?.note).toContain('not intended for ephemeris computation');
  });

  it('counts only the held-out samples inside the table (odd 3-hour samples, one every 6 hours)', () => {
    const range = chebyshevRange(moonTable);
    expect(moonCheck.heldOutSummary.sampleCount).toBe(Math.round((range.toJdTdb - range.fromJdTdb) / 0.25));
  });

  it('measures the mean elements against Horizons outside 1800-2050 only', () => {
    const orbit = body('moon').orbit;
    if (orbit.type !== 'satellite') throw new Error('expected satellite');
    const check = orbit.meanElements?.horizonsCheck!;
    expect(check.sampleCount).toBe(3);
    expect(check.maxAngularErrorArcsec).toBeGreaterThan(0);
    expect(check.sourceId).toBe('jpl-horizons');
  });

  it("Earth carries a 3-D centre check against Horizons' Earth centre, no smaller than the radial-only figure (2,190 km)", () => {
    const orbit = body('earth').orbit;
    if (orbit.type !== 'planet-approx') throw new Error('expected planet-approx');
    const check = orbit.centreCheck!;
    expect(check.sampleCount).toBe(6);
    expect(check.sourceId).toBe('jpl-horizons');
    expect(check.maxDistanceErrorKm).toBeGreaterThanOrEqual(2190);
    expect(check.maxDistanceErrorKm).toBeLessThan(2 * orbit.tables[0]!.nominalError.distanceKm);
  });

  it('draws Mars, Jupiter, Saturn and Neptune as system barycentres, each with a centre check; Uranus stays a planet', () => {
    for (const id of ['mars', 'jupiter', 'saturn', 'neptune']) {
      const orbit = body(id).orbit;
      if (orbit.type !== 'planet-approx') throw new Error(id);
      expect(orbit.represents, id).toBe('system-barycentre');
      expect(orbit.centreCheck?.sampleCount, id).toBe(6);
      expect(orbit.centreCheck?.sourceId, id).toBe('jpl-horizons');
    }
    const uranus = body('uranus').orbit;
    if (uranus.type !== 'planet-approx') throw new Error('uranus');
    expect(uranus.represents).toBe('planet');
    expect(uranus.centreCheck).toBeUndefined();
  });

  it('measures the centre distance in 3-D, so a sideways offset at the same heliocentric distance counts in full', () => {
    const jupiter = body('jupiter');
    const bodies = out.bodies.bodies.filter((b) => b.id !== 'jupiter').concat(jupiter);
    const sample = horizons.samples.find((s) => s.body === 'jupiter-centre' && s.jdTdb === 2451545.0)!;
    const p = systemState(bodies, new Map([...ephemerisTables, ['moon', moonTable]]), sample.jdTdb).get('jupiter')!.positionKm;
    // A reference 100 km sideways of the composed centre, at the same distance from the Sun.
    const r = Math.hypot(...p);
    const side: Vec3 = [-p[1], p[0], 0];
    const sideLen = Math.hypot(...side);
    const off = scale(side, 100 / sideLen);
    const moved = add(p, off);
    const ref = [...scale(moved, r / Math.hypot(...moved))] as [number, number, number];
    const sideways = Math.hypot(...sub(p, ref));
    expect(sideways).toBeGreaterThan(99.9);
    const custom = { ...horizons, samples: [{ ...sample, positionKm: ref }] };
    const check = centreCheck(bodies, new Map([...ephemerisTables, ['moon', moonTable]]), custom, 'jupiter', 'jupiter-centre');
    expect(check.sampleCount).toBe(1);
    expect(check.maxDistanceErrorKm).toBe(Math.round(sideways));
  });

  it('fails the build when the committed table does not match its held-out summary', () => {
    const bad = structuredClone(moonTable);
    bad.segments[0]![0]! += 50;
    const check: HorizonsMoonCheck = { ...moonCheck, heldOut: moonCheck.heldOut.slice(0, 5) };
    expect(() => buildSolarSystem({ ...inputs, moonTable: bad, moonCheck: check }, '2026-10-04T12:00:00.000Z')).toThrow(/held-out/);
  });

  it('checks every held-out lunar position inside the table and skips dates past its end', () => {
    const outside = { ...moonCheck.heldOut[0]!, jdTdb: moonTable.startJdTdb - 1 };
    const check = { ...moonCheck, heldOut: [outside, ...moonCheck.heldOut.slice(0, 3)] };
    expect(() => buildSolarSystem({ ...inputs, moonCheck: check }, out.bodies.generatedAt)).not.toThrow();
    expect(() => buildSolarSystem({ ...inputs, moonCheck: { ...check, heldOut: [outside] } }, out.bodies.generatedAt)).toThrow(/no samples/);
  });

  it('fails validation when the ephemeris file is missing, covers another range or cites an unknown source', () => {
    expect(validateOutput(out, new Map()).some((e) => e.includes('ephemeris file solar-system/ephemeris/moon.json not found'))).toBe(true);
    const shorter = structuredClone(moonTable);
    shorter.segments.pop();
    const file = 'solar-system/ephemeris/moon.json';
    expect(validateOutput(out, new Map([[file, shorter]])).some((e) => e.includes('covers JD'))).toBe(true);
    expect(validateOutput(out, new Map([[file, { ...moonTable, sourceId: 'nowhere' }]])).some((e) => e.includes('unknown sourceId "nowhere"'))).toBe(true);
    expect(validateOutput(out, new Map([[file, { ...moonTable, frame: 'bad' }]])).length).toBeGreaterThan(0);
  });

  describe('the eleven major moons', () => {
    const gm = parseGmKernel(fixture('gm_de440.tpc').text);
    const satellite = (id: string) => {
      const orbit = body(id).orbit;
      if (orbit.type !== 'satellite') throw new Error(`${id} must be a satellite`);
      return orbit;
    };

    it('are moons of their planets, each on its own committed table kind', () => {
      for (const spec of MOON_SPECS) expect(body(spec.id)).toMatchObject({ name: spec.name, category: 'moon', parentId: spec.parentId, naifId: spec.naifId });
      expect(satellite('io').table.kind).toBe('ellipse-segments');
      expect(satellite('europa').table.kind).toBe('orbital-harmonics');
      expect(satellite('iapetus').table.kind).toBe('chebyshev');
    });

    it("give Io its share of the Jupiter system's GM, and no mean elements", () => {
      const orbit = satellite('io');
      expect(Math.abs(Number(orbit.barycentre!.massRatio.value) - gm.get(501)! / gm.get(5)!)).toBeLessThan(1e-15);
      expect(orbit.barycentre!.massRatio).toMatchObject({ sourceId: 'naif-gm-de440', note: "Io's share of the Jupiter system mass (DE440 GM values)." });
      for (const spec of MOON_SPECS) expect(satellite(spec.id).meanElements, spec.id).toBeNull();
    });

    it('count the held-out and the dense samples in the Horizons check, and span the table', () => {
      for (const spec of MOON_SPECS) {
        const check = ephemerisChecks.get(spec.id)!;
        const orbit = satellite(spec.id);
        expect(orbit.table.horizonsCheck).toMatchObject({ sourceId: 'jpl-horizons', sampleCount: check.heldOutSummary.sampleCount + check.denseSummary.sampleCount });
        expect(orbit.table.horizonsCheck.maxDistanceErrorKm).toBe(Math.max(check.heldOutSummary.maxDistanceErrorKm, check.denseSummary.maxDistanceErrorKm));
        expect(orbit.table.file).toBe(`solar-system/ephemeris/${spec.id}.json`);
      }
    });

    it('draw the PCK triaxial radii where the first two differ, and only then', () => {
      expect(body('phobos').shape).toMatchObject({ triaxialRadiiKm: [13, 11.4, 9.1], sourceId: 'naif-pck00011' });
      for (const id of ['deimos', 'io', 'europa', 'mimas', 'enceladus', 'titan']) expect(body(id).shape.triaxialRadiiKm, id).toBeDefined();
      for (const id of ['ganymede', 'callisto', 'iapetus', 'triton']) expect(body(id).shape.triaxialRadiiKm, id).toBeUndefined();
    });

    it('cite the footnote for a synchronous rotation and mark a retrograde period', () => {
      expect(body('titan').facts.siderealRotationHours).toEqual({ value: 'Synchronous', note: SATELLITE_SYNC_NOTE, sourceId: 'nssdca-saturnian-satellite-fact-sheet' });
      expect(body('triton').facts.orbitalPeriodDays).toMatchObject({ value: 5.876854, note: 'Retrograde.' });
      expect(body('io').facts.orbitalPeriodDays?.note).toBeUndefined();
    });

    it('take the sheet values, the albedo as printed and the JPL mean radius with its sigma', () => {
      expect(body('io').facts).toMatchObject({
        geometricAlbedo: { value: 0.62, sourceId: 'nssdca-jovian-satellite-fact-sheet' },
        meanDistanceFromParentKm: { value: 421800 },
        meanRadiusKm: { value: 1821.49, uncertainty: 0.5, sourceId: 'jpl-sats-phys' },
      });
      expect(body('iapetus').facts.geometricAlbedo?.value).toBe('0.05 / 0.5');
      expect(body('iapetus').facts.massKg?.value).toBe(1.81e21);
      expect(body('phobos').facts).toMatchObject({ meanRadiusKm: { value: 11.08, uncertainty: 0.04 }, massKg: { sourceId: 'nssdca-mars-fact-sheet' } });
      expect(body('phobos').facts.siderealRotationHours?.value).toBeCloseTo(0.31891 * 24, 9);
    });

    it('register their sources: the sheets, the JPL page and a NASA Science page each', () => {
      const ids = out.sources.sources.map((s) => s.id);
      expect(ids).toEqual(expect.arrayContaining(['nssdca-mars-fact-sheet', 'nssdca-jovian-satellite-fact-sheet', 'nssdca-saturnian-satellite-fact-sheet', 'nssdca-neptunian-satellite-fact-sheet', 'jpl-sats-phys',
        ...MOON_SPECS.map((m) => `nasa-science-${m.id}`)]));
      expect(body('triton').description).toEqual({ text: 'Test description for triton.', sourceId: 'nasa-science-triton' });
    });

    it('fails the build when a sheet drops its synchronous-rotation footnote', () => {
      const neptune = { ...inputs.satelliteSheets.neptune, text: inputs.satelliteSheets.neptune.text.replace(SATELLITE_SYNC_NOTE, '') };
      expect(() => buildSolarSystem({ ...inputs, satelliteSheets: { ...inputs.satelliteSheets, neptune } }, out.bodies.generatedAt)).toThrow(/footnote/);
    });
  });

  it('fails validation when a referenced source is missing', () => {
    const broken = structuredClone(out);
    broken.sources.sources = broken.sources.sources.filter((s) => s.id !== 'naif-pck00011');
    expect(validateOutput(broken, ephemeris).some((e) => e.includes('unknown sourceId "naif-pck00011"'))).toBe(true);
  });
});
