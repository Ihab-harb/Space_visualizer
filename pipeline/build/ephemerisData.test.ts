import { SMALL_BODIES } from '../sources/smallBodies';
import { readSmallBodyReports } from './smallBodies';
import { tableHash } from '../lib/smallBodyFit';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EphemerisTableSchema } from '../../src/core/catalog/schema';
import { positionAtEccentricAnomaly } from '../../src/core/ephemeris/conic';
import { harmonicSegmentPosition } from '../../src/core/ephemeris/orbitalHarmonics';
import { ellipseSegmentAt } from '../../src/core/ephemeris/ellipseSegments';
import { isEllipseSegments, tableRange } from '../../src/core/ephemeris/tables';
import { distance } from '../../src/core/math/vec3';
import { measureTable, type EphemerisCheck } from '../lib/tableCheck';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN, ephemerisByteLimit } from '../sources/ephemerisBodies';

const tableDir = 'public/data/solar-system/ephemeris';
const checkDir = 'pipeline/reference/ephemeris-checks';
const idsIn = (directory: string) => readdirSync(directory)
  .filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
const curatedIds = new Set<string>(SMALL_BODIES.map(b => b.id));
const published = idsIn(tableDir).filter(id => id !== 'moon' && !curatedIds.has(id));

it('pairs every M4 table with its report and reproduces the worst withheld date', () => {
  const reports = readSmallBodyReports();
  expect(idsIn('pipeline/reference/small-bodies')).toEqual([...curatedIds].sort());
  for (const [id, report] of reports) {
    const table = EphemerisTableSchema.parse(JSON.parse(readFileSync(`${tableDir}/${id}.json`, 'utf8')));
    if (!('degree' in table)) throw Error(id);
    expect(tableHash(table)).toBe(report.sha256);
    expect(table.basis).toEqual(report.body.basis);
    const measured = measureTable(table, [report.heldOut.worst]);
    expect(measured.outside).toBe(0);
    expect(measured.maxDistanceErrorKm).toBeCloseTo(report.heldOut.maxDistanceErrorKm, 5);
    expect(report.maxJoinKm).toBeLessThanOrEqual(10);
    expect(report.heldOut.maxDistanceErrorKm).toBeLessThanOrEqual(10);
  }
});

it('pairs every published M3 table with its check file and fits the shared budget', () => {
  expect(published).toEqual(idsIn(checkDir));
  expect(published).toEqual(EPHEMERIS_BODIES.map(body => body.id).sort());
  expect(published.reduce((sum, id) => sum + statSync(`${tableDir}/${id}.json`).size, 0)).toBeLessThanOrEqual(8_000_000);
});

it.each(published)('checks the committed %s table against its independent positions and budget', id => {
  const body = EPHEMERIS_BODIES.find(entry => entry.id === id)!;
  const bytes = readFileSync(`${tableDir}/${id}.json`);
  const table = EphemerisTableSchema.parse(JSON.parse(bytes.toString('utf8')));
  const check: EphemerisCheck = JSON.parse(readFileSync(`${checkDir}/${id}.json`, 'utf8'));
  expect(table).toMatchObject({ bodyId: id, centreId: body.centreId, sourceId: 'jpl-horizons', startJdTdb: EPHEMERIS_SPAN.startJdTdb });
  const kind = table.kind ?? 'chebyshev';
  const settings = check.rung === 'trials' || check.rung === 'orbital-harmonics' ? body.trials : body.ladder;
  const degree = 'degree' in table ? table.degree : undefined;
  expect(settings.some(trial => trial.segmentDays === table.segmentDays && trial.degree === degree)).toBe(true);
  expect(check.kind).toBe(kind);
  expect(check.chosen.degree).toBe(degree);
  expect(tableRange(table).toJdTdb).toBeGreaterThanOrEqual(EPHEMERIS_SPAN.endJdTdb);
  expect(bytes.length).toBeLessThanOrEqual(ephemerisByteLimit(id));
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

  if (body.kind === 'orbital-harmonics') {
    expect(table.kind).toBe('orbital-harmonics');
    expect(check.rung).toBe('orbital-harmonics');
  }
  if (table.kind === 'orbital-harmonics') {
    let jumpKm = 0;
    for (let i = 1; i < table.segments.length; i++) {
      const edge = table.startJdTdb + i * table.segmentDays;
      jumpKm = Math.max(jumpKm, distance(harmonicSegmentPosition(table, i - 1, edge), harmonicSegmentPosition(table, i, edge)));
    }
    expect(jumpKm).toBeCloseTo(check.maxBoundaryJumpKm!, 6);
    expect(jumpKm).toBeLessThan(2 * body.targetKm);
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
