import { describe, expect, it } from 'vitest';
import { makeEllipseTable, makeMoonTable } from '../../test/fixtures';
import { EphemerisTableSchema } from '../catalog/schema';
import { chebyshevRange, evaluateChebyshev } from './chebyshev';
import { ellipseSegmentsRange, evaluateEllipseSegments } from './ellipseSegments';
import { evaluateTable, tableRange } from './tables';

describe('ephemeris table dispatch', () => {
  it('reads a legacy Moon table and evaluates its Chebyshev coefficients', () => {
    const file = makeMoonTable();
    const table = EphemerisTableSchema.parse(file);
    const date = file.startJdTdb + file.segmentDays / 2;
    expect(evaluateTable(table, date)).toEqual(evaluateChebyshev(file, date));
    expect(tableRange(table)).toEqual(chebyshevRange(file));
  });

  it('reads an ellipse table and evaluates its precessing elements', () => {
    const file = makeEllipseTable(3);
    const table = EphemerisTableSchema.parse(file);
    const date = file.startJdTdb + 2 * file.segmentDays;
    expect(evaluateTable(table, date)).toEqual(evaluateEllipseSegments(file, date));
    expect(tableRange(table)).toEqual(ellipseSegmentsRange(file));
  });
});
