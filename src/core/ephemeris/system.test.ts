import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BodiesFileSchema, EphemerisTableSchema, type Body, type EphemerisTable, type SatelliteOrbit } from '../catalog/schema';
import { add, scale, sub, type Vec3 } from '../math/vec3';
import { calendarToJd } from '../time/julian';
import { makeEarth, makeEllipseMoon, makeEllipseTable, makeJupiter, makeMoon, makeMoonTable, makeProbe, makeSun, makeTableBody, MOON_TABLE_RANGE } from '../../test/fixtures';
import { evaluateChebyshev } from './chebyshev';
import { planetApproxState } from './planetApprox';
import { satelliteGeocentricKm, satelliteOrbitPathKm, systemState } from './system';
import { bodyState, hasPosition } from './state';
import { evaluateTable } from './tables';

const bodies = [makeSun(), makeEarth(), makeMoon()];
const tables = new Map([['moon', makeMoonTable()]]);
const mid = MOON_TABLE_RANGE.from + 6.3;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const day = (year: number, month: number, d: number) => calendarToJd({ year, month, day: d, hour: 0, minute: 0, second: 0 });

describe('systemState', () => {
  it('barycentre split returns the barycentre', () => {
    const s = systemState(bodies, tables, mid);
    const earth = s.get('earth')!.positionKm;
    const moon = s.get('moon')!.positionKm;
    const mu = 0.01215;
    const mixed: Vec3 = [
      (1 - mu) * earth[0] + mu * moon[0],
      (1 - mu) * earth[1] + mu * moon[1],
      (1 - mu) * earth[2] + mu * moon[2],
    ];
    const earthOrbit = makeEarth().orbit;
    if (earthOrbit.type !== 'planet-approx') throw new Error('fixture Earth must be planet-approx');
    expect(dist(mixed, planetApproxState(earthOrbit, mid).positionKm)).toBeLessThan(1e-6);
  });

  it('moon minus earth equals the table vector', () => {
    const s = systemState(bodies, tables, mid);
    const e = s.get('earth')!.positionKm;
    const m = s.get('moon')!.positionKm;
    const rel: Vec3 = [m[0] - e[0], m[1] - e[1], m[2] - e[2]];
    expect(dist(rel, evaluateChebyshev(makeMoonTable(), mid)!)).toBeLessThan(1e-6);
    expect(s.get('moon')!.tableId).toBe('horizons-chebyshev');
  });

  it('has no position outside the table or without it, and leaves Earth at the barycentre', () => {
    const jd = MOON_TABLE_RANGE.to + 100;
    const s = systemState(bodies, tables, jd);
    const earth = s.get('earth')!.positionKm;
    expect(s.get('moon')).toEqual({ positionKm: earth, tableId: 'none', inValidRange: false });
    expect(earth).toEqual(bodyState(makeEarth(), jd).positionKm);
    expect(satelliteGeocentricKm(makeMoon().orbit, new Map(), 'moon', mid).tableId).toBe('none');
  });

  it('stays finite at the clamp dates', () => {
    for (const jd of [0, day(9999, 12, 31)]) {
      const s = systemState(bodies, tables, jd);
      expect(s.get('moon')!.positionKm.every(Number.isFinite)).toBe(true);
      expect(s.get('earth')!.positionKm.every(Number.isFinite)).toBe(true);
      expect(s.get('moon')!.inValidRange).toBe(false);
    }
  });

  it('throws for a satellite without its parent', () => {
    const orphan: Body = { ...makeMoon(), parentId: 'mars' };
    expect(() => systemState([makeSun(), orphan], tables, mid)).toThrow('satellite "moon" has no parent "mars" in the catalogue');
  });

  const rel = (jd: number): Vec3 => {
    const s = systemState(bodies, tables, jd);
    const e = s.get('earth')!.positionKm;
    const m = s.get('moon')!.positionKm;
    return [m[0] - e[0], m[1] - e[1], m[2] - e[2]];
  };

  it('a segment boundary inside the table gives no jump', () => {
    // Segments are 4 days long; compare Moon minus Earth across each interior boundary.
    for (const k of [1, 2, 3]) {
      const edge = MOON_TABLE_RANGE.from + 4 * k;
      expect(dist(rel(edge - 1e-6), rel(edge + 1e-6))).toBeLessThan(1);
    }
  });

  it('ends exactly at the table edge', () => {
    expect(systemState(bodies, tables, MOON_TABLE_RANGE.to).get('moon')!.tableId).toBe('horizons-chebyshev');
    expect(systemState(bodies, tables, MOON_TABLE_RANGE.to + 1 / 86400).get('moon')!.tableId).toBe('none');
  });
});

describe('satelliteOrbitPathKm', () => {
  const orbit = makeMoon().orbit;
  const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
  it('stays inside the table when the window reaches past its edge', () => {
    const path = satelliteOrbitPathKm(orbit, tables, 'moon', MOON_TABLE_RANGE.to - 1, 40, 27.32);
    expect(path).toHaveLength(40);
    for (const p of path) expect(norm(p)).toBeGreaterThan(356000);
  });

  it('draws nothing outside the table or without it', () => {
    expect(satelliteOrbitPathKm(orbit, tables, 'moon', MOON_TABLE_RANGE.to + 100, 40)).toEqual([]);
    expect(satelliteOrbitPathKm(orbit, new Map(), 'moon', mid, 10)).toEqual([]);
  });
});

describe('systems with table bodies and several moons', () => {
  const jupiter = makeJupiter();
  if (jupiter.orbit.type !== 'planet-approx') throw Error('fixture');
  jupiter.orbit = { ...jupiter.orbit, represents: 'system-barycentre' };
  const io = makeEllipseMoon();
  const europa = makeEllipseMoon('europa', 'jupiter', 7.8e-5);
  const ioFile = { ...makeEllipseTable(), startJdTdb: MOON_TABLE_RANGE.from };
  const europaFile = { ...structuredClone(ioFile), bodyId: 'europa' };
  europaFile.segments[0][7] = 90;
  const moonTables = new Map<string, EphemerisTable>([['io', ioFile], ['europa', europaFile]]);

  it('applies the summed moon shares once and places both moons relative to that centre', () => {
    const states = systemState([europa, jupiter, io], moonTables, mid);
    const parent = states.get('jupiter')!.positionKm;
    const r1 = evaluateTable(ioFile, mid)!;
    const r2 = evaluateTable(europaFile, mid)!;
    const bary = bodyState(jupiter, mid).positionKm;
    expect(dist(parent, sub(bary, add(scale(r1, 4.7e-5), scale(r2, 7.8e-5))))).toBeLessThan(1e-6);
    const mixed = add(scale(parent, 1 - 4.7e-5 - 7.8e-5),
      add(scale(states.get('io')!.positionKm, 4.7e-5), scale(states.get('europa')!.positionKm, 7.8e-5)));
    expect(dist(mixed, bary)).toBeLessThan(1e-6);
    expect(dist(states.get('io')!.positionKm, add(parent, r1))).toBeLessThan(1e-6);
    expect(dist(states.get('europa')!.positionKm, add(parent, r2))).toBeLessThan(1e-6);
    expect(states.get('europa')!.tableId).toBe('ellipse-segments');
  });

  it('omits a moon outside its range from the parent correction', () => {
    const later = structuredClone(europa);
    later.orbit.table.validFromJdTdb = mid + 1;
    const states = systemState([later, jupiter, io], moonTables, mid);
    const parent = states.get('jupiter')!.positionKm;
    expect(dist(parent, sub(bodyState(jupiter, mid).positionKm, scale(evaluateTable(ioFile, mid)!, 4.7e-5)))).toBeLessThan(1e-6);
    expect(states.get('europa')).toEqual({ tableId: 'none', inValidRange: false, positionKm: parent });
  });

  it('keeps every body finite with empty tables and clears the supplied result map', () => {
    const all = [...bodies, jupiter, io];
    const out = new Map([['stale', bodyState(jupiter, mid)]]);
    expect(systemState(all, new Map(), mid, out)).toBe(out);
    expect(new Set(out.keys())).toEqual(new Set(all.map(b => b.id)));
    for (const state of out.values()) expect(state.positionKm.every(Number.isFinite)).toBe(true);
    expect(out.get('moon')!.tableId).toBe('none');
    expect(out.get('io')!.tableId).toBe('none');
  });

  it('evaluates a Sun-centred table, applies a satellite correction and marks missing dates', () => {
    const pluto = makeTableBody();
    const charon = makeEllipseMoon('charon', 'pluto', 0.1085);
    const file = { ...makeMoonTable(), bodyId: 'pluto', centreId: 'sun' };
    const tables = new Map<string, EphemerisTable>([['pluto', file], ['charon', { ...ioFile, bodyId: 'charon', centreId: 'pluto' }]]);
    const bary = evaluateTable(file, mid)!;
    expect(systemState([pluto], tables, mid).get('pluto')!.positionKm).toEqual(bary);
    const corrected = systemState([charon, pluto], tables, mid).get('pluto')!;
    expect(corrected.tableId).toBe('horizons-chebyshev');
    expect(dist(corrected.positionKm, sub(bary, scale(evaluateTable(ioFile, mid)!, 0.1085)))).toBeLessThan(1e-6);
    const past = systemState([pluto, charon], tables, MOON_TABLE_RANGE.to + 1);
    expect(past.get('pluto')).toEqual({ positionKm: [0, 0, 0], tableId: 'none', inValidRange: false });
    expect(past.get('charon')).toEqual(past.get('pluto'));
  });

  it('places nested satellites in parent order and reports a parent cycle', () => {
    const child = { ...europa, parentId: 'io' };
    const states = systemState([child, io, jupiter], moonTables, mid);
    expect(dist(states.get('europa')!.positionKm, add(states.get('io')!.positionKm, evaluateTable(europaFile, mid)!))).toBeLessThan(1e-6);
    expect(() => systemState([child, { ...io, parentId: 'europa' }], moonTables, mid)).toThrow(/satellite "(io|europa)" is part of a parent cycle/);
  });

  it('evaluates the legacy Moon table at its last instant using every final coefficient', () => {
    const table = makeMoonTable();
    const row = table.segments.at(-1)!;
    const width = table.degree + 1;
    const expected = [0, 1, 2].map(i => row.slice(i * width, (i + 1) * width).reduce((a, c) => a + c, 0));
    const actual = satelliteGeocentricKm(makeMoon().orbit, tables, 'moon', MOON_TABLE_RANGE.to);
    expect(actual.tableId).toBe('horizons-chebyshev');
    expected.forEach((coordinate, i) => expect(actual.r[i]).toBeCloseTo(coordinate, 6));
  });
});

describe('the committed Jupiter system', () => {
  const read = (file: string): unknown => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
  const all = BodiesFileSchema.parse(read('solar-system/bodies.json')).bodies;
  const ids = ['io', 'europa', 'ganymede', 'callisto'];
  const files = new Map<string, EphemerisTable>(ids.map((id) => [id, EphemerisTableSchema.parse(read(`solar-system/ephemeris/${id}.json`))]));
  const jupiter = all.find((b) => b.id === 'jupiter')!;
  const system = [all.find((b) => b.id === 'sun')!, jupiter, ...ids.map((id) => all.find((b) => b.id === id)!)];
  const mu = (id: string) => {
    const orbit = system.find((b) => b.id === id)!.orbit;
    if (orbit.type !== 'satellite' || !orbit.barycentre) throw new Error(id);
    return Number(orbit.barycentre.massRatio.value);
  };
  const JD = 2461317.5;

  it('draws Jupiter as its system barycentre', () => {
    expect(jupiter.orbit.type === 'planet-approx' && jupiter.orbit.represents).toBe('system-barycentre');
  });

  it('(1 - sum mu) * Jupiter + sum mu * moon equals the barycentre from bodyState', () => {
    const states = systemState(system, files, JD);
    const sum = ids.reduce((s, id) => s + mu(id), 0);
    const mixed = ids.reduce((acc, id) => add(acc, scale(states.get(id)!.positionKm, mu(id))), scale(states.get('jupiter')!.positionKm, 1 - sum));
    expect(dist(mixed, bodyState(jupiter, JD).positionKm)).toBeLessThan(1e-6);
  });

  it('leaves out a moon that is outside its table, so the shift has three terms', () => {
    const io = structuredClone(system.find((b) => b.id === 'io')!);
    if (io.orbit.type !== 'satellite') throw new Error('io');
    io.orbit.table.validToJdTdb = JD - 1;
    const rest = ids.slice(1);
    const states = systemState(system.map((b) => (b.id === 'io' ? io : b)), files, JD);
    const shift = rest.reduce((acc, id) => add(acc, scale(evaluateTable(files.get(id)!, JD)!, mu(id))), [0, 0, 0] as Vec3);
    expect(dist(states.get('jupiter')!.positionKm, sub(bodyState(jupiter, JD).positionKm, shift))).toBeLessThan(1e-6);
  });
});

describe('spacecraft in the system', () => {
  const at = MOON_TABLE_RANGE.from + 100;
  it('are placed from their planet as the app draws it, whatever the catalogue order', () => {
    const states = systemState([makeProbe(), makeSun(), makeJupiter()], new Map(), at);
    expect(states.get('probe')).toMatchObject({ inValidRange: true, tableId: 'horizons-path' });
    expect(dist(states.get('probe')!.positionKm, states.get('jupiter')!.positionKm)).toBeCloseTo(4e5, -1);
  });
  it('have no place outside their dates or before their path loads', () => {
    for (const [body, jd] of [[makeProbe(), at + 101], [makeProbe(), at - 101], [makeProbe(false), at]] as const) {
      const all = [makeSun(), makeJupiter(), body];
      expect(systemState(all, new Map(), jd).get('probe')).toMatchObject({ inValidRange: false, tableId: 'none' });
      expect(hasPosition(body, new Map(all.map(b => [b.id, b])), jd)).toBe(false);
    }
  });
});
