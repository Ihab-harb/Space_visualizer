import { readFileSync, readdirSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EphemerisTableSchema } from '../../src/core/catalog/schema';
import { positionAtEccentricAnomaly } from '../../src/core/ephemeris/conic';
import { ellipseSegmentAt } from '../../src/core/ephemeris/ellipseSegments';
import { isEllipseSegments, tableRange } from '../../src/core/ephemeris/tables';
import { distance } from '../../src/core/math/vec3';
import { measureTable, type EphemerisCheck } from '../lib/tableCheck';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN } from '../sources/ephemerisBodies';

const tableDir = 'public/data/solar-system/ephemeris';
const checkDir = 'pipeline/reference/ephemeris-checks';
const idsIn = (directory: string) => readdirSync(directory)
  .filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
const published = idsIn(tableDir).filter(id => id !== 'moon');

it('pairs every published M3 table with its check file and fits the shared budget', () => {
  expect(published).toEqual(idsIn(checkDir));
  // These four bodies are awaiting a size or accuracy ruling after the full sweep.
  const pending = new Set(['phobos', 'deimos', 'europa', 'ganymede']);
  const required = EPHEMERIS_BODIES.map(body => body.id).filter(id => !pending.has(id));
  expect(published).toEqual(expect.arrayContaining(required));
  expect(published.every(id => EPHEMERIS_BODIES.some(body => body.id === id))).toBe(true);
  expect(published.reduce((sum, id) => sum + statSync(`${tableDir}/${id}.json`).size, 0)).toBeLessThanOrEqual(8_000_000);
});

it.each(published)('checks the committed %s table against its independent positions and budget', id => {
  const body = EPHEMERIS_BODIES.find(entry => entry.id === id)!;
  const bytes = readFileSync(`${tableDir}/${id}.json`);
  const table = EphemerisTableSchema.parse(JSON.parse(bytes.toString('utf8')));
  const check: EphemerisCheck = JSON.parse(readFileSync(`${checkDir}/${id}.json`, 'utf8'));
  expect(table).toMatchObject({ bodyId: id, centreId: body.centreId, sourceId: 'jpl-horizons', startJdTdb: EPHEMERIS_SPAN.startJdTdb });
  const kind = isEllipseSegments(table) ? 'ellipse-segments' : 'chebyshev';
  const settings = check.rung === 'trials' ? body.trials : body.ladder;
  const degree = isEllipseSegments(table) ? undefined : table.degree;
  expect(settings.some(trial => trial.segmentDays === table.segmentDays && trial.degree === degree)).toBe(true);
  expect(check.kind).toBe(kind);
  expect(check.chosen.degree).toBe(degree);
  expect(tableRange(table).toJdTdb).toBeGreaterThanOrEqual(EPHEMERIS_SPAN.endJdTdb);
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
    expect(measured.maxAngularErrorArcsec).toBeLessThanOrEqual(summary.maxAngularErrorArcsec + 1e-6);
    const repeatedWorst = measureTable(table, [worst]);
    expect(repeatedWorst.outside).toBe(0);
    expect(repeatedWorst.maxDistanceErrorKm).toBeCloseTo(summary.maxDistanceErrorKm, 6);
  }

  if (!isEllipseSegments(table)) return;
  if (body.fitPlane === 'mean-orbit') expect(table.fitPole).toBeDefined();
  else expect(table.fitPole).toBeUndefined();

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
