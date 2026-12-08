import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EllipseSegmentsFileSchema } from '../../src/core/catalog/schema';
import { positionAtEccentricAnomaly } from '../../src/core/ephemeris/conic';
import { ellipseSegmentAt, ellipseSegmentsRange } from '../../src/core/ephemeris/ellipseSegments';
import { distance } from '../../src/core/math/vec3';
import { measureTable, type EphemerisCheck } from '../lib/tableCheck';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN } from '../sources/ephemerisBodies';

it.each(['titan', 'mimas'])('checks the committed %s pilot against its independent positions and budget', id => {
  const body = EPHEMERIS_BODIES.find(entry => entry.id === id)!;
  const bytes = readFileSync(`public/data/solar-system/ephemeris/${id}.json`);
  const table = EllipseSegmentsFileSchema.parse(JSON.parse(bytes.toString('utf8')));
  const check: EphemerisCheck = JSON.parse(readFileSync(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8'));
  expect(table).toMatchObject({ bodyId: id, centreId: body.centreId, sourceId: 'jpl-horizons', startJdTdb: EPHEMERIS_SPAN.startJdTdb });
  if (body.fitPlane === 'mean-orbit') expect(table.fitPole).toBeDefined();
  else expect(table.fitPole).toBeUndefined();
  expect(ellipseSegmentsRange(table).toJdTdb).toBeGreaterThanOrEqual(EPHEMERIS_SPAN.endJdTdb);
  expect(bytes.length).toBeLessThanOrEqual(1_500_000);
  expect(check).toMatchObject({ bodyId: id, met: true, targetKm: body.targetKm, chosen: { segmentDays: table.segmentDays } });
  expect(check.heldOut.length).toBeGreaterThan(0);
  expect(check.heldOut.length).toBeLessThanOrEqual(1000);
  expect(check.dense.length).toBe(check.denseSummary.sampleCount);
  for (const jd of DENSE_WINDOW_STARTS) expect(check.dense.some(row => row.jdTdb === jd)).toBe(true);
  for (const [samples, summary, worst] of [
    [check.heldOut, check.heldOutSummary, check.heldOutWorst], [check.dense, check.denseSummary, check.denseWorst],
  ] as const) {
    const measured = measureTable(table, samples);
    expect(measured.outside).toBe(0);
    expect(summary.maxDistanceErrorKm).toBeLessThanOrEqual(body.targetKm);
    expect(measured.maxDistanceErrorKm).toBeLessThanOrEqual(summary.maxDistanceErrorKm + 1e-6);
    expect(measureTable(table, [worst]).maxDistanceErrorKm).toBeCloseTo(summary.maxDistanceErrorKm, 6);
  }

  // Both sides use the same orthonormal frame, so their local distance equals the ecliptic distance.
  const edge = (segment: readonly number[], dt: number) => {
    const { conic, eccentricAnomalyRad } = ellipseSegmentAt(segment, dt);
    return positionAtEccentricAnomaly(conic, eccentricAnomalyRad);
  };
  let jumpKm = 0;
  for (let i = 1; i < table.segments.length; i++) {
    const before = edge(table.segments[i - 1]!, table.segmentDays / 2);
    const after = edge(table.segments[i]!, -table.segmentDays / 2);
    jumpKm = Math.max(jumpKm, distance(before, after));
  }
  expect(jumpKm).toBeLessThan(2 * body.targetKm);
});
