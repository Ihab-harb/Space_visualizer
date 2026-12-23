import { buildHarmonicEphemeris } from '../lib/harmonicEphemeris';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { ChebyshevFileSchema, EllipseSegmentsFileSchema, type EphemerisTable } from '../../src/core/catalog/schema';
import { fitTable } from '../lib/chebyshevFit';
import type { Vec3 } from '../../src/core/math/vec3';
import { fitEllipseTable, fitPoleFromSamples, inFitPlane } from '../lib/ellipseFit';
import { fetchCached } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import { publishEphemerisPair, recoverEphemerisPair } from '../lib/publishEphemeris';
import { chooseSetting, fitSamplesPerSegment, gridSamples, measureTable, type EphemerisCheck, type PositionSample } from '../lib/tableCheck';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN, ephemerisByteLimit, fetchEndJd, MIN_FIT_SAMPLES, type EphemerisBodySpec, type EphemerisTrial } from '../sources/ephemerisBodies';
import { acceptHorizons, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsChunkUrl, horizonsListUrl, parseHorizonsStateTable, parseHorizonsVectorTable, REFERENCE_QUERY } from '../sources/horizons';
import { parseGmKernel } from '../sources/naifGm';
import { fetchSbdb, horizonsSolutionId } from '../sources/sbdb';
import { SOURCE_SPECS } from '../sources/registry';

const rawDir = path.resolve('pipeline/raw');
const tableDir = 'public/data/solar-system/ephemeris';
const tableFile = (id: string) => path.join(tableDir, id + '.json');
const checkFile = (id: string) => `pipeline/reference/ephemeris-checks/${id}.json`;
const start = EPHEMERIS_SPAN.startJdTdb;
const maxRows = 20000;
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const only = args.find(arg => arg.startsWith('--only='))?.slice(7).split(',');
if (args.some(arg => arg !== '--offline' && !arg.startsWith('--only=')) || args.filter(arg => arg.startsWith('--only=')).length > 1) {
  throw new Error('Usage: npm run ephemerides -- [--only=id[,id]] [--offline]');
}
if (only?.some(id => !EPHEMERIS_BODIES.some(body => body.id === id))) throw new Error(`Unknown ephemeris body in --only=${only.join(',')}`);

type State = ReturnType<typeof parseHorizonsStateTable>[number];
type Grid = { fit: PositionSample[]; heldOut: PositionSample[] };
type Summary = ReturnType<typeof measureTable>;
type Trial = EphemerisTrial & {
  maxKm: number; bytes: number; failedSegment?: number;
  result?: { table: EphemerisTable; heldOut: Summary; dense: Summary };
};

async function loadBody(body: EphemerisBodySpec) {
  let retrievedAt = '';
  let solutionId: string | undefined;
  async function chunk<T extends PositionSample>(
    url: string, name: string, count: number, first: number, stepDays: number, parse: (result: string) => T[],
  ) {
    const filename = `horizons-eph-${body.id}-${name}.txt`;
    const validate = acceptHorizons(count);
    let rows: T[] = [];
    const fetched = await fetchCached(url, filename, {
      offline, rawDir, cacheFirst: true, retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
      accept(text) {
        const reason = validate(text);
        if (reason) return reason;
        try {
          const result = JSON.parse(text).result;
          rows = gridSamples(parse(result), first, stepDays, count, filename);
          if (body.command.endsWith(';')) solutionId = horizonsSolutionId(result, body.command, solutionId);
          return null;
        } catch (error) { return String(error); }
      },
    });
    retrievedAt = retrievedAt > fetched.retrievedAt ? retrievedAt : fetched.retrievedAt;
    console.log(`${fetched.fromCache ? 'cached' : 'fetched'} ${filename} (${rows.length} rows)`);
    if (!fetched.fromCache) await sleep(HORIZONS_GAP_MS);
    return rows;
  }
  async function positions(first: number, count: number, stepMinutes: number, name: string) {
    // A fractional JD may encode the final minute just below its exact instant. A one-second
    // margin includes that sample without reaching the next, even at the smallest (1 min) step.
    const stopJdTdb = first + ((count - 1) * stepMinutes + 1 / 60) / 1440;
    const url = horizonsChunkUrl({ ...body, startJdTdb: first, stopJdTdb, stepMinutes, vectors: 'position' });
    return chunk(url, name, count, first, stepMinutes / 1440, parseHorizonsVectorTable);
  }
  async function loadGrid(stepMinutes: number): Promise<Grid> {
    const count = Math.ceil((fetchEndJd(body) - start) * 1440 / stepMinutes) + 1;
    const fit: PositionSample[] = [], heldOut: PositionSample[] = [];
    for (let offset = 0; offset < count; offset += maxRows) {
      const first = start + offset * stepMinutes / 1440;
      const rows = await positions(first, Math.min(maxRows, count - offset), stepMinutes, `${stepMinutes}m-${first}`);
      for (const [i, row] of rows.entries()) ((offset + i) % 2 === 0 ? fit : heldOut).push(row);
    }
    return { fit, heldOut };
  }
  const grid = await loadGrid(body.stepMinutes);
  const denseStep = body.periodDays === null ? 720 : Math.max(1, Math.floor(body.periodDays * 1440 / 100));
  const duration = body.periodDays === null ? 64 : 2 * body.periodDays;
  const dense: PositionSample[] = [];
  for (const jd of DENSE_WINDOW_STARTS) {
    dense.push(...await positions(jd, Math.floor(duration * 1440 / denseStep) + 1, denseStep, `dense-${jd}`));
  }
  let seed: { firstState: State; gmKm3S2: number; periodDays: number } | undefined;
  let fitPole: Vec3 | undefined;
  let ellipseSamples = grid.fit;
  if (body.gm && body.periodDays) {
    const cached = await fetchCached(SOURCE_SPECS.naifGm.url, 'gm_de440.tpc', { offline, rawDir, cacheFirst: true });
    const gm = parseGmKernel(cached.text);
    const gmKm3S2 = gm.get(body.gm.body)! + gm.get(body.gm.centre)!;
    if (!(gmKm3S2 > 0)) throw new Error(`Missing DE440 GM for ${body.id} or ${body.centreId}`);
    const url = horizonsListUrl({ ...body, jdsTdb: [start], vectors: 'state' });
    const [firstState] = await chunk(url, 'state', 1, start, 1, parseHorizonsStateTable);
    let initialState = firstState;
    if (body.fitPlane === 'mean-orbit') {
      fitPole = fitPoleFromSamples(grid.fit);
      const local = inFitPlane(grid.fit, firstState, fitPole);
      ellipseSamples = local.fit;
      initialState = local.firstState;
    }
    seed = { firstState: initialState, gmKm3S2, periodDays: body.periodDays };
  }
  const sbdb = solutionId ? await fetchSbdb(body.command, solutionId, { rawDir, offline, cacheFirst: true }) : undefined;
  return { grid, dense, seed, fitPole, ellipseSamples, loadGrid, sbdb, retrievedAt: () => retrievedAt };
}

function fitTrial(body: EphemerisBodySpec, setting: EphemerisTrial, grid: Grid, data: Awaited<ReturnType<typeof loadBody>>): Trial {
  const { segmentDays, degree } = setting;
  const count = Math.ceil((EPHEMERIS_SPAN.endJdTdb - start) / segmentDays);
  const end = fetchEndJd(body, setting);
  const fit = (degree === undefined ? data.ellipseSamples : grid.fit).filter(row => row.jdTdb <= end);
  const minimum = degree === undefined ? MIN_FIT_SAMPLES.ellipse : degree + 1;
  const short = fitSamplesPerSegment(fit, start, segmentDays, count).findIndex(n => n < minimum);
  const failed = (failedSegment: number) => ({ ...setting, failedSegment, maxKm: Infinity, bytes: 0 });
  if (short >= 0) return failed(short);
  const header = { schemaVersion: 1, bodyId: body.id, centreId: body.centreId, sourceId: 'jpl-horizons',
    frame: 'ecliptic-j2000', unit: 'km', startJdTdb: start, segmentDays };
  let table: EphemerisTable;
  if (degree === undefined) {
    if (!data.seed) throw new Error(`Missing state for ellipse fit of ${body.id}`);
    const result = fitEllipseTable(fit, { ...data.seed, startJdTdb: start, segmentDays, segmentCount: count, failMaxKm: 10 * body.targetKm });
    if (result.failedSegment !== null) return failed(result.failedSegment);
    table = EllipseSegmentsFileSchema.parse({ ...header, kind: 'ellipse-segments', ...(data.fitPole && { fitPole: data.fitPole }), segments: result.segments });
  } else {
    const segments = fitTable(fit, { startJdTdb: start, segmentDays, degree, roundKm: 0.001 });
    table = ChebyshevFileSchema.parse({ ...header, degree, segments });
  }
  if (table.segments.length !== count) throw new Error(`Incomplete fit of ${body.id}: ${table.segments.length} of ${count} segments`);
  const heldOut = measureTable(table, grid.heldOut);
  const dense = measureTable(table, data.dense);
  if (!heldOut.worst || !dense.worst || dense.outside) throw new Error(`Incomplete verification of ${body.id}`);
  return { ...setting, maxKm: Math.max(heldOut.maxDistanceErrorKm, dense.maxDistanceErrorKm),
    bytes: Buffer.byteLength(JSON.stringify(table)), result: { table, heldOut, dense } };
}

async function publish(body: EphemerisBodySpec, table: EphemerisTable, check: EphemerisCheck, bytes: number, previousBytes: number) {
  if (bytes > ephemerisByteLimit(body.id)) throw new Error(`${body.id} exceeds its ${ephemerisByteLimit(body.id)}-byte allocation: ${bytes} bytes, target ${body.targetKm} km`);
  if (previousBytes + bytes > 8e6) throw new Error(`Ephemeris tables exceed 8 MB at ${body.id}: ${previousBytes + bytes} bytes`);
  await publishEphemerisPair(tableFile(body.id), table, checkFile(body.id), check);
}

async function build(body: EphemerisBodySpec, previousBytes: number) {
  if (body.kind === 'orbital-harmonics') {
    const { table, check, report } = await buildHarmonicEphemeris(body, offline);
    if (!check.met) throw Error(`${body.id} missed its harmonic accuracy or continuity target: ${JSON.stringify(report)}`);
    await publish(body, table, check, report.bytes, previousBytes);
    console.log(`${body.id}: orbital-harmonics, ${table.segments.length} segments of ${table.segmentDays} d, held-out max ${check.heldOutWorst.errorKm.toFixed(6)} km over ${check.heldOutSummary.sampleCount}, dense max ${check.denseWorst.errorKm.toFixed(6)} km over ${check.dense.length}, target ${body.targetKm} km, ${report.bytes} bytes, met`);
    return report.bytes;
  }
  const data = await loadBody(body);
  const trials: EphemerisCheck['trials'] = [];
  let grid = data.grid;
  let stepMinutes = body.stepMinutes;
  const groups = [
    { rung: 'trials', settings: body.trials },
    ...body.ladder.filter(s => s.degree === undefined).map(s => ({ rung: 'ladder-ellipse' as const, settings: [s] })),
    { rung: 'ladder-chebyshev', settings: body.ladder.filter(s => s.degree !== undefined) },
  ] as const;
  let lastMiss = '';
  for (const { rung, settings } of groups) {
    if (!settings.length) continue;
    const step = settings[0].stepMinutes ?? body.stepMinutes;
    if (step !== stepMinutes) { grid = await data.loadGrid(step); stepMinutes = step; }
    const results = settings.map(setting => {
      const trial = fitTrial(body, setting, grid, data);
      const { segmentDays, degree, failedSegment, bytes, maxKm } = trial;
      trials.push({ segmentDays, degree, bytes, maxKm: Number.isFinite(maxKm) ? maxKm : null, failedSegment });
      const detail = trial.result
        ? `${maxKm.toFixed(6)} km, ${bytes} bytes, held-out ${trial.result.heldOut.maxDistanceErrorKm.toFixed(6)} km, dense ${trial.result.dense.maxDistanceErrorKm.toFixed(6)} km`
        : `failed segment ${failedSegment}`;
      console.log(`${body.id} ${rung}, ${segmentDays} d${degree ? `, degree ${degree}` : ''}: ${detail}`);
      return trial;
    });
    const { index, met } = chooseSetting(results, body.targetKm);
    const trial = results[index];
    if (!met) {
      lastMiss = `${body.id} MISSED ${rung}: ${trial.maxKm} km, target ${body.targetKm} km`;
      console.warn(lastMiss);
      // An unconverged trial has no measured error. Continue down the ladder in that case.
      if (Number.isFinite(trial.maxKm) && trial.maxKm > 3 * body.targetKm) throw new Error(lastMiss);
      continue;
    }
    const { table, heldOut, dense } = trial.result!;
    const { worst: heldOutWorst, ...heldOutSummary } = heldOut;
    const { worst: denseWorst, ...denseSummary } = dense;
    const inRange = grid.heldOut.filter(row => row.jdTdb <= fetchEndJd(body, trial));
    const size = Math.min(1000, inRange.length);
    const chosen = { segmentDays: trial.segmentDays, degree: trial.degree };
    const check: EphemerisCheck = {
      bodyId: body.id, retrievedAt: data.retrievedAt(), sbdb: data.sbdb,
      query: { ...REFERENCE_QUERY, COMMAND: `'${body.command}'`, CENTER: `'500@${body.centre === 'sun' ? 10 : body.centre}'`, STEP_SIZE: `'${stepMinutes} m'` },
      kind: trial.degree === undefined ? 'ellipse-segments' : 'chebyshev', targetKm: body.targetKm, met, rung, chosen,
      heldOutSummary, denseSummary, heldOutWorst: heldOutWorst!, denseWorst: denseWorst!, trials,
      heldOut: Array.from({ length: size }, (_, i) => inRange[Math.round(i * (inRange.length - 1) / Math.max(1, size - 1))]),
      dense: data.dense,
    };
    await publish(body, table, check, trial.bytes, previousBytes);
    console.log(`${body.id}: ${check.kind}, ${table.segments.length} segments of ${trial.segmentDays} d${trial.degree ? `, degree ${trial.degree}` : ''}, held-out max ${heldOut.maxDistanceErrorKm.toFixed(6)} km (${heldOut.maxAngularErrorArcsec.toFixed(4)}″) over ${heldOut.sampleCount}, dense max ${dense.maxDistanceErrorKm.toFixed(6)} km over ${dense.sampleCount}, target ${body.targetKm} km, ${(trial.bytes / 1e6).toFixed(6)} MB, met`);
    return trial.bytes;
  }
  throw new Error(`${lastMiss}; no remaining settings`);
}

await withOutputLock(tableDir, 'ephemerides', async () => {
  const sizes = new Map<string, number>();
  let bytes = 0;
  for (const { id } of EPHEMERIS_BODIES) {
    await recoverEphemerisPair(tableFile(id), checkFile(id));
    try {
      const { size } = await stat(tableFile(id));
      sizes.set(id, size);
      bytes += size;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  for (const body of EPHEMERIS_BODIES.filter(body => !only || only.includes(body.id))) {
    // Other selected bodies keep their current files until their own fits succeed.
    const retainedBytes = bytes - (sizes.get(body.id) ?? 0);
    bytes = retainedBytes + await build(body, retainedBytes);
  }
  console.log(`Total table size: ${(bytes / 1e6).toFixed(6)} MB`);
});
