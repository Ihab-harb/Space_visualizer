import { createHash } from 'node:crypto';
import type { Body } from '../../src/core/catalog/schema';
import { stateToConic } from '../../src/core/ephemeris/osculating';
import { DEG } from '../../src/core/math/angles';
import { angleBetween, type Vec3 } from '../../src/core/math/vec3';
import { formatDetails } from '../../src/core/populations/details';
import { BYTES_PER_OBJECT, FLOATS_PER_OBJECT, GAUSS_K } from '../../src/core/populations/orbit';
import type { PopulationGroup } from '../../src/core/populations/schema';
import { AU_KM, SECONDS_PER_DAY } from '../../src/core/units';
import type { CometRow, ListedObject, PopulationRow } from '../sources/sbdbQuery';

/** JPL codes 6 to 9 mark poorly known orbits (https://ssd.jpl.nasa.gov/sbdb_help.html). */
export const MAX_CONDITION_CODE = 5;
/** JPL gives most long-period comets no code. Those need observations that span at least a year. */
export const MIN_COMET_ARC_DAYS = 365;
/** The dots show this many years either side of the epoch. The spec has the measurements behind it. */
export const SHOWN_YEARS = 10;
export const CHECK_YEARS = [-10, -5, -1, 1, 5, 10] as const;
export const CHECK_OBJECTS = 40;
export const DAYS_PER_YEAR = 365.25;

/** Horizons gives each comet's state once a year. The even years become its ellipses and the odd years, halfway between, check them. */
export const COMET_YEARS = Array.from({ length: 2 * SHOWN_YEARS + 1 }, (_, k) => k - SHOWN_YEARS);
export const isCometEpoch = (years: number) => years % 2 === 0;

/** SBDB designations of the bodies the catalogue draws itself. Pluto, asteroid 134340, has no SBDB solution there. */
export function drawnDesignations(bodies: readonly Body[]): Set<string> {
  const names = new Set(['134340']);
  for (const { orbit } of bodies) {
    const name = orbit.type === 'table' ? /^jpl-sbdb-(\w+)$/.exec(orbit.solution?.sourceId ?? '')?.[1] : undefined;
    if (name) names.add(name);
  }
  return names;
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

const bySpkId = (a: ListedObject, b: ListedObject) => a.spkid - b.spkid;
const isDrawn = (r: ListedObject, drawn: ReadonlySet<string>) => drawn.has(r.designation.toLowerCase());

/** Objects with a well known orbit at the shared epoch that the catalogue does not draw itself, in SPK-ID order. */
export function selectRows(rows: readonly PopulationRow[], epochJdTdb: number, drawn: ReadonlySet<string>): PopulationRow[] {
  return rows
    .filter(r => r.epochJdTdb === epochJdTdb && r.conditionCode !== null && r.conditionCode <= MAX_CONDITION_CODE && !isDrawn(r, drawn))
    .sort(bySpkId);
}

/** Comets that still exist and whose orbit JPL knows well enough. The spec explains each rule. */
export function selectComets(rows: readonly CometRow[], drawn: ReadonlySet<string>): CometRow[] {
  return rows
    .filter(r => r.prefix !== 'D' && !r.twoBody && !isDrawn(r, drawn)
      && (r.conditionCode !== null ? r.conditionCode <= MAX_CONDITION_CODE : r.arcDays !== null && r.arcDays >= MIN_COMET_ARC_DAYS))
    .sort(bySpkId);
}

/** One ellipse in the file's order and units: AU and radians. */
export type Ellipse = [aAu: number, qAu: number, meanAnomaly: number, i: number, node: number, peri: number];

export const rowEllipse = (r: PopulationRow): Ellipse =>
  [r.aAu, r.aAu * (1 - r.e), r.meanAnomalyDeg * DEG, r.iDeg * DEG, r.nodeDeg * DEG, r.periDeg * DEG];

/** The mass of the Sun as the dots use it. */
const SUN_GM_KM3_S2 = (GAUSS_K ** 2 * AU_KM ** 3) / SECONDS_PER_DAY ** 2;

/** The ellipse a comet is on at the moment of a Horizons state, or null when its path is open then. */
export function stateEllipse(positionKm: Vec3, velocityKmS: Vec3): Ellipse | null {
  let state;
  try { state = stateToConic(positionKm, velocityKmS, SUN_GM_KM3_S2); }
  catch (error) {
    if (error instanceof RangeError && error.message.startsWith('not an ellipse')) return null;
    throw error;
  }
  const { conic: { aKm, e, iRad, nodeRad, argPeriRad }, eccentricAnomalyRad: E } = state;
  return [aKm / AU_KM, (aKm * (1 - e)) / AU_KM, E - e * Math.sin(E), iRad, nodeRad, argPeriRad];
}

export function encodeOrbits(ellipses: readonly Ellipse[]): Buffer {
  const out = Buffer.alloc(ellipses.length * BYTES_PER_OBJECT);
  ellipses.forEach((ellipse, n) => ellipse.forEach((value, k) => out.writeFloatLE(value, (n * FLOATS_PER_OBJECT + k) * 4)));
  return out;
}

export const encodeNames = (objects: readonly ListedObject[]): string =>
  objects.map(({ absoluteMagnitude, diameterKm, ...o }) => formatDetails({ ...o, text: { absoluteMagnitude, diameterKm } }) + '\n').join('');

export const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

/** An even spread through the group, so a rebuild checks the same objects. Returns indices inside the group. */
export function sampleIndices(count: number, wanted = CHECK_OBJECTS): number[] {
  const n = Math.min(count, wanted);
  return Array.from({ length: n }, (_, k) => Math.floor(((k + 0.5) * count) / n));
}

export interface PopulationSample {
  /** Number of the object in the whole list. */
  object: number;
  spkid: number;
  /** Horizons heliocentric positions in AU, one for each checked date. */
  positionsAu: Vec3[];
}

/** pipeline/reference/populations-check.json: the Horizons positions behind the stated errors. */
export interface PopulationCheck {
  retrievedAt: string;
  sha256: string;
  /** Forty objects of each group, and every comet. */
  sets: { jdsTdb: number[]; samples: PopulationSample[] }[];
}

/** The error of the drawn positions as seen from the Sun, taken on the worst of the checked dates. */
export function measureGroup(
  samples: readonly PopulationSample[], jdsTdb: readonly number[], position: (object: number, jdTdb: number) => Vec3,
): PopulationGroup['check'] {
  let p90 = 0, max = 0;
  jdsTdb.forEach((jd, d) => {
    const angles = samples.map(s => angleBetween(position(s.object, jd), s.positionsAu[d]!) / DEG).sort((a, b) => a - b);
    p90 = Math.max(p90, angles[Math.ceil(0.9 * angles.length) - 1]!);
    max = Math.max(max, angles.at(-1)!);
  });
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return { objects: samples.length, p90AngleDeg: round(p90), maxAngleDeg: round(max) };
}
