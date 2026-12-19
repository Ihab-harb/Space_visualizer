import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  commonEpoch, drawnDesignations, encodeOrbits, measureGroup, rowEllipse, sampleIndices, selectComets, selectRows, sha256, sharedEpoch, stateEllipse,
  type PopulationCheck,
} from '../../../pipeline/build/populations';
import type { CometRow, PopulationRow } from '../../../pipeline/sources/sbdbQuery';
import { BodiesFileSchema } from '../catalog/schema';
import { positionAtEccentricAnomaly } from '../ephemeris/conic';
import { solveKeplerElliptic } from '../ephemeris/kepler';
import { distance, length } from '../math/vec3';
import { AU_KM } from '../units';
import { decodeOrbits, eccentricAnomaly, FLOATS_PER_OBJECT, GAUSS_K, populationPositionAu } from './orbit';
import { findSpkId, parseDetails, readNames } from './details';
import { objectPositionAu } from './pick';
import { groupAt, populationIds, PopulationIndexSchema, recordAt, recordCount } from './schema';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const index = PopulationIndexSchema.parse(json('public/data/solar-system/populations/index.json'));
const bytes = readFileSync('public/data/' + index.file);
const orbits = decodeOrbits(new Uint8Array(bytes).buffer, recordCount(index));
const names = readFileSync('public/data/' + index.names.file, 'utf8');
const comets = index.groups.find(g => g.id === 'comets')!;

const listed = (spkid: number) => ({
  spkid, fullName: `Test ${spkid}`, designation: String(spkid), orbitClass: 'MBA', absoluteMagnitude: null, diameterKm: null, conditionCode: 0, arcDays: 1000, hazardous: false,
});
const row = (spkid: number, extra: Partial<PopulationRow> = {}): PopulationRow =>
  ({ ...listed(spkid), epochJdTdb: 2461200.5, e: 0.1, aAu: 2.5, iDeg: 10, nodeDeg: 20, periDeg: 30, meanAnomalyDeg: 40, ...extra });
const comet = (spkid: number, extra: Partial<CometRow> = {}): CometRow => ({ ...listed(spkid), prefix: 'P', twoBody: false, ...extra });

describe('choosing objects', () => {
  it('keeps well known orbits at the shared epoch, once each, in a fixed order', () => {
    const rows = [row(5), row(3), row(4, { conditionCode: 6 }), row(6, { conditionCode: null }), row(7, { epochJdTdb: 2461000.5 }), row(8, { conditionCode: 5 }), row(9)];
    expect(commonEpoch(rows)).toBe(2461200.5);
    expect(selectRows(rows, 2461200.5, new Set(['9'])).map(r => r.spkid)).toEqual([3, 5, 8]);
  });

  it('stops when one group still comes from an older epoch', () => {
    const fresh = [row(1), row(2)], stale = [row(3, { epochJdTdb: 2461000.5 }), row(4, { epochJdTdb: 2461000.5 }), row(5, { epochJdTdb: 2461000.5 })];
    expect(sharedEpoch(new Map([['belt', fresh], ['trojans', [row(6), row(7), stale[0]!]]]))).toBe(2461200.5);
    expect(() => sharedEpoch(new Map([['belt', stale], ['trojans', fresh]]))).toThrow('belt 2461000.5, trojans 2461200.5');
  });

  it('keeps comets that still exist, on orbits that are well known or long observed', () => {
    const rows = [
      comet(12), comet(1, { prefix: 'D' }), comet(2, { twoBody: true }), comet(3, { conditionCode: 6 }), comet(4, { conditionCode: 5 }),
      comet(5, { conditionCode: null, arcDays: 364 }), comet(6, { conditionCode: null, arcDays: 365 }), comet(7, { conditionCode: null, arcDays: null }),
      comet(8, { designation: '1P' }),
    ];
    expect(selectComets(rows, new Set(['1p'])).map(r => r.spkid)).toEqual([4, 6, 12]);
  });

  it('knows the SBDB designation of every small body the catalogue draws', () => {
    const { bodies } = BodiesFileSchema.parse(json('public/data/solar-system/bodies.json'));
    expect([...drawnDesignations(bodies)].sort()).toEqual(['1', '134340', '136108', '136199', '136472', '16', '162173', '1p', '2', '25143', '4', '433', '67p']);
  });

  it('spreads the checked objects evenly, or takes them all', () => {
    expect(sampleIndices(400, 4)).toEqual([50, 150, 250, 350]);
    expect(sampleIndices(3, 40)).toEqual([0, 1, 2]);
  });
});

describe('orbits', () => {
  it('matches the catalogue’s own conic code for one object', () => {
    const DEG = Math.PI / 180;
    const data = decodeOrbits(new Uint8Array(encodeOrbits([rowEllipse(row(1, { e: 0.3 }))])).buffer, 1);
    const days = 1234.5;
    const E = solveKeplerElliptic(40 * DEG + GAUSS_K * 2.5 ** -1.5 * days, 0.3);
    const exact = positionAtEccentricAnomaly({ aKm: 2.5 * AU_KM, e: 0.3, iRad: 10 * DEG, nodeRad: 20 * DEG, argPeriRad: 30 * DEG }, E);
    const own = populationPositionAu(data, 0, days);
    expect(distance(own.map(x => x * AU_KM) as [number, number, number], exact)).toBeLessThan(200);
  });

  it('turns a Horizons state into the ellipse that passes through it, and refuses an open path', () => {
    // 1 AU from the Sun at circular speed, then a little faster than escape.
    const speed = 29.784691829;
    const [a, q] = stateEllipse([AU_KM, 0, 0], [0, speed, 0])!;
    expect([a, q].every(x => Math.abs(x - 1) < 1e-6)).toBe(true);
    expect(stateEllipse([AU_KM, 0, 0], [0, speed * 1.5, 0])).toBeNull();
    const tilted = stateEllipse([AU_KM, 2e7, 1e7], [-3, 33, 4])!;
    const back = populationPositionAu(tilted, 0, 0).map(x => x * AU_KM);
    expect(distance(back as [number, number, number], [AU_KM, 2e7, 1e7])).toBeLessThan(1);
    expect(() => stateEllipse([0, 0, 0], [0, 1, 0])).toThrow('invalid');
  });

  it('solves any ellipse, from a circle to a nearly parabolic one at perihelion', () => {
    let worst = 0;
    for (const w of [1, 0.9, 0.3, 0.05, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6]) for (let k = -300; k <= 300; k++) {
      // Dense near zero, where the hard cases are.
      const M = Math.PI * (k / 301) ** 7;
      const exact = solveKeplerElliptic(M, 1 - w);
      worst = Math.max(worst, Math.abs(eccentricAnomaly(M, w) - exact) / Math.max(Math.abs(exact), 1e-9));
    }
    expect(worst).toBeLessThan(1e-6);
  });

  it('puts every record on the exact ellipse on every date it is used for', () => {
    let worstDeg = 0;
    const trueAnomaly = (E: number, w: number) => 2 * Math.atan2(Math.sqrt(2 - w) * Math.sin(E / 2), Math.sqrt(w) * Math.cos(E / 2));
    const reach = index.toJdTdb - index.epochJdTdb;
    for (let n = 0; n < recordCount(index); n++) {
      const at = n * FLOATS_PER_OBJECT;
      const a = orbits[at]!, w = orbits[at + 1]! / a, m0 = orbits[at + 2]!;
      const days = n < comets.first ? reach : 366;
      // Very eccentric orbits move fast near perihelion, so those are followed closely.
      for (let d = -days; d <= days; d += w < 0.1 ? 20 : days / 2.5) {
        const M = m0 + GAUSS_K * a ** -1.5 * d;
        const off = trueAnomaly(eccentricAnomaly(M, w), w) - trueAnomaly(solveKeplerElliptic(M, 1 - w), w);
        worstDeg = Math.max(worstDeg, Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) * 180 / Math.PI);
      }
    }
    expect(worstDeg).toBeLessThan(0.001);
  }, 30_000);

  it('refuses a truncated file', () => {
    expect(() => decodeOrbits(new ArrayBuffer(47), 2)).toThrow('47 bytes, expected 48');
  });
});

describe('committed populations', () => {
  it('matches its checksum, its groups and the places the groups are known for', () => {
    expect(sha256(bytes)).toBe(index.sha256);
    expect(sha256(names)).toBe(index.names.sha256);
    expect(index.groups.map(g => g.id)).toEqual(populationIds);
    const median = (id: string, value: (n: number) => number) => {
      const g = index.groups.find(x => x.id === id)!;
      return Array.from({ length: g.count }, (_, k) => value(g.first + k)).sort((a, b) => a - b)[g.count >> 1]!;
    };
    const a = (n: number) => orbits[n * FLOATS_PER_OBJECT]!;
    expect(median('belt', a)).toBeGreaterThan(2.2);
    expect(median('belt', a)).toBeLessThan(3.3);
    expect(median('trojans', a)).toBeCloseTo(5.2, 0);
    expect(median('kuiper', a)).toBeGreaterThan(39);
    const near = index.groups.find(g => g.id === 'near-earth')!;
    for (let n = near.first; n < near.first + near.count; n++) {
      expect(orbits[n * FLOATS_PER_OBJECT + 1]!).toBeLessThan(1.3 + 1e-5); // JPL's definition: perihelion below 1.3 AU
    }
  });

  it('states the error that the committed Horizons samples give', () => {
    const check = json('pipeline/reference/populations-check.json') as PopulationCheck;
    expect(check.sha256).toBe(index.sha256);
    const spkids = readNames(names, index.count).lines;
    for (const g of index.groups) {
      const set = check.sets[g.id === 'comets' ? 1 : 0]!;
      const own = set.samples.filter(s => s.object >= g.first && s.object < g.first + g.count);
      expect(own).toHaveLength(g.id === 'comets' ? g.count : 40);
      expect(measureGroup(own, set.jdsTdb, (object, jd) => objectPositionAu(index, orbits, object, jd))).toEqual(g.check);
      expect(g.check.p90AngleDeg).toBeLessThan(g.id === 'comets' ? 0.2 : 3);
      // The names line up with the orbits, or a click would name the wrong object.
      for (const s of own) expect(parseDetails(spkids[s.object]!).spkid).toBe(s.spkid);
      for (const s of own) expect(length(s.positionsAu[0]!)).toBeGreaterThan(0.1);
    }
  });

  it('uses the comet ellipse nearest the date, never more than a year old', () => {
    const epochs = comets.epochsJdTdb!;
    expect(epochs).toHaveLength(11);
    expect([epochs[0], epochs.at(-1)]).toEqual([index.fromJdTdb, index.toJdTdb]);
    for (let jd = index.fromJdTdb; jd <= index.toJdTdb; jd += 100) {
      const { first, epochJdTdb } = groupAt(index, comets, jd);
      expect(Math.abs(jd - epochJdTdb)).toBeLessThanOrEqual(365.25);
      expect(recordAt(index, comets.first + 3, jd)).toEqual({ record: first + 3, days: jd - epochJdTdb });
    }
    expect(recordAt(index, 5, index.toJdTdb)).toEqual({ record: 5, days: index.toJdTdb - index.epochJdTdb });
    expect(groupAt(index, comets, index.toJdTdb).first + comets.count).toBe(recordCount(index));
  });

  it('holds well known comets and none the catalogue draws', () => {
    const list = readNames(names, index.count);
    const all = list.lines.slice(comets.first).map(l => parseDetails(l).fullName);
    for (const name of ['2P/Encke', '29P/Schwassmann-Wachmann 1', '109P/Swift-Tuttle', 'C/1995 O1 (Hale-Bopp)']) expect(all).toContain(name);
    expect(all.some(n => n.startsWith('1P/') || n === '67P/Churyumov-Gerasimenko' || /^\d*D\//.test(n))).toBe(false);
    expect(parseDetails(list.lines[findSpkId(list, 20_099_942)!]!)).toMatchObject({ fullName: '99942 Apophis (2004 MN4)', orbitClass: 'ATE', hazardous: true });
  });

  it('rejects an index whose groups do not add up', () => {
    const broken = structuredClone(index);
    broken.groups[1]!.first += 1;
    expect(PopulationIndexSchema.safeParse(broken).success).toBe(false);
    expect(PopulationIndexSchema.safeParse({ ...index, count: index.count + 1 }).success).toBe(false);
    expect(PopulationIndexSchema.safeParse({ ...index, groups: index.groups.map(g => (g.id === 'belt' ? { ...g, epochsJdTdb: [1, 2] } : g)) }).success).toBe(false);
  });
});
