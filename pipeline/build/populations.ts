import { createHash } from 'node:crypto';
import type { Body } from '../../src/core/catalog/schema';
import { DEG } from '../../src/core/math/angles';
import { angleBetween, type Vec3 } from '../../src/core/math/vec3';
import { BYTES_PER_OBJECT, FLOATS_PER_OBJECT, populationPositionAu } from '../../src/core/populations/orbit';
import type { PopulationGroup, PopulationId } from '../../src/core/populations/schema';
import type { PopulationRow } from '../sources/sbdbQuery';

/** JPL codes 6 to 9 mark poorly known orbits (https://ssd.jpl.nasa.gov/sbdb_help.html). */
export const MAX_CONDITION_CODE = 5;
/** The dots show this many years either side of the epoch. The spec has the measurements behind it. */
export const SHOWN_YEARS = 10;
export const CHECK_YEARS = [-10, -5, -1, 1, 5, 10] as const;
export const CHECK_OBJECTS = 40;
export const DAYS_PER_YEAR = 365.25;

/** SBDB gives numbered asteroids the ID 20,000,000 plus their number. Pluto, asteroid 134340, has no SBDB solution in the catalogue. */
export function drawnSpkIds(bodies: readonly Body[]): Set<number> {
  const ids = new Set([20_134_340]);
  for (const { orbit } of bodies) {
    const number = orbit.type === 'table' ? /^jpl-sbdb-(\d+)$/.exec(orbit.solution?.sourceId ?? '')?.[1] : undefined;
    if (number) ids.add(20_000_000 + Number(number));
  }
  return ids;
}

/** The epoch most records share. JPL moves it forward about twice a year. */
export function commonEpoch(rows: readonly PopulationRow[]): number {
  const counts = new Map<number, number>();
  for (const { epochJdTdb } of rows) counts.set(epochJdTdb, (counts.get(epochJdTdb) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

/** Groups fetched either side of JPL's change of epoch cannot be mixed: the larger one would empty the other. */
export function sharedEpoch(groups: ReadonlyMap<string, readonly PopulationRow[]>): number {
  const epochs = [...groups].map(([id, rows]) => [id, commonEpoch(rows)] as const);
  if (new Set(epochs.map(([, epoch]) => epoch)).size !== 1) {
    throw new Error(`The groups use different epochs (${epochs.map(([id, epoch]) => `${id} ${epoch}`).join(', ')}). Fetch them all again.`);
  }
  return epochs[0]![1];
}

/** Objects with a well known orbit at the shared epoch that the catalogue does not draw itself, in SPK-ID order. */
export function selectRows(rows: readonly PopulationRow[], epochJdTdb: number, drawn: ReadonlySet<number>): PopulationRow[] {
  return rows
    .filter(r => r.epochJdTdb === epochJdTdb && r.conditionCode !== null && r.conditionCode <= MAX_CONDITION_CODE && !drawn.has(r.spkid))
    .sort((a, b) => a.spkid - b.spkid);
}

export function encodeOrbits(rows: readonly PopulationRow[]): Buffer {
  const out = Buffer.alloc(rows.length * BYTES_PER_OBJECT);
  rows.forEach((r, n) => {
    [r.aAu, r.e, r.meanAnomalyDeg * DEG, r.iDeg * DEG, r.nodeDeg * DEG, r.periDeg * DEG]
      .forEach((value, k) => out.writeFloatLE(value, (n * FLOATS_PER_OBJECT + k) * 4));
  });
  return out;
}

export const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

/** An even spread through the group, so a rebuild checks the same objects. Returns indices inside the group. */
export function sampleIndices(count: number, wanted = CHECK_OBJECTS): number[] {
  const n = Math.min(count, wanted);
  return Array.from({ length: n }, (_, k) => Math.floor(((k + 0.5) * count) / n));
}

export interface PopulationSample {
  id: PopulationId;
  /** Position in the whole file. */
  index: number;
  spkid: number;
  /** Horizons heliocentric positions in AU, one for each of CHECK_YEARS. */
  positionsAu: Vec3[];
}

/** The error of the fixed ellipses as seen from the Sun, taken on the worst of the sampled dates. */
export function measureGroup(samples: readonly PopulationSample[], orbits: ArrayLike<number>): PopulationGroup['check'] {
  let p90 = 0, max = 0;
  CHECK_YEARS.forEach((years, d) => {
    const angles = samples
      .map(s => angleBetween(populationPositionAu(orbits, s.index, years * DAYS_PER_YEAR), s.positionsAu[d]!) / DEG)
      .sort((a, b) => a - b);
    p90 = Math.max(p90, angles[Math.ceil(0.9 * angles.length) - 1]!);
    max = Math.max(max, angles.at(-1)!);
  });
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return { objects: samples.length, p90AngleDeg: round(p90), maxAngleDeg: round(max) };
}
