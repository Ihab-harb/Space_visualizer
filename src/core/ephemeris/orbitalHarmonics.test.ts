import { describe, expect, it } from 'vitest';
import { makeEllipseMoon, makeEllipseTable } from '../../test/fixtures';
import { EphemerisTableSchema, type OrbitalHarmonicsFile } from '../catalog/schema';
import { satelliteGeocentricKm, satelliteOrbitPathKm } from './system';
import { evaluateTable, tableReferenceError } from './tables';

describe('orbital-harmonic satellite tables', () => {
  const moon = makeEllipseMoon();
  const start = moon.orbit.table.validFromJdTdb;
  const orbit = { ...moon.orbit, table: { ...moon.orbit.table, kind: 'orbital-harmonics' as const } };
  const terms = new Array<number>(51).fill(0);
  terms[0] = 10;  // constant x
  terms[7] = 2;   // second Legendre polynomial in y
  terms[47] = 3;  // extra cosine in z
  const table: OrbitalHarmonicsFile = {
    ...makeEllipseTable(), kind: 'orbital-harmonics', startJdTdb: start, periodDays: 1,
    extraFrequencies: [0.5], segmentDays: 4.1, segments: [terms, terms.map(v => 2 * v)],
  };
  const tables = new Map([[moon.id, table]]);

  it('evaluates the envelope and sideband at the middle, right boundary and last instant', () => {
    expect(evaluateTable(table, start + 2.05)).toEqual([10, -1, 3]);
    expect(evaluateTable(table, start + 4.1)?.[0]).toBe(20);
    expect(evaluateTable(table, start + 8.2)?.[0]).toBe(20);
    for (const jd of [start - 0.01, start + 8.21, NaN]) expect(evaluateTable(table, jd)).toBeNull();
  });

  it('requires coefficient triples for every basis term and rejects a mislabeled reference', () => {
    expect(EphemerisTableSchema.safeParse(table).success).toBe(true);
    expect(EphemerisTableSchema.safeParse({ ...table, segments: [terms.slice(3)], degree: 15 }).success).toBe(false);
    expect(tableReferenceError(moon, orbit, table)).toBeNull();
    expect(tableReferenceError(moon, moon.orbit, table)).toContain('kind');
  });

  it('reports the model and samples one orbital period near the end of the file', () => {
    const end = start + 8.2;
    expect(satelliteGeocentricKm(orbit, tables, moon.id, end).tableId).toBe('orbital-harmonics');
    expect(satelliteOrbitPathKm(orbit, tables, moon.id, end, 3)).toEqual(
      [end - 1, end - 0.5, end].map(jd => evaluateTable(table, jd)),
    );
    expect(satelliteGeocentricKm(orbit, tables, moon.id, end + 1).tableId).toBe('none');
  });
});
