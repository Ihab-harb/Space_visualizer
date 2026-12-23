import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Body } from '../../src/core/catalog/schema';
import { makeCatalogFiles, makeEarth, makeEllipseMoon, makeMoon } from '../../src/test/fixtures';
import type { FetchedText } from '../lib/fetchCached';
import { PLANET_SHEET_IDS } from '../sources/nssdcPlanetSheet';
import type { LandmarksFile } from '../sources/landmarks';
import { namesSourceSpec } from '../sources/namesDatabase';
import type { FieldsFile } from '../sources/fields';
import type { InteriorsFile, MissionsFile } from '../sources/quotedReference';
import { buildDetails, detailsSheet, type DetailsInputs } from './buildDetails';
import { MOON_SPECS } from './moonSpecs';
import { PLANET_SPECS } from './buildSolarSystem';

const fetched = (text: string): FetchedText => ({ text, retrievedAt: '2026-10-10', fromCache: true });
const planetSheets = Object.fromEntries(
  PLANET_SHEET_IDS.map((id) => [id, fetched(readFileSync(`pipeline/fixtures/planets/${id}fact.html`, 'utf8'))]),
) as DetailsInputs['planetSheets'];
const sunSheet = fetched(readFileSync('pipeline/fixtures/sun-factsheet.html', 'utf8'));

const PS = 'nssdca-planetary-fact-sheet';
const mars: Body = {
  ...makeEarth(), id: 'mars', name: 'Mars', naifId: 499,
  facts: { hasGlobalMagneticField: { value: false, sourceId: PS } },
  shape: { equatorialRadiusKm: 3396.19, polarRadiusKm: 3376.2, sourceId: 'naif-pck00011' },
};
const bodies = [...makeCatalogFiles().bodies.bodies.filter((b) => b.id !== 'earth'), mars];

const PAGE = '<p>The crust and mantle of Mars extend about 1,566 kilometres deep according to this page text. The core of Mars has a radius of about 1,830 kilometres.</p><p>The Mariner 4 spacecraft launched on November 28, 1964 and flew past Mars on July 14, 1965.</p>';
const Q_CRUST = 'The crust and mantle of Mars extend about 1,566 kilometres deep according to this page text';
const Q_CORE = 'The core of Mars has a radius of about 1,830 kilometres';
const Q_MARINER = 'The Mariner 4 spacecraft launched on November 28, 1964 and flew past Mars on July 14, 1965';
const src = { id: 'test-page', title: 'Test page', publisher: 'NASA', url: 'https://science.nasa.gov/test', license: 'NASA public domain' };

const interiors = (quote = Q_CORE): InteriorsFile => ({
  sources: [src],
  bodies: {
    mars: {
      layers: [
        { id: 'crust-mantle', name: 'Crust and mantle', from: 'depth', outer: { min: 0, max: 0, sourceId: 'test-page', quote: Q_CRUST }, inner: { min: 1566, max: 1566, sourceId: 'test-page', quote: Q_CRUST }, state: 'solid', composition: null, uncertain: false },
        { id: 'core', name: 'Core', from: 'radius', outer: { min: 1830, max: 1830, sourceId: 'test-page', quote }, inner: { min: 0, max: 0, sourceId: 'test-page', quote }, state: 'liquid', composition: null, uncertain: true },
      ],
    },
  },
});
const missions: MissionsFile = {
  sources: [src],
  bodies: {
    mars: {
      discovery: { kind: 'antiquity', sourceId: 'test-page', quote: Q_CRUST },
      missions: [{ id: 'mariner-4', name: 'Mariner 4', agency: 'NASA', type: 'flyby', launchDate: '1964-11-28', arrivalDate: '1965-07-14', endDate: null, outcome: 'success', sourceId: 'test-page', quotes: [Q_MARINER] }],
    },
  },
};

const rows = [
  { name: 'Olympus Mons', clean_name: 'Olympus Mons', approvaldt: '1973/01/01 00:00:00', origin: 'Classical albedo feature', diameter: '648.9', center_lon: '226.2', center_lat: '18.65', type: 'Mons, montes', approval: 'Adopted by IAU' },
];

function inputs(over: Partial<DetailsInputs> = {}): DetailsInputs {
  return {
    bodies,
    existingSourceIds: new Set(makeCatalogFiles().sources.sources.map((s) => s.id)),
    planetSheets, sunSheet, moonSheet: fetched(readFileSync('pipeline/fixtures/moonfact.html', 'utf8')),
    gazetteer: { mars: { rows, retrievedAt: '2026-10-09' } },
    interiors: interiors(), missions, fields: { sources: [], bodies: {} },
    curatedPages: new Map([['test-page', fetched(PAGE)]]),
    landmarks: { sources: [], types: {}, bodies: {} }, earthPositions: new Map(),
    ...over,
  };
}
const build = (over?: Partial<DetailsInputs>) => buildDetails(inputs(over), '2026-10-10T00:00:00.000Z');

describe('detailsSheet', () => {
  it('maps every body to its fact sheet through a table', () => {
    expect(detailsSheet('sun')).toEqual({ kind: 'sun', sheet: 'sun', sourceId: 'nssdca-sun-fact-sheet' });
    expect(detailsSheet('moon')).toEqual({ kind: 'earth-moon', sheet: 'moon', sourceId: 'nssdca-moon-fact-sheet' });
    for (const p of PLANET_SPECS) expect(detailsSheet(p.id)).toEqual({ kind: 'planet', sheet: p.id, sourceId: `nssdca-${p.id}-fact-sheet` });
    expect(detailsSheet('phobos')).toEqual({ kind: 'satellite', sheet: 'mars', sourceId: 'nssdca-mars-fact-sheet' });
    expect(detailsSheet('io')).toEqual({ kind: 'satellite', sheet: 'jupiter', sourceId: 'nssdca-jovian-satellite-fact-sheet' });
    expect(detailsSheet('titan')?.sourceId).toBe('nssdca-saturnian-satellite-fact-sheet');
    expect(detailsSheet('triton')?.sourceId).toBe('nssdca-neptunian-satellite-fact-sheet');
    for (const m of MOON_SPECS) expect(detailsSheet(m.id)?.kind).toBe('satellite');
    expect(detailsSheet('charon')?.sourceId).toBe('nssdca-pluto-fact-sheet');
    expect(detailsSheet('vesta')?.sourceId).toBe('nssdca-asteroid-fact-sheet');
    expect(detailsSheet('eris')?.sourceId).toBe('nasa-science-eris');
    expect(detailsSheet('unknown')).toBeNull();
  });
});

describe('buildDetails for a satellite', () => {
  const io = { ...makeEllipseMoon('io', 'jupiter'), name: 'Io', facts: { meanRadiusKm: { value: 1821.49, sourceId: 'jpl-sats-phys', uncertainty: 0.5 } } } as Body;
  const ioRows = [
    row2('Loki Patera', '202', '12.4', '308.9'),
    row2('Pele', '29', '-18.7', '255.2'),
  ];
  function row2(name: string, d: string, lat: string, lon: string) {
    return { name, clean_name: name, approvaldt: '1997/01/01 00:00:00', origin: 'Named for a fire god', diameter: d, center_lon: lon, center_lat: lat, type: 'Patera, paterae', approval: 'Adopted by IAU' };
  }
  const withIo = (over: Partial<DetailsInputs> = {}) => build({ bodies: [...bodies, io], gazetteer: { mars: { rows, retrievedAt: '2026-10-09' }, io: { rows: ioRows, retrievedAt: '2026-12-11' } }, ...over });

  it('gives a moon with no curated data an unstated field, no atmosphere, no interior and its Gazetteer features', () => {
    const { details, sources, errors } = withIo();
    const d = details.find((x) => x.bodyId === 'io')!;
    expect(errors).toEqual([]);
    expect(d.magnetosphere).toEqual({ kind: 'unstated' });
    expect(d.atmosphere).toBeNull();
    expect(d.interior).toBeNull();
    expect(d.features!.items.map((i) => i.name)).toEqual(['Loki Patera', 'Pele']);
    expect(d.features!.sourceId).toBe('usgs-gazetteer-io');
    expect(d.missions).toEqual([]);
    expect(d.landmarks).toEqual([]);
    expect(sources.map((x) => x.id)).toContain('usgs-gazetteer-io');
  });

  it('positions a landmark from a Gazetteer feature that has no diameter, with no size source', () => {
    const rows0 = [...ioRows, { ...row2('Tuonela Planitia', '0.000000000000000', '35', '10') }];
    const q = 'Io has plains named for places.';
    const lm = { sources: [{ id: 'lm-page', title: 'T', publisher: 'NASA', url: 'https://science.nasa.gov/lm', license: 'NASA public domain' }], types: {}, bodies: { io: [{ name: 'Tuonela Planitia', quote: q, sourceId: 'lm-page' }] } } as unknown as LandmarksFile;
    const { details, errors } = withIo({ gazetteer: { mars: { rows, retrievedAt: '2026-10-09' }, io: { rows: rows0, retrievedAt: '2026-12-11' } }, landmarks: lm, curatedPages: new Map([['test-page', fetched(PAGE)], ['lm-page', fetched(`<p>${q}</p>`)]]) });
    expect(errors).toEqual([]);
    const l = details.find((d) => d.bodyId === 'io')!.landmarks[0]!;
    expect(l).toMatchObject({ name: 'Tuonela Planitia', latDeg: 35, lonDegE: 10, diameterKm: null, sizeSourceId: null });
  });

  it('reports a moon whose Gazetteer file is missing', () => {
    const { errors } = withIo({ gazetteer: { mars: { rows, retrievedAt: '2026-10-09' } } });
    expect(errors).toContain('details/io.json: no Gazetteer data');
  });

  it('writes one details file per catalogue body, in catalogue order', () => {
    expect(withIo().details.map((x) => x.bodyId)).toEqual(['sun', 'jupiter', 'mars', 'io']);
  });

  it('reports a body with no fact sheet in the tables', () => {
    const odd = { ...io, id: 'zork', name: 'Zork' } as Body;
    expect(build({ bodies: [...bodies, odd] }).errors).toContain('details/zork.json: no fact sheet for this body');
  });

  it('reports a body in fields.json that is not in the catalogue', () => {
    const fields: FieldsFile = { sources: [], bodies: { ghost: {} } };
    expect(build({ fields }).errors).toContain('fields.json: ghost is not a body in the catalogue');
  });

  it("gives a moon its curated atmosphere as a quoted note, with no gases, and a curated field sentence", () => {
    const AQ = 'Sulfur dioxide is the primary constituent of a thin atmosphere on Io.';
    const FQ = 'This sentence says that Io has a field of some kind.';
    const pageSrc = { id: 'io-page', title: 'Io', publisher: 'NASA', url: 'https://science.nasa.gov/io-test', license: 'NASA public domain' };
    const interiorsFile: InteriorsFile = { sources: [src, pageSrc], bodies: { ...interiors().bodies, io: { layers: [], atmosphere: { kind: 'atmosphere', sourceId: 'io-page', quote: AQ }, magneticField: { sourceId: 'io-page', quote: FQ, text: FQ } } } };
    const { details, errors } = withIo({ interiors: interiorsFile, curatedPages: new Map([['test-page', fetched(PAGE)], ['io-page', fetched(`<p>${AQ} ${FQ}</p>`)]]) });
    expect(errors).toEqual([]);
    const d = details.find((x) => x.bodyId === 'io')!;
    expect(d.atmosphere).toEqual({ basis: 'quoted', kind: 'atmosphere', major: [], minor: [], note: { text: AQ, sourceId: 'io-page' } });
    expect(d.magnetosphere).toEqual({ kind: 'other', note: { text: FQ, sourceId: 'io-page' } });
    expect(d.interior).toBeNull();
  });

  it('reports a curated atmosphere or field sentence on a body whose sheet already gives them', () => {
    const FQ = 'The crust and mantle of Mars extend about 1,566 kilometres deep according to this page text';
    const file: InteriorsFile = { sources: [src], bodies: { mars: { ...interiors().bodies.mars!, magneticField: { sourceId: 'test-page', quote: FQ, text: FQ }, atmosphere: { kind: 'atmosphere', sourceId: 'test-page', quote: FQ } } } };
    const { errors } = build({ interiors: file });
    expect(errors).toContain('interiors.json: mars magneticField is redundant because this body takes its field from its fact sheet');
    expect(errors).toContain('interiors.json: mars atmosphere is redundant because this body takes its atmosphere from its fact sheet');
  });
});

describe('buildDetails', () => {
  it('builds Mars: no field, parsed atmosphere, features and depth-converted interior', () => {
    const { details, errors } = build();
    const m = details.find((d) => d.bodyId === 'mars')!;
    expect(m.magnetosphere).toEqual({ kind: 'none', sourceId: PS });
    expect(m.atmosphere!.major.find((g) => g.formula === 'CO2')!.amount).toBe(95.1);
    expect(m.features!.items[0]!.name).toBe('Olympus Mons');
    expect(m.features!.sourceId).toBe('usgs-gazetteer-mars');
    expect(m.interior!.layers[0]!.outerRadiusKm).toEqual({ min: 3389.5, max: 3389.5, sourceId: 'test-page', from: 'depth', stated: { min: 0, max: 0 } });
    expect(m.interior!.layers[0]!.innerRadiusKm!.min).toBeCloseTo(1823.5, 6);
    expect(m.missions[0]).not.toHaveProperty('quotes');
    expect(m.discovery).toEqual({ kind: 'antiquity', sourceId: 'test-page' });
    expect(errors).toEqual([]);
  });

  it('warns and falls back to the catalogue radius when the sheet mean radius is unreadable', () => {
    const marsSheet = fetched(planetSheets.mars.text.replace('Volumetric mean radius (km)', 'Volumetric mean radius'));
    const logs: string[] = [];
    const { details } = build({ planetSheets: { ...planetSheets, mars: marsSheet }, log: (m) => logs.push(m) });
    expect(logs.filter((l) => l.includes('mean radius not parsed'))).toHaveLength(1);
    expect(logs[0]).toMatch(/^WARN mars: mean radius not parsed from the sheet \(.+\); using the catalogue radius$/);
    expect(details.find((d) => d.bodyId === 'mars')).toBeDefined();
  });

  it('gives Jupiter a dipole field, no features and no interior', () => {
    const j = build().details.find((d) => d.bodyId === 'jupiter')!;
    expect(j.magnetosphere.kind).toBe('dipole');
    expect(j.features).toBeNull();
    expect(j.interior).toBeNull();
  });

  it('gives the Sun the other-field note and photosphere gases', () => {
    const s = build().details.find((d) => d.bodyId === 'sun')!;
    expect(s.magnetosphere.kind).toBe('other');
    expect(s.atmosphere!.basis).toMatch(/photosphere/i);
    expect(s.atmosphere!.major.length).toBeGreaterThan(0);
  });

  it('adds only referenced new sources, with retrievedAt', () => {
    const { sources, details } = build();
    const ids = sources.map((s) => s.id);
    expect(ids).toContain('nssdca-mars-fact-sheet');
    expect(ids).toContain('usgs-gazetteer-mars');
    expect(sources.find((s) => s.id === 'usgs-gazetteer-mars')!.retrievedAt).toBe('2026-10-09');
    expect(sources.find((s) => s.id === 'nssdca-mars-fact-sheet')!.retrievedAt).toBe('2026-10-10');
    expect(ids).not.toContain('usgs-gazetteer-venus');
    expect(ids).not.toContain('nssdca-sun-fact-sheet');
    const used = new Set(JSON.stringify(details).match(/"sourceId":"[^"]+"/g)!.map((s) => s.slice(12, -1)));
    for (const id of ids) expect(used.has(id)).toBe(true);
  });

  it('reports a curated quote that is not on its page', () => {
    const { errors } = build({ curatedPages: new Map([['test-page', fetched('<p>Nothing relevant here at all, sorry.</p>')]]) });
    expect(errors.some((e) => e.includes('test-page'))).toBe(true);
  });

  it('reports a collision with an existing source id', () => {
    const { errors } = build({ existingSourceIds: new Set(['test-page', ...makeCatalogFiles().sources.sources.map((s) => s.id)]) });
    expect(errors.some((e) => e.includes('collides'))).toBe(true);
  });

  it('uses the sheet mean radius (not equatorial) and converts mixed per-bound from exactly', () => {
    const earth: Body = { ...makeEarth(), shape: { equatorialRadiusKm: 6378.1366, polarRadiusKm: 6356.7519, sourceId: 'naif-pck00011' } };
    const q = (k: string) => 'The crust and mantle of Earth extend about ' + k + ' kilometres deep according to this page text';
    const page = '<p>' + q('30') + '.</p><p>' + q('3,485') + '.</p><p>The inner mantle boundary of Earth lies at 3,485 km from the centre according to this page text.</p>';
    const rq = (n: number) => ({ min: n, max: n, sourceId: 'test-page', quote: n === 30 ? q('30') : q('3,485') });
    const file: InteriorsFile = {
      sources: [src],
      bodies: { earth: { layers: [
        { id: 'crust', name: 'Crust', from: 'depth', outer: { min: 0, max: 0, sourceId: 'test-page', quote: q('30') }, inner: rq(30), state: 'solid', composition: null, uncertain: false },
        { id: 'mantle', name: 'Mantle', from: 'depth', outer: rq(30), inner: { ...rq(3485), from: 'radius' }, state: 'solid', composition: null, uncertain: false },
        { id: 'core', name: 'Core', from: 'radius', outer: rq(3485), inner: { min: 0, max: 0, sourceId: 'test-page', quote: q('3,485') }, state: 'liquid', composition: null, uncertain: false },
      ] } },
    };
    const { details, errors } = build({ bodies: [...bodies, earth], interiors: file, missions: { sources: [src], bodies: {} }, curatedPages: new Map([['test-page', fetched(page)]]) });
    expect(errors).toEqual([]);
    const l = details.find((d) => d.bodyId === 'earth')!.interior!.layers;
    expect(l[0]!.outerRadiusKm!.max).toBe(6371);
    expect(l[0]!.innerRadiusKm!.min).toBe(6341);
    expect(l[1]!.outerRadiusKm!.min).toBe(6341);
    expect(l[1]!.innerRadiusKm!.max).toBe(3485);
    // Each bound records the form its source used, with the numbers as the source states them.
    expect(l[0]!.outerRadiusKm).toMatchObject({ from: 'depth', stated: { min: 0, max: 0 } });
    expect(l[1]!.outerRadiusKm).toMatchObject({ from: 'depth', stated: { min: 30, max: 30 } });
    expect(l[1]!.innerRadiusKm).toMatchObject({ from: 'radius', min: 3485, max: 3485 });
    expect(l[1]!.innerRadiusKm).not.toHaveProperty('stated');
  });

  it('converts a percent layer to exact radii of the Sun', () => {
    const q = 'The radiative zone of the Sun extends to about 70 percent of the solar radius according to this page text';
    const page = '<p>' + q + '. The core of the Sun reaches 25 percent of the solar radius according to this page text.</p>';
    const pr = (n: number, quote = q) => ({ min: n, max: n, sourceId: 'test-page', quote });
    const q2 = 'The core of the Sun reaches 25 percent of the solar radius according to this page text';
    const file: InteriorsFile = {
      sources: [src],
      bodies: { sun: { layers: [
        { id: 'radiative', name: 'Radiative zone', from: 'percent', outer: pr(70), inner: pr(25, q2), state: 'plasma', composition: null, uncertain: false },
        { id: 'core', name: 'Core', from: 'percent', outer: pr(25, q2), inner: { min: 0, max: 0, sourceId: 'test-page', quote: q2 }, state: 'plasma', composition: null, uncertain: false },
      ] } },
    };
    const { details } = build({ interiors: file, missions: { sources: [src], bodies: {} }, curatedPages: new Map([['test-page', fetched(page)]]) });
    const l = details.find((d) => d.bodyId === 'sun')!.interior!.layers;
    expect(l[0]!.outerRadiusKm!.max).toBeCloseTo(486990, 6);
    expect(l[0]!.innerRadiusKm!.min).toBeCloseTo(173925, 6);
    expect(l[0]!.outerRadiusKm).toMatchObject({ from: 'percent', stated: { min: 70, max: 70 } });
    expect(l[0]!.innerRadiusKm).toMatchObject({ from: 'percent', stated: { min: 25, max: 25 } });
  });

  it('carries a cited layer state through as stateSourceId, and checks its quote', () => {
    const withState = (quote: string): InteriorsFile => {
      const f = interiors();
      f.bodies.mars!.layers[1]!.stateSource = { sourceId: 'test-page', quote };
      return f;
    };
    const ok = build({ interiors: withState(Q_CORE) });
    expect(ok.errors).toEqual([]);
    const layers = ok.details.find((d) => d.bodyId === 'mars')!.interior!.layers;
    expect(layers[1]!.stateSourceId).toBe('test-page');
    expect(layers[0]!).not.toHaveProperty('stateSourceId');
    expect(build({ interiors: withState('This sentence is certainly not on the page at all') }).errors.some((e) => e.includes('stateSource') || e.includes('quote not on page'))).toBe(true);
  });

  it('points a curated source at the registered source for the same page instead of listing the page twice', () => {
    const dup = { ...src, id: 'curated-mars-sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html' };
    const existing = { ...src, id: 'catalog-page', url: 'https://science.nasa.gov/catalog-page/' };
    const dupExisting = { ...src, id: 'curated-catalog-page', url: existing.url };
    const file = interiors();
    file.sources = [src, dup, dupExisting];
    file.bodies.mars!.layers[0]!.composition = { sourceId: 'curated-mars-sheet', quote: Q_CRUST, text: 'x' };
    file.bodies.mars!.layers[1]!.composition = { sourceId: 'curated-catalog-page', quote: Q_CORE, text: 'y' };
    const pages = new Map([['test-page', fetched(PAGE)], ['curated-mars-sheet', fetched(PAGE)], ['curated-catalog-page', fetched(PAGE)]]);
    const out = build({
      interiors: file, curatedPages: pages,
      existingSourceIds: new Set([...makeCatalogFiles().sources.sources.map((s) => s.id), 'catalog-page']),
      existingSourceUrls: new Map([[existing.url, 'catalog-page']]),
    });
    expect(out.errors).toEqual([]);
    const layers = out.details.find((d) => d.bodyId === 'mars')!.interior!.layers;
    expect(layers[0]!.composition!.sourceId).toBe('nssdca-mars-fact-sheet');
    expect(layers[1]!.composition!.sourceId).toBe('catalog-page');
    const ids = out.sources.map((s) => s.id);
    expect(ids).not.toContain('curated-mars-sheet');
    expect(ids).not.toContain('curated-catalog-page');
    expect(new Set(out.sources.map((s) => s.url)).size).toBe(out.sources.length);
  });

  it('lists missions in launch order, then by name', () => {
    const base = missions.bodies.mars!.missions[0]!;
    const mk = (id: string, name: string, launchDate: string) => ({ ...base, id, name, launchDate, arrivalDate: null });
    const file: MissionsFile = { sources: [src], bodies: { mars: { discovery: null, missions: [
      mk('c', 'Zeta', '1990-01-01'), mk('b', 'Beta', '1964-11-28'), mk('a', 'Alpha', '1964-11-28'),
    ] } } };
    const page = PAGE + '<p>' + 'Alpha' + '</p>';
    const out = build({ missions: file, curatedPages: new Map([['test-page', fetched(page)]]) });
    expect(out.details.find((d) => d.bodyId === 'mars')!.missions.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  describe('the Moon', () => {
    const MS = 'nssdca-moon-fact-sheet';
    const moon: Body = {
      ...makeMoon(),
      facts: { hasGlobalMagneticField: { value: false, sourceId: PS }, meanRadiusKm: { value: 1737.4, sourceId: MS } },
    };
    const MOON_PAGE = '<p>The Moon today has a very weak magnetic field according to this page text. The Moon core extends about 20 percent of the way from the Moon center to its surface.</p><p>The Apollo 8 crew launched Dec. 21, 1968 and splashed down Dec. 27, 1968 according to this page.</p>';
    const Q_FIELD = 'The Moon today has a very weak magnetic field according to this page text';
    const Q_MCORE = 'The Moon core extends about 20 percent of the way from the Moon center to its surface';
    const Q_A8 = 'The Apollo 8 crew launched Dec. 21, 1968 and splashed down Dec. 27, 1968 according to this page';
    const moonSrc = { ...src, id: 'moon-page', url: 'https://science.nasa.gov/moon/test/' };
    const moonRows = [
      { name: 'Mare Imbrium', clean_name: 'Mare Imbrium', approvaldt: '1935/01/01 00:00:00', origin: 'Latin for sea of showers', diameter: '1123', center_lon: '342.1', center_lat: '32.8', type: 'Mare, maria', approval: 'Adopted by IAU' },
      { name: 'Tycho', clean_name: 'Tycho', approvaldt: '1935/01/01 00:00:00', origin: 'Tycho Brahe', diameter: '85', center_lon: '348.7', center_lat: '-43.3', type: 'Crater, craters', approval: 'Adopted by IAU' },
    ];
    const FIELD = { sourceId: 'moon-page', quote: Q_FIELD, text: 'The Moon today has a very weak magnetic field' };
    const moonMissions = (quote = Q_A8): MissionsFile => ({
      sources: [moonSrc],
      bodies: { moon: { discovery: { kind: 'antiquity', sourceId: 'moon-page', quote: Q_FIELD }, missions: [{ id: 'apollo-8', name: 'Apollo 8', agency: 'NASA', type: 'orbiter', launchDate: '1968-12-21', arrivalDate: null, endDate: '1968-12-27', outcome: 'success', sourceId: 'moon-page', quotes: [quote] }] } },
    });
    const withMoon = (over: Partial<DetailsInputs> = {}) => {
      return build({
        bodies: [...bodies, moon],
        existingSourceIds: new Set([...makeCatalogFiles().sources.sources.map((s) => s.id), MS]),
        gazetteer: { mars: { rows, retrievedAt: '2026-10-09' }, moon: { rows: moonRows, retrievedAt: '2026-10-29' } },
        interiors: { sources: [moonSrc], bodies: {} }, missions: moonMissions(),
        curatedPages: new Map([['moon-page', fetched(MOON_PAGE)]]),
        ...over,
      });
    };

    it('builds an exosphere, an other-kind field, missions and named features from the Moon sheet and Gazetteer', () => {
      const { details, errors, sources } = withMoon({ interiors: { sources: [moonSrc], bodies: { moon: { layers: [], magneticField: FIELD } } } });
      const m = details.find((d) => d.bodyId === 'moon')!;
      expect(m.atmosphere!.kind).toBe('exosphere');
      expect(m.atmosphere!.numberDensity!.find((g) => g.name === 'Helium 4')!.amount).toBe(40000);
      expect(m.atmosphere!.numberDensity!.every((g) => g.sourceId === MS)).toBe(true);
      expect(m.magnetosphere).toEqual({ kind: 'other', note: { text: 'The Moon today has a very weak magnetic field', sourceId: 'moon-page' } });
      expect(m.features!.sourceId).toBe('usgs-gazetteer-moon');
      expect(m.features!.totalApproved.value).toBe(2);
      expect(m.features!.thresholdKm).toBe(85);
      expect(m.missions.map((x) => x.id)).toEqual(['apollo-8']);
      expect(m.discovery).toEqual({ kind: 'antiquity', sourceId: 'moon-page' });
      expect(sources.map((s) => s.id)).not.toContain(MS); // already registered in the catalogue
      expect(sources.map((s) => s.id)).toContain('usgs-gazetteer-moon');
      expect(errors).toEqual([]);
    });

    it('falls back to the Planetary Fact Sheet "no field" when no field sentence is curated', () => {
      const m = withMoon().details.find((d) => d.bodyId === 'moon')!;
      expect(m.magnetosphere).toEqual({ kind: 'none', sourceId: PS });
      expect(m.interior).toBeNull();
    });

    it('converts a percent-of-radius Moon core and checks the field sentence against its page', () => {
      const file: InteriorsFile = { sources: [moonSrc], bodies: { moon: { layers: [
        { id: 'core', name: 'Core', from: 'percent', outer: { min: 20, max: 20, sourceId: 'moon-page', quote: Q_MCORE }, inner: { min: 0, max: 0, sourceId: 'moon-page', quote: Q_MCORE }, state: 'unknown', composition: null, uncertain: false },
      ] } } };
      const ok = withMoon({ interiors: file });
      // A single core layer alone is a valid interior.
      expect(ok.details.find((d) => d.bodyId === 'moon')!.interior!.layers[0]!.outerRadiusKm!.max).toBeCloseTo(347.48, 6);
      // The Moon has no planet-sheet row: the radius is the catalogue's cited mean radius.
      expect(ok.details.find((d) => d.bodyId === 'moon')!.interior!.radiusKm).toEqual({ value: 1737.4, sourceId: MS });
      const bad: InteriorsFile = { sources: [moonSrc], bodies: { moon: { layers: file.bodies.moon!.layers, magneticField: { sourceId: 'moon-page', quote: 'This sentence about the magnetic field is not on the page', text: 'x' } } } };
      expect(withMoon({ interiors: bad }).errors.join()).toContain('magneticField');
    });
  });

  describe('paper sources, estimate and illustrative layers (ADR 0009)', () => {
    const PQ = 'In this model the envelope spans from 100% to 50% of the planetary radius';
    const paperSrc = { id: 'paper-x', title: 'A paper', publisher: 'Nature', url: 'https://doi.org/10.1038/x1', license: 'Peer-reviewed article; quoted under fair use', kind: 'paper' as const, doi: '10.1038/x1', journal: 'Nature', quoteUrl: 'https://arxiv.org/abs/1' };
    const file = (): InteriorsFile => ({
      sources: [paperSrc],
      bodies: { mars: { layers: [
        { id: 'envelope', name: 'Envelope', from: 'percent', sizeKind: 'estimate', estimate: true, outer: { min: 100, max: 100, sourceId: 'paper-x', quote: PQ }, inner: { min: 50, max: 50, sourceId: 'paper-x', quote: PQ }, state: 'unknown', composition: null, uncertain: true },
        { id: 'core', name: 'Core', from: 'radius', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: true },
      ] } },
    });
    const run = (f = file()) => build({
      interiors: f, missions: { sources: [], bodies: {} },
      curatedPages: new Map([['paper-x', fetched('<p>' + PQ + ' in the published article.</p>')]]),
    });
    it('converts an estimate percent bound like M2b.1, keeps stated, and passes an illustrative layer through', () => {
      const { details, errors } = run();
      expect(errors).toEqual([]);
      const [env, core] = details.find((d) => d.bodyId === 'mars')!.interior!.layers;
      expect(env).toMatchObject({ sizeKind: 'estimate', estimate: true, from: 'percent' });
      expect(env!.outerRadiusKm).toEqual({ min: 3389.5, max: 3389.5, sourceId: 'paper-x', from: 'percent', stated: { min: 100, max: 100 } });
      expect(env!.innerRadiusKm).toEqual({ min: 1694.75, max: 1694.75, sourceId: 'paper-x', from: 'percent', stated: { min: 50, max: 50 } });
      expect(core).toEqual({ id: 'core', name: 'Core', from: 'radius', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: true });
    });
    it('registers the paper with the Source fields only (url is the DOI, publisher the journal)', () => {
      const { sources } = run();
      const s = sources.find((x) => x.id === 'paper-x')!;
      expect(s).toEqual({ id: 'paper-x', title: 'A paper', publisher: 'Nature', url: 'https://doi.org/10.1038/x1', license: 'Peer-reviewed article; quoted under fair use', retrievedAt: '2026-10-10' });
    });
    it('fails the build for a paper on an unlisted journal or a quote off the fetched page', () => {
      const f = file();
      f.sources = [{ ...paperSrc, journal: 'Blog of Space', publisher: 'Blog of Space' }];
      expect(run(f).errors.join()).toMatch(/not in the trusted list/);
      const g = build({ interiors: file(), missions: { sources: [], bodies: {} }, curatedPages: new Map([['paper-x', fetched('<p>nothing relevant here at all</p>')]]) });
      expect(g.errors.join()).toMatch(/quote not on page of paper-x/);
    });
    it('carries a gradual boundary as its cited source only, and records the radius the bounds were converted with', () => {
      const GQ = 'In this model the core is dilute, with no clear boundary to the envelope above it';
      const f = file();
      f.bodies.mars!.layers[1] = { ...f.bodies.mars!.layers[1]!, estimate: true, gradual: { sourceId: 'paper-x', quote: GQ } };
      const { details, errors } = build({
        interiors: f, missions: { sources: [], bodies: {} },
        curatedPages: new Map([['paper-x', fetched('<p>' + PQ + ' in the published article. ' + GQ + '.</p>')]]),
      });
      expect(errors).toEqual([]);
      const interior = details.find((d) => d.bodyId === 'mars')!.interior!;
      expect(interior.layers[1]).toMatchObject({ id: 'core', gradual: { sourceId: 'paper-x' } });
      expect(interior.layers[1]!.gradual).not.toHaveProperty('quote');
      expect(interior.layers[0]).not.toHaveProperty('gradual');
      // Mars: the Planetary Fact Sheet's mean radius, cited to that sheet.
      expect(interior.radiusKm).toEqual({ value: 3389.5, sourceId: 'nssdca-mars-fact-sheet' });
      const sun = run().details.find((d) => d.bodyId === 'sun')!;
      expect(sun.interior).toBeNull();
    });
    it('an all-illustrative interior builds', () => {
      const f = file();
      f.bodies.mars!.layers = [{ id: 'a', name: 'A', from: 'radius', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: true }, { id: 'b', name: 'B', from: 'radius', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: true }];
      const { details, errors } = run(f);
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'mars')!.interior!.layers).toHaveLength(2);
    });
  });

  describe('landmarks', () => {
    const Q_EARTH_POS = 'The test peak stands at 43.31° S, 11.36° W on the plain';
    const LPAGE = '<p>The test peak stands at 43.31° S, 11.36° W on the plain. Tycho is a bright young crater seen well from Earth. Olympus Mons is a very tall volcano on the planet Mars. Mons, montes MO Mountain Oceanus, oceani OC A very large dark area on the moon. Crater, craters CR A circular depression Dorsum, dorsa DO Ridge</p>';
    const Q_TYCHO = 'Tycho is a bright young crater seen well from Earth';
    const Q_OLY = 'Olympus Mons is a very tall volcano on the planet Mars';
    const Q_MONS = 'Mons, montes MO Mountain Oceanus, oceani OC A very large dark area on the moon';
    const Q_CRATER = 'Crater, craters CR A circular depression Dorsum, dorsa DO Ridge';
    const lsrc = { id: 'lm-page', title: 'Landmark page', publisher: 'NASA', url: 'https://science.nasa.gov/landmarks', license: 'NASA public domain' };
    const file = (over: Partial<LandmarksFile> = {}): LandmarksFile => ({
      sources: [lsrc],
      types: { Mons: { meaning: 'Mountain', sourceId: 'lm-page', quote: Q_MONS } },
      bodies: { mars: [{ name: 'Olympus Mons', sourceId: 'lm-page', quote: Q_OLY }] },
      ...over,
    });
    const moonRows = [
      ...Array.from({ length: 205 }, (_, i) => ({ name: `Big ${i}`, clean_name: `Big ${i}`, approvaldt: '1973/01/01 00:00:00', origin: 'Test', diameter: String(1000 - i), center_lon: '10', center_lat: '5', type: 'Crater, craters', approval: 'Adopted by IAU' })),
      { name: 'Tycho', clean_name: 'Tycho', approvaldt: '1935/01/01 00:00:00', origin: 'Danish astronomer', diameter: '85', center_lon: '-11.36', center_lat: '-43.31', type: 'Crater, craters', approval: 'Adopted by IAU' },
    ];
    const pagesWithLandmarks = () => new Map([['test-page', fetched(PAGE)], ['lm-page', fetched(LPAGE)]]);
    const moon: Body = { ...makeMoon(), facts: { hasGlobalMagneticField: { value: false, sourceId: PS } } };
    const withLandmarks = (lm: LandmarksFile) => build({
      bodies: [...bodies, moon],
      existingSourceIds: new Set([...makeCatalogFiles().sources.sources.map((x) => x.id), 'nssdca-moon-fact-sheet']), // the catalogue registers the Moon sheet
      landmarks: lm,
      gazetteer: { mars: { rows, retrievedAt: '2026-10-09' }, moon: { rows: moonRows, retrievedAt: '2026-10-09' } },
      curatedPages: pagesWithLandmarks(),
    });
    const earthFile = (position: object) => file({ types: {}, bodies: { earth: [{ name: 'Test Peak', ...((position as { kind: string }).kind === 'quoted' ? { type: 'Summit' } : {}), sourceId: 'lm-page', quote: Q_TYCHO, position: position as never }] } });

    it('fills a Gazetteer landmark from the Gazetteer by name, in file order', () => {
      const lm = file({ types: {}, bodies: { moon: [{ name: 'Tycho', sourceId: 'lm-page', quote: Q_TYCHO }, { name: 'Big 3', sourceId: 'lm-page', quote: Q_TYCHO }] } });
      const { details, errors } = withLandmarks(lm);
      expect(errors).toEqual([]);
      const moon = details.find((d) => d.bodyId === 'moon')!;
      expect(moon.features!.items.some((i) => i.name === 'Tycho')).toBe(false); // below the cut of 200
      expect(moon.landmarks.map((l) => l.name)).toEqual(['Tycho', 'Big 3']);
      expect(moon.landmarks[0]).toEqual({
        id: 'tycho', name: 'Tycho', type: 'Crater', latDeg: -43.31, lonDegE: 348.64, diameterKm: 85, origin: 'Danish astronomer', approvedYear: 1935,
        position: { kind: 'gazetteer', sourceId: 'usgs-gazetteer-moon', text: null }, sizeSourceId: 'usgs-gazetteer-moon', quote: { text: Q_TYCHO, sourceId: 'lm-page' },
      });
    });
    it("gives a Gazetteer landmark the Gazetteer row's own id, even when another name folds to the same id", () => {
      const twin = { name: 'Týcho', clean_name: 'Týcho', approvaldt: '1935/01/01 00:00:00', origin: 'Test', diameter: '1100', center_lon: '10', center_lat: '5', type: 'Crater, craters', approval: 'Adopted by IAU' };
      const lm = file({ types: {}, bodies: { moon: [{ name: 'Tycho', sourceId: 'lm-page', quote: Q_TYCHO }] } });
      const { details, errors } = build({
        bodies: [...bodies, moon],
        existingSourceIds: new Set([...makeCatalogFiles().sources.sources.map((x) => x.id), 'nssdca-moon-fact-sheet']),
        landmarks: lm,
        gazetteer: { mars: { rows, retrievedAt: '2026-10-09' }, moon: { rows: [twin, ...moonRows], retrievedAt: '2026-10-09' } },
        curatedPages: pagesWithLandmarks(),
      });
      expect(errors).toEqual([]);
      const landmark = details.find((d) => d.bodyId === 'moon')!.landmarks[0]!;
      expect(landmark.id).toBe('tycho-crater');
      expect(details.find((d) => d.bodyId === 'moon')!.features!.items.some((i) => i.id === 'tycho')).toBe(true);
    });
    it('errors when a landmark name is not an approved Gazetteer feature', () => {
      const lm = file({ types: {}, bodies: { moon: [{ name: 'Tychoo', sourceId: 'lm-page', quote: Q_TYCHO }] } });
      expect(withLandmarks(lm).errors).toContain('details/moon.json: landmark Tychoo is not an approved Gazetteer feature');
    });
    const gnis = { kind: 'names-database', database: 'gnis', recordId: '123', area: 'AZ' };
    const gnisRecord = (name = 'Test Peak', variants: string[] = [], featureClass = 'Valley') => new Map([['gnis:123', { name, variants, featureClass, latDeg: 1.5, lonDegE: 200, text: '1.5, -160', source: namesSourceSpec('gnis'), retrievedAt: '2026-10-11' }]]);
    it('errors, and does not skip, an Earth landmark whose names-database record is not fetched', () => {
      const { errors, details } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gnis), curatedPages: pagesWithLandmarks() });
      expect(errors).toContain('details/earth.json: landmark Test Peak: names-database record gnis:123 is not in the fetched positions');
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks).toEqual([]);
    });
    it('uses a names-database position for Earth when the record is fetched, and registers the database as a source', () => {
      const { details, sources, errors } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gnis), earthPositions: gnisRecord(), curatedPages: pagesWithLandmarks() });
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks[0]).toMatchObject({
        type: 'Valley', latDeg: 1.5, lonDegE: 200, diameterKm: null, position: { kind: 'names-database', sourceId: 'usgs-gnis', text: '1.5, -160' }, sizeSourceId: null,
      });
      expect(sources.find((s) => s.id === 'usgs-gnis')).toMatchObject({ url: 'https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data', retrievedAt: '2026-10-11' });
    });
    it('errors when a names-database record has no feature class (no fallback to a curated word)', () => {
      const { errors } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gnis), earthPositions: gnisRecord('Test Peak', [], ''), curatedPages: pagesWithLandmarks() });
      expect(errors).toContain('details/earth.json: landmark Test Peak: names-database record gnis:123 has no feature class');
    });
    it('says which record name a variant-matched position came from', () => {
      const { details, errors } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gnis), earthPositions: gnisRecord('Big Peak', ['Test Peak']), curatedPages: pagesWithLandmarks() });
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks[0]!.position.text).toBe('1.5, -160 (GNIS name: Big Peak)');
    });
    it('errors on a fetched record whose name is not the landmark name', () => {
      const { errors } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gnis), earthPositions: gnisRecord('Other Peak'), curatedPages: pagesWithLandmarks() });
      expect(errors).toContain('landmarks.json: earth/Test Peak: record 123 is named Other Peak');
    });
    it('registers each names database a landmark uses, and checks a national record against its country', () => {
      const gebco = { kind: 'names-database', database: 'gebco', recordId: '563' };
      const record = { name: 'Test Peak', variants: [], featureClass: 'Deep', latDeg: 11.373333, lonDegE: 142.591667, text: '11.373333, 142.591667', source: namesSourceSpec('gebco'), retrievedAt: '2026-11-16' };
      const { details, sources, errors } = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(gebco), earthPositions: new Map([['gebco:563', record]]), curatedPages: pagesWithLandmarks() });
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks[0]).toMatchObject({ type: 'Deep', position: { kind: 'names-database', sourceId: 'gebco-undersea-feature-names', text: '11.373333, 142.591667' } });
      expect(sources.find((s) => s.id === 'gebco-undersea-feature-names')).toMatchObject({ url: 'https://www.gebco.net/data-products/undersea-feature-names', retrievedAt: '2026-11-16' });

      const nrcan = { kind: 'names-database', database: 'nrcan', recordId: 'MABQB' };
      const undersea = { ...record, featureClass: 'Undersea Feature', source: namesSourceSpec('nrcan'), territory: '72' };
      const outside = build({ bodies: [...bodies, makeEarth()], landmarks: earthFile(nrcan), earthPositions: new Map([['nrcan:MABQB', undersea]]), curatedPages: pagesWithLandmarks() });
      expect(outside.errors).toContain('landmarks.json: earth/Test Peak: record MABQB is outside Canada (territory "72"); a national names database is used only for its own country');
    });
    it('stores a quoted Earth position with the matched span as its text', () => {
      const lm = earthFile({ kind: 'quoted', latDeg: -43.31, lonDegE: 348.64, sourceId: 'lm-page', quote: Q_EARTH_POS });
      const { details, errors } = build({ bodies: [...bodies, makeEarth()], landmarks: lm, curatedPages: pagesWithLandmarks() });
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks[0]).toMatchObject({
        latDeg: -43.31, lonDegE: 348.64, position: { kind: 'quoted', sourceId: 'lm-page', text: '43.31° S, 11.36° W' },
      });
    });
    it('errors on a quoted Earth position whose quote states no position', () => {
      const lm = earthFile({ kind: 'quoted', latDeg: -43.31, lonDegE: 348.64, sourceId: 'lm-page', quote: Q_TYCHO });
      const { errors, details } = build({ bodies: [...bodies, makeEarth()], landmarks: lm, curatedPages: pagesWithLandmarks() });
      expect(errors).toContain('details/earth.json: landmark Test Peak: no position stated in its quote');
      expect(errors.join()).toContain('no latitude and longitude stated in quote');
      expect(details.find((d) => d.bodyId === 'earth')!.landmarks).toEqual([]);
    });
    it('writes featureTypes only for types the body uses', () => {
      const lm = file({ types: { Mons: { meaning: 'Mountain', sourceId: 'lm-page', quote: Q_MONS }, Crater: { meaning: 'A circular depression', sourceId: 'lm-page', quote: Q_CRATER } } });
      const { details, errors } = withLandmarks(lm);
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'mars')!.featureTypes).toEqual({ Mons: { meaning: 'Mountain', sourceId: 'lm-page' } });
      expect(details.find((d) => d.bodyId === 'moon')!.featureTypes).toEqual({ Crater: { meaning: 'A circular depression', sourceId: 'lm-page' } });
      expect(details.find((d) => d.bodyId === 'jupiter')!.featureTypes).toEqual({});
    });
    it('registers the landmark page once, as a source of the details', () => {
      expect(withLandmarks(file()).sources.filter((s) => s.id === 'lm-page')).toHaveLength(1);
    });
    it('writes landmarks: [] and featureTypes: {} for a body with none', () => {
      const j = build().details.find((d) => d.bodyId === 'jupiter')!;
      expect(j.landmarks).toEqual([]);
      expect(j.featureTypes).toEqual({});
    });
    it('reports a landmark quote that is not on its page', () => {
      const lm = file({ bodies: { mars: [{ name: 'Olympus Mons', sourceId: 'lm-page', quote: 'This sentence is nowhere on that page at all' }] } });
      expect(withLandmarks(lm).errors.join()).toContain('landmarks.json');
    });
  });

  describe('fields', () => {
    const Q_EARTH = 'The solar wind compresses its sunward side to a distance of only 6 to 10 times the radius of the Earth';
    const Q_JUP = 'The jovian magnetosphere extends three to seven million kilometers toward the Sun and then onward';
    const Q_MARS = 'Mars has no global magnetic field, but does have many pockets of strong magnetism in its crust';
    const fPage = '<p>' + Q_EARTH + '. ' + Q_JUP + '. ' + Q_MARS + '.</p>';
    const earth: Body = { ...makeEarth(), shape: { equatorialRadiusKm: 6378.1366, polarRadiusKm: 6356.7519, sourceId: 'naif-pck00011' } };
    const fsrc = { ...src, id: 'fields-page', url: 'https://science.nasa.gov/fields-test' };
    const fields: FieldsFile = {
      sources: [fsrc],
      bodies: {
        earth: { magnetopause: { sourceId: 'fields-page', quote: Q_EARTH, from: 6, to: 10, unit: 'radii' } },
        jupiter: { magnetopause: { sourceId: 'fields-page', quote: Q_JUP, from: 3e6, to: 7e6, unit: 'km' } },
        mars: { note: { sourceId: 'fields-page', quote: Q_MARS } },
      },
    };
    const run = (f: FieldsFile = fields) => build({ bodies: [...bodies, earth], fields: f, curatedPages: new Map([['test-page', fetched(PAGE)], ['fields-page', fetched(fPage)]]) });

    it('builds Earth radii as quoted, with the upper value as the nose', () => {
      const { details, errors } = run();
      expect(errors).toEqual([]);
      expect(details.find((d) => d.bodyId === 'earth')!.fields.magnetopause).toEqual({ from: 6, to: 10, unit: 'radii', noseRadii: 10, sourceId: 'fields-page' });
    });
    it('converts a km quote with the fact sheet model radius for a dipole', () => {
      const j = run().details.find((d) => d.bodyId === 'jupiter')!.fields.magnetopause!;
      expect(j).toMatchObject({ from: 3e6, to: 7e6, unit: 'km' });
      expect(j.noseRadii).toBeCloseTo(7e6 / 71398, 4);
    });
    it('converts a km quote with the equatorial radius when the field is not a dipole', () => {
      const { details } = run({ ...fields, bodies: { mars: { magnetopause: { sourceId: 'fields-page', quote: Q_JUP, from: 3e6, to: 7e6, unit: 'km' } } } });
      expect(details.find((d) => d.bodyId === 'mars')!.fields.magnetopause!.noseRadii).toBeCloseTo(7e6 / 3396.19, 4);
    });
    it('gives every body a fields object, all null where nothing is curated, and the Mars note', () => {
      const { details } = run();
      expect(details.find((d) => d.bodyId === 'sun')!.fields).toEqual({ magnetopause: null, aurora: null, auroraLatitude: null, note: null });
      expect(details.find((d) => d.bodyId === 'mars')!.fields.note).toEqual({ text: Q_MARS, sourceId: 'fields-page' });
    });
    it('reports a bad quote, naming the file, and a body that has no details', () => {
      const bad = { ...fields, bodies: { ...fields.bodies, pluto: { note: { sourceId: 'fields-page', quote: Q_MARS } } } };
      expect(run(bad).errors.join(' | ')).toMatch(/fields.json: pluto/);
      const off = { ...fields, bodies: { earth: { magnetopause: { sourceId: 'fields-page', quote: Q_EARTH, from: 7, unit: 'radii' as const } } } };
      expect(run(off).errors.join(' | ')).toMatch(/fields.json: earth magnetopause: from 7 radii not in quote/);
    });
    it('registers the fields source only when a details file uses it', () => {
      expect(run().sources.map((x) => x.id)).toContain('fields-page');
    });
  });
});
