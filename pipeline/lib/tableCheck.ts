import type { EphemerisTable, HorizonsCheck, SmallBodySolution } from '../../src/core/catalog/schema';
import { evaluateTable } from '../../src/core/ephemeris/tables';
import { ARCSEC } from '../../src/core/math/angles';
import { angleBetween, distance, type Vec3 } from '../../src/core/math/vec3';

export interface PositionSample { jdTdb: number; positionKm: Vec3 }
type WorstSample = PositionSample & { errorKm: number };

export interface TableSummary {
  sampleCount: number;
  maxDistanceErrorKm: number;
  maxAngularErrorArcsec: number;
  outside: number;
}

export interface EphemerisCheck {
  retrievedAt: string;
  query: Record<string, string>;
  bodyId: string;
  /** Target solution from the Horizons headers, paired with the SBDB record at fit time. */
  sbdb?: { horizonsSolutionId: string; retrievedAt: string; solution: SmallBodySolution };
  kind: NonNullable<EphemerisTable['kind']>;
  targetKm: number;
  met: boolean;
  rung: 'trials' | 'ladder-ellipse' | 'ladder-chebyshev' | 'orbital-harmonics';
  maxBoundaryJumpKm?: number;
  chosen: { segmentDays: number; degree?: number };
  heldOutSummary: TableSummary;
  denseSummary: TableSummary;
  heldOutWorst: WorstSample;
  denseWorst: WorstSample;
  // JSON represents a trial without a measured maximum by null and its failed segment index.
  trials: Array<{ segmentDays: number; degree?: number; maxKm: number | null; bytes: number; failedSegment?: number }>;
  heldOut: PositionSample[];
  dense: PositionSample[];
}

export function gridSamples<T extends PositionSample>(rows: readonly T[], startJdTdb: number, stepDays: number, count: number, label: string): T[] {
  const grid = new Array<T>(count);
  for (const row of rows) {
    const index = Math.round((row.jdTdb - startJdTdb) / stepDays);
    const expected = startJdTdb + index * stepDays;
    // Horizons prints decimal Julian dates. Allow two float64 ulps at this epoch for roundoff.
    if (!Number.isFinite(row.jdTdb) || Math.abs(expected - row.jdTdb) > 2 * Number.EPSILON * Math.max(1, Math.abs(expected)) || index < 0 || index >= count) {
      throw new Error(`off-grid Horizons sample for ${label} at JD ${row.jdTdb}`);
    }
    if (grid[index]) throw new Error(`duplicate Horizons sample for ${label} at JD ${expected}`);
    grid[index] = row;
  }
  for (let index = 0; index < count; index++) {
    if (!grid[index]) throw new Error(`missing Horizons sample for ${label} at JD ${startJdTdb + index * stepDays}`);
  }
  return grid;
}

export function fitSamplesPerSegment(fit: readonly PositionSample[], startJdTdb: number, segmentDays: number, count: number): number[] {
  const counts = new Array<number>(count).fill(0);
  for (const { jdTdb } of fit) {
    // Match fitTable's shared-boundary rule in segment coordinates.
    const offset = (jdTdb - startJdTdb) / segmentDays;
    const index = Math.floor(offset + 1e-9);
    if (index >= 0 && index < count) counts[index]!++;
    if (index >= 1 && index <= count && Math.abs(offset - index) < 1e-9) counts[index - 1]!++;
  }
  return counts;
}

export function measureTable(table: EphemerisTable, samples: readonly PositionSample[]): TableSummary & { worst: WorstSample | null } {
  let outside = 0;
  let worst: WorstSample | null = null;
  let maxAngularErrorArcsec = 0;
  for (const sample of samples) {
    const position = evaluateTable(table, sample.jdTdb);
    if (!position) { outside++; continue; }
    const errorKm = distance(position, sample.positionKm);
    if (!worst || errorKm > worst.errorKm) worst = { ...sample, errorKm };
    maxAngularErrorArcsec = Math.max(maxAngularErrorArcsec, angleBetween(position, sample.positionKm) / ARCSEC);
  }
  return { sampleCount: samples.length - outside, outside, maxDistanceErrorKm: worst?.errorKm ?? 0, maxAngularErrorArcsec, worst };
}

export function chooseSetting(trials: readonly { maxKm: number; bytes: number }[], targetKm: number): { index: number; met: boolean } {
  if (!trials.length) throw new Error('no ephemeris settings to compare');
  let index = 0;
  for (const [i, trial] of trials.entries()) {
    const best = trials[index]!;
    if (Number.isFinite(trial.maxKm) && trial.maxKm <= targetKm) {
      if (best.maxKm > targetKm || trial.bytes < best.bytes) index = i;
    } else if (trial.maxKm < best.maxKm) {
      index = i;
    }
  }
  return { index, met: Number.isFinite(trials[index]!.maxKm) && trials[index]!.maxKm <= targetKm };
}

export function horizonsCheckFrom(check: Pick<EphemerisCheck, 'heldOutSummary' | 'denseSummary'>, sourceId: string): HorizonsCheck {
  const { heldOutSummary: held, denseSummary: dense } = check;
  return {
    sourceId, sampleCount: held.sampleCount + dense.sampleCount,
    maxDistanceErrorKm: Math.max(held.maxDistanceErrorKm, dense.maxDistanceErrorKm),
    maxAngularErrorArcsec: Math.max(held.maxAngularErrorArcsec, dense.maxAngularErrorArcsec),
  };
}
