/** Replay the M3 harmonic trials. Prints measurements and leaves the public catalogue untouched. */
import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { distance, type Vec3 } from '../../src/core/math/vec3';
import { fetchCached } from '../lib/fetchCached';
import { gridSamples, type PositionSample } from '../lib/tableCheck';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN, fetchEndJd, type EphemerisBodySpec } from '../sources/ephemerisBodies';
import { acceptHorizons, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsChunkUrl, parseHorizonsVectorTable } from '../sources/horizons';

const { startJdTdb, endJdTdb } = EPHEMERIS_SPAN;
const periodsPerSegment: Record<string, number> = { deimos: 32, europa: 16, ganymede: 32 };

function extraFrequencies(body: EphemerisBodySpec, periods: number) {
  const frequencies: number[] = [];
  if (body.centreId !== 'jupiter') return frequencies;
  for (const neighbour of EPHEMERIS_BODIES) {
    if (neighbour.id === body.id || neighbour.centreId !== body.centreId) continue;
    const ratio = body.periodDays! / neighbour.periodDays!;
    for (const term of [ratio, 2 - ratio, 2 * ratio - 1, 3 - 2 * ratio]) {
      const f = Math.abs(term);
      if (f <= 7 && [0, 1, 2, ...frequencies].every(other => Math.abs(f - other) * periods >= 1)) {
        frequencies.push(f);
      }
    }
  }
  return frequencies;
}

function basis(jd: number, mid: number, days: number, period: number, frequencies: readonly number[]) {
  const tau = 2 * (jd - mid) / days;
  const angle = (jd - mid) * 2 * Math.PI / period;
  const terms = [1, Math.cos(angle), Math.sin(angle), Math.cos(2 * angle), Math.sin(2 * angle)];
  const values = terms.flatMap(x => [x, x * tau, x * (1.5 * tau * tau - 0.5)]);
  for (const f of frequencies) values.push(Math.cos(f * angle), Math.sin(f * angle));
  return values;
}

/** Each matrix row carries three right-hand sides for x, y and z. */
function fit(samples: readonly PositionSample[], at: (jd: number) => number[]) {
  const size = at(samples[0].jdTdb).length;
  const matrix = Array.from({ length: size }, () => new Float64Array(size + 3));
  for (const sample of samples) {
    const values = at(sample.jdTdb);
    for (let i = 0; i < size; i++) {
      const row = matrix[i];
      for (let j = 0; j < size; j++) row[j] += values[i] * values[j];
      for (let axis = 0; axis < 3; axis++) row[size + axis] += values[i] * sample.positionKm[axis];
    }
  }
  for (let i = 0; i < size; i++) {
    let pivot = i;
    for (let j = i + 1; j < size; j++) if (Math.abs(matrix[j][i]) > Math.abs(matrix[pivot][i])) pivot = j;
    [matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]];
    const diagonal = matrix[i][i];
    if (Math.abs(diagonal) < 1e-9) throw Error('Singular orbital harmonic fit');
    for (let k = i; k < size + 3; k++) matrix[i][k] /= diagonal;
    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const weight = matrix[j][i];
      for (let k = i; k < size + 3; k++) matrix[j][k] -= weight * matrix[i][k];
    }
  }
  return matrix.flatMap(row => Array.from(row.subarray(size), value => Number(value.toFixed(3))));
}

function position(coefficients: readonly number[], values: readonly number[]): Vec3 {
  const at = (axis: number) => values.reduce((sum, value, i) => sum + value * coefficients[3 * i + axis], 0);
  return [at(0), at(1), at(2)];
}

async function positions(body: EphemerisBodySpec, first: number, count: number, step: number, suffix: string, offline: boolean) {
  const stop = first + ((count - 1) * step + 1 / 60) / 1440;
  const url = horizonsChunkUrl({ ...body, startJdTdb: first, stopJdTdb: stop, stepMinutes: step, vectors: 'position' });
  const name = `horizons-eph-${body.id}-${suffix}.txt`;
  const validate = acceptHorizons(count);
  let rows: PositionSample[] = [];
  const fetched = await fetchCached(url, name, {
    rawDir: 'pipeline/raw', cacheFirst: true, offline, retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
    accept(text) {
      const error = validate(text);
      if (error) return error;
      try {
        rows = gridSamples(parseHorizonsVectorTable(JSON.parse(text).result), first, step / 1440, count, name);
        return null;
      } catch (err) { return String(err); }
    },
  });
  if (!fetched.fromCache) await sleep(HORIZONS_GAP_MS);
  return rows;
}

async function measure(body: EphemerisBodySpec, offline: boolean) {
  const period = body.periodDays!;
  const step = Math.floor(period * 1440 / 32);
  const days = Number((periodsPerSegment[body.id] * period).toFixed(4));
  const frequencies = extraFrequencies(body, days / period);
  const n = Math.ceil((endJdTdb - startJdTdb) / days);
  const end = startJdTdb + n * days;
  const count = Math.ceil((end - startJdTdb) * 1440 / step) + 1;
  const segments: number[][] = [];
  const train: PositionSample[] = [], held: PositionSample[] = [];
  const at = (i: number, jd: number) => basis(jd, startJdTdb + (i + 0.5) * days, days, period, frequencies);
  const evaluate = (i: number, jd: number) => position(segments[i], at(i, jd));
  let maxHeldKm = 0, heldCount = 0, overTarget = 0, maxJumpKm = 0;
  let worstJd: number = startJdTdb;
  function finishSegment() {
    const i = segments.length;
    if (Math.min(train.length, held.length) < Math.floor(days / period * 15)) throw Error(`Incomplete segment ${i}`);
    segments.push(fit(train, jd => at(i, jd)));
    for (const sample of held) {
      const error = distance(sample.positionKm, evaluate(i, sample.jdTdb));
      if (error > maxHeldKm) { maxHeldKm = error; worstJd = sample.jdTdb; }
      if (error > body.targetKm) overTarget++;
    }
    if (i) {
      const edge = startJdTdb + i * days;
      maxJumpKm = Math.max(maxJumpKm, distance(evaluate(i - 1, edge), evaluate(i, edge)));
    }
    heldCount += held.length;
    train.length = 0;
    held.length = 0;
  }
  for (let offset = 0; offset < count; offset += 20_000) {
    const size = Math.min(20_000, count - offset);
    const chunk = await positions(body, startJdTdb + offset * step / 1440, size, step, `harmonic-full-${step}m-${offset}-${size}`, offline);
    for (const [j, row] of chunk.entries()) {
      if (row.jdTdb >= end) continue;
      if (row.jdTdb >= startJdTdb + (segments.length + 1) * days) finishSegment();
      ((offset + j) % 2 === 0 ? train : held).push(row);
    }
  }
  finishSegment();
  if (segments.length !== n) throw Error(`Expected ${n} segments for ${body.id}`);
  function errorAt(row: PositionSample) {
    const index = Math.min(n - 1, Math.floor((row.jdTdb - startJdTdb) / days));
    if (row.jdTdb < startJdTdb || row.jdTdb > end) throw Error('Audit sample outside candidate range');
    return distance(row.positionKm, evaluate(index, row.jdTdb));
  }
  const denseStep = Math.floor(period * 1440 / 100);
  let maxDenseKm = 0, denseCount = 0;
  for (const first of DENSE_WINDOW_STARTS) {
    const rows = await positions(body, first, Math.floor(2 * period * 1440 / denseStep) + 1, denseStep, `dense-${first}`, offline);
    for (const row of rows) {
      maxDenseKm = Math.max(maxDenseKm, errorAt(row));
    }
    denseCount += rows.length;
  }
  const oldStep = body.stepMinutes;
  const oldCount = Math.ceil((fetchEndJd(body) - startJdTdb) * 1440 / oldStep) + 1;
  let archiveCount = 0, maxArchiveKm = 0, archiveWorstJd: number = startJdTdb;
  for (let offset = 0; offset < oldCount; offset += 20_000) {
    const first = startJdTdb + offset * oldStep / 1440;
    const rows = await positions(body, first, Math.min(20_000, oldCount - offset), oldStep, `${oldStep}m-${first}`, offline);
    for (const [j, row] of rows.entries()) {
      const k = offset + j;
      // Exclude any original held-out epoch used to train this finer fit.
      if (k % 2 === 0 || (k * oldStep) % (2 * step) === 0 || row.jdTdb > end) continue;
      const error = errorAt(row);
      if (error > maxArchiveKm) { maxArchiveKm = error; archiveWorstJd = row.jdTdb; }
      archiveCount++;
    }
  }
  const windows: { first: number; count: number; step: number; name: string }[] = [];
  if (body.id === 'deimos') {
    // These four off-grid windows were reserved during the earlier ellipse trial.
    for (const first of [2394417.202974537, 2410289.400196759, 2428149.764085648, 2461318.125196759]) {
      windows.push({ first, count: 521, step: 7, name: `peak-check-${first}-7m` });
    }
  }
  const peaks = new Set([worstJd, archiveWorstJd]);
  if (body.id === 'europa') peaks.add(2396451.258333333);
  if (body.id === 'ganymede') peaks.add(2436320.667361111);
  for (const jd of peaks) {
    const first = startJdTdb + (Math.floor((jd - period - startJdTdb) * 1440) * 60 + 43) / 86400;
    windows.push({ first, count: 1 + Math.ceil(2 * period * 1440 / 5), step: 5, name: `harmonic-audit-${first}-5m` });
  }
  let auditCount = 0, maxAuditKm = 0;
  for (const w of windows) {
    const rows = await positions(body, w.first, w.count, w.step, w.name, offline);
    for (const row of rows) maxAuditKm = Math.max(maxAuditKm, errorAt(row));
    auditCount += rows.length;
  }
  const serialized = JSON.stringify({
    schemaVersion: 1, bodyId: body.id, centreId: body.centreId, frame: 'ecliptic-j2000', unit: 'km',
    sourceId: 'jpl-horizons', kind: 'orbital-harmonics', ...(frequencies.length ? { extraFrequencies: frequencies } : {}),
    periodDays: period, startJdTdb, segmentDays: days, segments,
  });
  return { body: body.id, segments: n, bytes: Buffer.byteLength(serialized), sha256: createHash('sha256').update(serialized).digest('hex'),
    heldCount, maxHeldKm, worstJd, overTarget, denseCount, maxDenseKm, maxJumpKm, archiveCount, maxArchiveKm, auditCount, maxAuditKm };
}

const args = process.argv.slice(2);
const ids = args.filter(arg => arg !== '--offline');
if (!ids.length || ids.some(id => !Object.hasOwn(periodsPerSegment, id))) {
  throw Error('Usage: node --import tsx pipeline/scripts/measureHarmonicCandidates.ts [--offline] deimos|europa|ganymede [...]');
}
for (const id of ids) console.log(JSON.stringify(await measure(EPHEMERIS_BODIES.find(body => body.id === id)!, args.includes('--offline'))));
