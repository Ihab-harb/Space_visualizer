import { expect, it } from 'vitest';
import { HorizonsCheckSchema } from '../../src/core/catalog/schema';
import { makeMoonTable } from '../../src/test/fixtures';
import { chooseSetting, fitSamplesPerSegment, gridSamples, horizonsCheckFrom, measureTable } from './tableCheck';

const sample = (jdTdb: number) => ({ jdTdb, positionKm: [1, 0, 0] as const });

it('sorts a complete Horizons grid and identifies missing and off-grid epochs', () => {
  expect(gridSamples([sample(12), sample(10), sample(11)], 10, 1, 3, 'Titan').map(row => row.jdTdb)).toEqual([10, 11, 12]);
  expect(() => gridSamples([sample(10), sample(12)], 10, 1, 3, 'Titan')).toThrow('missing Horizons sample for Titan at JD 11');
  expect(() => gridSamples([sample(10), sample(10)], 10, 1, 2, 'Titan')).toThrow(/duplicate/);
  expect(() => gridSamples([sample(10.3)], 10, 1, 1, 'Titan')).toThrow(/off.grid/);
});

it('counts shared endpoints in both fits, including the last instant', () => {
  expect(fitSamplesPerSegment([10, 11, 12].map(sample), 10, 2, 2)).toEqual([3, 1]);
  expect(fitSamplesPerSegment([10, 11, 12, 13, 14, 15].map(sample), 10, 2, 2)).toEqual([3, 3]);
});

it('counts outside dates and measures errors against the serialized table', () => {
  const table = { ...makeMoonTable(), startJdTdb: 10, degree: 1, segmentDays: 1, segments: [[0, 0, 1, 0, 0, 0]] };
  const report = measureTable(table, [sample(9), sample(10), sample(11), sample(12)]);
  expect(report.sampleCount).toBe(2);
  expect(report.outside).toBe(2);
  expect(report.maxDistanceErrorKm).toBeCloseTo(Math.SQRT2, 12);
  expect(report.maxAngularErrorArcsec).toBeCloseTo(90 * 3600, 5);
  expect(report.worst?.jdTdb).toBe(10);
});

it('chooses the smallest passing file, or the most accurate miss for the ladder', () => {
  const trials = [{ maxKm: Infinity, bytes: 0 }, { maxKm: 4, bytes: 200 }, { maxKm: 5, bytes: 150 }, { maxKm: 3, bytes: 500 }];
  expect(chooseSetting(trials, 5)).toEqual({ index: 2, met: true });
  expect(chooseSetting([{ maxKm: Infinity, bytes: 10 }], 5)).toEqual({ index: 0, met: false });
  expect(chooseSetting(trials, 1)).toEqual({ index: 3, met: false });
});

it('combines both samples while preserving each independent maximum', () => {
  const result = horizonsCheckFrom({
    heldOutSummary: { sampleCount: 30570, maxDistanceErrorKm: 0.9, maxAngularErrorArcsec: 0.5, outside: 0 },
    denseSummary: { sampleCount: 600, maxDistanceErrorKm: 1.2, maxAngularErrorArcsec: 0.4, outside: 0 },
  }, 'jpl-horizons');
  expect(HorizonsCheckSchema.parse(result)).toEqual({ sampleCount: 31170, maxDistanceErrorKm: 1.2, maxAngularErrorArcsec: 0.5, sourceId: 'jpl-horizons' });
});
