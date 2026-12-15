import { createHash } from 'node:crypto';
import { ChebyshevFileSchema, type ChebyshevFile } from '../../src/core/catalog/schema';
import { evaluateChebyshev, smallBodyPosition } from '../../src/core/ephemeris/chebyshev';
import { distance, length, sub } from '../../src/core/math/vec3';
import { SOURCE_SPECS } from '../sources/registry';
import type { SmallBodyRecord } from '../sources/smallBodies';
import { fitTable } from './chebyshevFit';
import { gridSamples, measureTable, type PositionSample } from './tableCheck';

// Leave headroom below the 10 km publication limit between validation samples.
const TARGET_KM = 5;

function largestJoin(table: ChebyshevFile) {
  let largest = 0;
  for (let i = 1; i < table.segments.length; i++) {
    const jd = table.startJdTdb + i * table.segmentDays;
    const left = { ...table, startJdTdb: jd - table.segmentDays, segments: [table.segments[i - 1]!] };
    largest = Math.max(largest, distance(evaluateChebyshev(left, jd)!, evaluateChebyshev(table, jd)!));
  }
  return largest;
}

export function tableHash(table: ChebyshevFile) {
  return createHash('sha256').update(JSON.stringify(table)).digest('hex');
}

export function fitSmallBody(body: SmallBodyRecord, rows: PositionSample[], halfDays?: PositionSample[]) {
  const startJdTdb = rows[0]!.jdTdb;
  const span = rows.at(-1)!.jdTdb - startJdTdb;
  if (span <= 0 || span % 64) throw new Error('Expected complete 64-day intervals');
  const grid = gridSamples(rows, startJdTdb, 1, span + 1, body.id);
  const validation = halfDays ? gridSamples(halfDays, startJdTdb + 0.5, 1, span, body.id) : grid.filter((_, i) => i % 2 === 1);
  const fit = halfDays ? grid : grid.filter((_, i) => i % 2 === 0);
  const residuals = fit.map(({ jdTdb, positionKm }) => ({
    jdTdb, positionKm: sub(positionKm, smallBodyPosition(body.basis, jdTdb)),
  }));
  const maxUncorrectedKm = residuals.reduce((max, p) => Math.max(max, length(p.positionKm)), 0);
  const trials = [];
  for (const [segmentDays, degree] of [[64, 10], [64, 14], [32, 10], [32, 13], [16, 10], [16, 8], [8, 7], [8, 4]] as const) {
    if (degree > segmentDays / (halfDays ? 1 : 2)) continue;
    const table = ChebyshevFileSchema.parse({
      schemaVersion: 1, bodyId: body.id, centreId: 'sun', frame: 'ecliptic-j2000', unit: 'km',
      sourceId: SOURCE_SPECS.jplHorizons.id, startJdTdb, segmentDays, degree, basis: body.basis,
      segments: fitTable(residuals, { startJdTdb, segmentDays, degree, roundKm: 0.0001 }),
    });
    const heldOut = measureTable(table, validation);
    const maxJoinKm = largestJoin(table);
    trials.push({ segmentDays, degree, maxKm: heldOut.maxDistanceErrorKm, maxJoinKm });
    if (heldOut.outside || !heldOut.worst || heldOut.maxDistanceErrorKm > TARGET_KM || maxJoinKm > TARGET_KM) continue;
    return { table, check: { body, sha256: tableHash(table), fitStepDays: halfDays ? 1 : 2, targetKm: TARGET_KM, maxUncorrectedKm, heldOut, maxJoinKm, trials } };
  }
  throw new Error(body.id + ' failed correction target: ' + JSON.stringify(trials));
}
