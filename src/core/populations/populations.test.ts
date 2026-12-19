import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawnSpkIds, commonEpoch, sharedEpoch, encodeOrbits, measureGroup, sampleIndices, selectRows, sha256, type PopulationSample } from '../../../pipeline/build/populations';
import type { PopulationRow } from '../../../pipeline/sources/sbdbQuery';
import { BodiesFileSchema } from '../catalog/schema';
import { positionAtEccentricAnomaly } from '../ephemeris/conic';
import { solveKeplerElliptic } from '../ephemeris/kepler';
import { distance, length } from '../math/vec3';
import { AU_KM } from '../units';
import { decodeOrbits, eccentricAnomaly, FLOATS_PER_OBJECT, GAUSS_K, populationPositionAu } from './orbit';
import { populationIds, PopulationIndexSchema } from './schema';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const index = PopulationIndexSchema.parse(json('public/data/solar-system/populations/index.json'));
const bytes = readFileSync('public/data/' + index.file);
const orbits = decodeOrbits(new Uint8Array(bytes).buffer, index.count);

const row = (spkid: number, extra: Partial<PopulationRow> = {}): PopulationRow =>
  ({ spkid, epochJdTdb: 2461200.5, e: 0.1, aAu: 2.5, iDeg: 10, nodeDeg: 20, periDeg: 30, meanAnomalyDeg: 40, conditionCode: 0, ...extra });

describe('choosing objects', () => {
  it('keeps well known orbits at the shared epoch, once each, in a fixed order', () => {
    const rows = [row(5), row(3), row(4, { conditionCode: 6 }), row(6, { conditionCode: null }), row(7, { epochJdTdb: 2461000.5 }), row(8, { conditionCode: 5 }), row(9)];
    expect(commonEpoch(rows)).toBe(2461200.5);
    expect(selectRows(rows, 2461200.5, new Set([9])).map(r => r.spkid)).toEqual([3, 5, 8]);
  });

  it('stops when one group still comes from an older epoch', () => {
    const fresh = [row(1), row(2)], stale = [row(3, { epochJdTdb: 2461000.5 }), row(4, { epochJdTdb: 2461000.5 }), row(5, { epochJdTdb: 2461000.5 })];
    expect(sharedEpoch(new Map([['belt', fresh], ['trojans', [row(6), row(7), stale[0]!]]]))).toBe(2461200.5);
    expect(() => sharedEpoch(new Map([['belt', stale], ['trojans', fresh]]))).toThrow('belt 2461000.5, trojans 2461200.5');
  });

  it('knows the SBDB number of every asteroid and dwarf planet the catalogue draws', () => {
    const { bodies } = BodiesFileSchema.parse(json('public/data/solar-system/bodies.json'));
    const ids = drawnSpkIds(bodies);
    for (const n of [1, 2, 4, 16, 433, 25143, 162173, 134340, 136199, 136472, 136108]) expect(ids.has(20_000_000 + n), String(n)).toBe(true);
    expect(ids.size).toBe(11);
  });

  it('spreads the checked objects evenly, or takes them all', () => {
    expect(sampleIndices(400, 4)).toEqual([50, 150, 250, 350]);
    expect(sampleIndices(3, 40)).toEqual([0, 1, 2]);
  });
});

describe('orbits', () => {
  it('matches the catalogue’s own conic code for one object', () => {
    const DEG = Math.PI / 180;
    const data = decodeOrbits(new Uint8Array(encodeOrbits([row(1, { e: 0.3 })])).buffer, 1);
    const days = 1234.5;
    const E = solveKeplerElliptic(40 * DEG + GAUSS_K * 2.5 ** -1.5 * days, 0.3);
    const exact = positionAtEccentricAnomaly({ aKm: 2.5 * AU_KM, e: 0.3, iRad: 10 * DEG, nodeRad: 20 * DEG, argPeriRad: 30 * DEG }, E);
    const own = populationPositionAu(data, 0, days);
    expect(distance(own.map(x => x * AU_KM) as [number, number, number], exact)).toBeLessThan(200);
  });

  it('puts every committed object on the exact ellipse on every shown date', () => {
    let worstDeg = 0;
    for (let n = 0; n < index.count; n++) {
      const at = n * FLOATS_PER_OBJECT;
      const a = orbits[at]!, e = orbits[at + 1]!, m0 = orbits[at + 2]!;
      // The solver struggles only with very eccentric orbits near perihelion, so those are followed closely.
      const step = e > 0.9 ? 20 : 1461;
      for (let days = index.fromJdTdb - index.epochJdTdb; days <= index.toJdTdb - index.epochJdTdb; days += step) {
        const M = m0 + GAUSS_K * a ** -1.5 * days;
        const trueAnomaly = (E: number) => 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
        const off = trueAnomaly(eccentricAnomaly(M, e)) - trueAnomaly(solveKeplerElliptic(M, e));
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
      expect(a(n) * (1 - orbits[n * FLOATS_PER_OBJECT + 1]!)).toBeLessThan(1.3 + 1e-5); // JPL's definition: perihelion below 1.3 AU
    }
  });

  it('states the error that the committed Horizons samples give', () => {
    const check = json('pipeline/reference/populations-check.json') as { sha256: string; samples: PopulationSample[] };
    expect(check.sha256).toBe(index.sha256);
    for (const g of index.groups) {
      const own = check.samples.filter(s => s.id === g.id);
      expect(own.every(s => s.index >= g.first && s.index < g.first + g.count)).toBe(true);
      expect(measureGroup(own, orbits)).toEqual(g.check);
      expect(g.check.p90AngleDeg).toBeLessThan(3);
      for (const s of own) expect(length(s.positionsAu[0]!)).toBeGreaterThan(0.1);
    }
  });

  it('rejects an index whose groups do not add up', () => {
    const broken = structuredClone(index);
    broken.groups[1]!.first += 1;
    expect(PopulationIndexSchema.safeParse(broken).success).toBe(false);
    expect(PopulationIndexSchema.safeParse({ ...index, count: index.count + 1 }).success).toBe(false);
  });
});
