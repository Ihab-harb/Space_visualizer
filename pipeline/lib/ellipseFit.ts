import { ELLIPSE_FIELDS } from '../../src/core/catalog/schema';
import { positionAtEccentricAnomaly } from '../../src/core/ephemeris/conic';
import { ellipseSegmentAt } from '../../src/core/ephemeris/ellipseSegments';
import { fitPlaneBasis, toFitPlane } from '../../src/core/ephemeris/fitPlane';
import { stateToConic } from '../../src/core/ephemeris/osculating';
import { normalizeDeg180, RAD } from '../../src/core/math/angles';
import { add, cross, length, normalize, scale, type Vec3 } from '../../src/core/math/vec3';
import { SECONDS_PER_DAY } from '../../src/core/units';

export type EllipseParams = readonly number[];
type Sample = { jdTdb: number; positionKm: Vec3 };
type TimedState = Sample & { velocityKmS: Vec3 };
type RelativeSample = { t: number; positionKm: Vec3 };
const roundingDecimals = [3, 9, 8, 8, 11, 8, 11, 8, 11, 15];

/** Mean areal normal on the uniformly timed training grid. The oriented chords
 * follow the orbit when consecutive training positions are less than half a turn apart. */
export function fitPoleFromSamples(fit: readonly Sample[]): Vec3 {
  let sum: Vec3 = [0, 0, 0];
  for (let i = 1; i < fit.length; i++) {
    sum = add(sum, cross(fit[i - 1].positionKm, fit[i].positionKm));
  }
  if (!(length(sum) > 0)) throw new Error('Cannot estimate a fit pole from degenerate positions');
  return normalize(sum);
}

export function inFitPlane(fit: readonly Sample[], firstState: TimedState, fitPole: Vec3) {
  const basis = fitPlaneBasis(fitPole);
  return {
    fit: fit.map(({ jdTdb, positionKm }) => ({ jdTdb, positionKm: toFitPlane(positionKm, basis) })),
    firstState: {
      jdTdb: firstState.jdTdb,
      positionKm: toFitPlane(firstState.positionKm, basis),
      velocityKmS: toFitPlane(firstState.velocityKmS, basis),
    },
  };
}

export function osculatingStart(state: Omit<TimedState, 'jdTdb'>, gmKm3S2: number): EllipseParams {
  const { conic, eccentricAnomalyRad: E } = stateToConic(state.positionKm, state.velocityKmS, gmKm3S2);
  const { aKm, e } = conic;
  const varpi = normalizeDeg180((conic.nodeRad + conic.argPeriRad) * RAD);
  const lambda = normalizeDeg180(varpi + (E - e * Math.sin(E)) * RAD);
  const n = Math.sqrt(gmKm3S2 / aKm ** 3) * RAD * SECONDS_PER_DAY;
  return [aKm, e, conic.iRad * RAD, conic.nodeRad * RAD, 0, varpi, 0, lambda, n, 0];
}

export function propagateStart(params: EllipseParams, dt: number): EllipseParams {
  const p = [...params];
  p[3] = normalizeDeg180(p[3] + p[4] * dt);
  p[5] = normalizeDeg180(p[5] + p[6] * dt);
  p[7] = normalizeDeg180(p[7] + (p[8] + 0.5 * p[9] * dt) * dt);
  p[8] += p[9] * dt;
  return p;
}

// A signed eccentricity is smooth through zero when its negative branch rotates periapsis.
function foldE(p: number[]): number[] {
  if (p[1] < 0) {
    p[1] = -p[1];
    p[5] += 180;
  }
  return p;
}

function residuals(samples: readonly RelativeSample[], p: EllipseParams, out: Float64Array) {
  let sum = 0;
  let worst = 0;
  for (let i = 0; i < samples.length; i++) {
    const { conic, eccentricAnomalyRad } = ellipseSegmentAt(p, samples[i].t);
    const predicted = positionAtEccentricAnomaly(conic, eccentricAnomalyRad);
    let squared = 0;
    for (let axis = 0; axis < 3; axis++) {
      const r = predicted[axis] - samples[i].positionKm[axis];
      out[3 * i + axis] = r;
      squared += r * r;
    }
    sum += squared;
    worst = Math.max(worst, squared);
  }
  return { sum, worst };
}

function inner(a: Float64Array, b: Float64Array): number {
  let v = 0;
  for (let i = 0; i < a.length; i++) v += a[i] * b[i];
  return v;
}

// Cholesky solve of the symmetric, diagonally damped normal equations.
function dampedStep(gram: number[][], gradient: number[], damping: number): number[] {
  const L = gram.map(row => [...row]);
  const n = L.length;
  const step = gradient.map(v => -v);
  for (let i = 0; i < n; i++) {
    L[i][i] += damping * (gram[i][i] || 1);
    for (let j = 0; j <= i; j++) {
      let v = L[i][j];
      for (let k = 0; k < j; k++) v -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(v) : v / L[j][j];
    }
    for (let j = 0; j < i; j++) step[i] -= L[i][j] * step[j];
    step[i] /= L[i][i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j < n; j++) step[i] -= L[j][i] * step[j];
    step[i] /= L[i][i];
  }
  return step;
}

export function fitEllipseSegment(
  samples: readonly RelativeSample[], start: EllipseParams,
  opts: { maxIterations?: number; free?: readonly boolean[] } = {},
) {
  if (samples.length < 6) throw new Error('need at least 6 samples');
  const free = ELLIPSE_FIELDS.map((_, i) => i).filter(i => !opts.free || opts.free[i]);
  const rows = 3 * samples.length;
  const residual = new Float64Array(rows);
  const scratch = new Float64Array(rows);
  const jacobian = free.map(() => new Float64Array(rows));
  let p = foldE([...start]);
  let cost = residuals(samples, p, residual);
  let damping = 1e-3;
  let converged = cost.sum === 0 || free.length === 0;
  let iterations = 0;
  let linearize = true;
  let gram: number[][] = [];
  let gradient: number[] = [];
  while (!converged && iterations < (opts.maxIterations ?? 100)) {
    iterations++;
    if (linearize) {
      const h = [p[0] * 1e-6, 1e-8, 1e-7, 1e-7, 1e-9, 1e-7, 1e-9, 1e-7, 1e-9, 1e-12];
      for (const [j, index] of free.entries()) {
        const plus = [...p], minus = [...p];
        plus[index] += h[index];
        minus[index] -= h[index];
        if (index === 1) plus[index] = Math.min(plus[index], 1 - Number.EPSILON / 2);
        const width = plus[index] - minus[index];
        residuals(samples, foldE(plus), jacobian[j]);
        residuals(samples, foldE(minus), scratch);
        for (let k = 0; k < rows; k++) jacobian[j][k] = width ? (jacobian[j][k] - scratch[k]) / width : 0;
      }
      gradient = jacobian.map(column => inner(column, residual));
      gram = free.map(() => Array<number>(free.length));
      for (let i = 0; i < free.length; i++) {
        for (let j = 0; j <= i; j++) gram[i][j] = gram[j][i] = inner(jacobian[i], jacobian[j]);
      }
    }
    const step = dampedStep(gram, gradient, damping);
    const next = [...p];
    free.forEach((index, j) => { next[index] += step[j]; });
    foldE(next);
    const valid = next.every(Number.isFinite) && next[0] > 0 && next[1] < 1;
    const trial = valid ? residuals(samples, next, scratch) : { sum: Infinity, worst: Infinity };
    converged = Math.abs(cost.sum - trial.sum) <= 1e-12 * cost.sum;
    linearize = trial.sum < cost.sum;
    if (linearize) {
      cost = trial;
      p = next;
      residual.set(scratch);
      damping = Math.max(1e-15, damping / 3);
      converged ||= trial.sum === 0;
    } else {
      damping *= 10;
    }
  }
  return {
    params: propagateStart(p, 0), rmsKm: Math.sqrt(cost.sum / samples.length),
    maxKm: Math.sqrt(cost.worst), iterations, converged,
  };
}

export function seedEllipse(
  fit: readonly Sample[], firstState: TimedState, gmKm3S2: number, periodDays: number, middleJdTdb: number,
): EllipseParams {
  let p = osculatingStart(firstState, gmKm3S2);
  // Most moon grids give only three *fitted* samples per period. Extend a short
  // one- or two-period window just enough to make its fit possible.
  for (const periods of [1, 2]) {
    const window: RelativeSample[] = [];
    for (const s of fit) {
      const t = s.jdTdb - firstState.jdTdb;
      if (t > periods * periodDays && window.length >= 6) break;
      window.push({ t, positionKm: s.positionKm });
    }
    const free = ELLIPSE_FIELDS.map((_, i) => i !== 9 && (periods === 2 || (i !== 4 && i !== 6)));
    p = fitEllipseSegment(window, p, { free }).params;
  }
  return propagateStart(p, middleJdTdb - firstState.jdTdb);
}

// Estimate a fresh tangent from positions at their known orbital phases. A
// straight chord difference aliases fast moons sampled near half a turn apart.
function localState(fit: readonly Sample[], periodDays: number): TimedState | null {
  const first = fit[0];
  const n = 2 * Math.PI / periodDays;
  let weight = 0;
  const tangent: [number, number, number] = [0, 0, 0];
  for (const s of fit.slice(1, 7)) {
    const phase = (s.jdTdb - first.jdTdb) * n;
    const sin = Math.sin(phase), cos = Math.cos(phase);
    weight += sin * sin;
    for (let j = 0; j < 3; j++) tangent[j] += sin * (s.positionKm[j] - cos * first.positionKm[j]);
  }
  return weight > 1e-12 ? { ...first, velocityKmS: scale(tangent, n / (weight * SECONDS_PER_DAY)) } : null;
}

export function fitEllipseTable(fit: readonly Sample[], opts: {
  startJdTdb: number; segmentDays: number; segmentCount: number; firstState: TimedState;
  gmKm3S2: number; periodDays: number; failMaxKm: number;
}): { segments: number[][]; maxFitKm: number; failedSegment: number | null } {
  const { startJdTdb, segmentDays, segmentCount, gmKm3S2, periodDays } = opts;
  const segments: number[][] = [];
  let previous: EllipseParams | undefined;
  let maxFitKm = 0;
  let begin = 0;
  for (let k = 0; k < segmentCount; k++) {
    const from = startJdTdb + k * segmentDays, to = startJdTdb + (k + 1) * segmentDays;
    const middle = startJdTdb + (k + 0.5) * segmentDays;
    while (begin < fit.length && fit[begin].jdTdb < from) begin++;
    let end = begin;
    while (end < fit.length && fit[end].jdTdb <= to) end++;
    const bucket = fit.slice(begin, end);
    if (bucket.length < 6) return { segments, maxFitKm: Infinity, failedSegment: k };
    const samples = bucket.map(s => ({ t: s.jdTdb - middle, positionKm: s.positionKm }));
    const fitFromState = (state: TimedState) => {
      let seed: EllipseParams;
      // A poor local velocity estimate may not even describe an ellipse.
      try { seed = seedEllipse(bucket, state, gmKm3S2, periodDays, middle); }
      catch (err) {
        if (err instanceof RangeError) return null;
        throw err;
      }
      return fitEllipseSegment(samples, seed);
    };
    let solution = previous
      ? fitEllipseSegment(samples, propagateStart(previous, segmentDays))
      : fitFromState(opts.firstState);
    if (!solution || !solution.converged || solution.maxKm > opts.failMaxKm) {
      const state = localState(bucket, periodDays);
      if (state) solution = fitFromState(state) ?? solution;
      if (!solution || !solution.converged || solution.maxKm > opts.failMaxKm) {
        return { segments, maxFitKm: Math.max(maxFitKm, solution?.maxKm ?? Infinity), failedSegment: k };
      }
    }
    previous = solution.params;
    segments.push(previous.map((v, i) => Number(v.toFixed(roundingDecimals[i]))));
    maxFitKm = Math.max(maxFitKm, solution.maxKm);
    // Boundary samples belong to both adjacent fits.
    begin = fit[end - 1].jdTdb === to ? end - 1 : end;
  }
  return { segments, maxFitKm, failedSegment: null };
}
