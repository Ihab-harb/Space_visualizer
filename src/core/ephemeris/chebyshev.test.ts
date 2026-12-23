import { tableReferenceError } from './tables';
import { AU_KM } from '../units';
import { describe, expect, it } from 'vitest';
import { ChebyshevFileSchema, type ChebyshevFile } from '../catalog/schema';
import { chebyshevRange, evaluateChebyshev } from './chebyshev';

function file(over: Partial<ChebyshevFile>): ChebyshevFile {
  return {
    schemaVersion: 1,
    bodyId: 'moon',
    centreId: 'earth',
    frame: 'ecliptic-j2000',
    unit: 'km',
    sourceId: 'jpl-horizons',
    startJdTdb: 2460000,
    segmentDays: 4,
    degree: 2,
    segments: [[1, 2, 3, 4, 5, 6, 7, 8, 9]],
    ...over,
  };
}

describe('evaluateChebyshev', () => {
  it('evaluates a known polynomial', () => {
    const f = file({ segments: [[1, 2, 3, 0, 1, 0, 5, 0, 2]] });
    // tau = 0.5 -> jd = start + 0.75 * L
    const p = evaluateChebyshev(f, 2460000 + 3)!;
    expect(p[0]).toBeCloseTo(0.5, 12);
    expect(p[1]).toBeCloseTo(0.5, 12);
    expect(p[2]).toBeCloseTo(5 + 2 * -0.5, 12);
  });

  it('picks the right segment and maps tau', () => {
    const f = file({ degree: 1, segments: [[10, 0, 10, 0, 10, 0], [20, 0, 20, 0, 20, 0]] });
    expect(evaluateChebyshev(f, 2460000 + 4 - 1e-9)![0]).toBeCloseTo(10, 6);
    expect(evaluateChebyshev(f, 2460000 + 4)![0]).toBeCloseTo(20, 6);
    expect(chebyshevRange(f)).toEqual({ fromJdTdb: 2460000, toJdTdb: 2460008 });
  });

  it('includes the last instant and rejects outside', () => {
    const f = file({});
    const to = chebyshevRange(f).toJdTdb;
    const p = evaluateChebyshev(f, to)!;
    expect(p.every(Number.isFinite)).toBe(true);
    expect(evaluateChebyshev(f, to + 1 / 86400)).toBeNull();
    expect(evaluateChebyshev(f, 2460000 - 1 / 86400)).toBeNull();
  });
});

describe('ChebyshevFileSchema', () => {
  it('accepts a valid file', () => {
    expect(ChebyshevFileSchema.safeParse(file({})).success).toBe(true);
  });
  it('rejects a segment of the wrong length', () => {
    expect(ChebyshevFileSchema.safeParse(file({ segments: [[1, 2, 3]] })).success).toBe(false);
  });
  it('rejects a non-finite coefficient', () => {
    const bad = file({ segments: [[1, 2, 3, 4, 5, 6, 7, 8, Number.NaN]] });
    expect(ChebyshevFileSchema.safeParse(bad).success).toBe(false);
  });
});

describe('SBDB ellipse with vector corrections', () => {
  const basis = {
    sourceId: 'jpl-sbdb-1p', solutionId: '75', epochJdTdb: 2460000,
    aAu: 1, e: 0, iDeg: 180, nodeDeg: 0, argPeriDeg: 0, meanAnomalyDeg: 0, meanMotionDegDay: 90,
  };
  const corrected = () => file({ bodyId: 'halley', centreId: 'sun', basis, segments: [[1,0,0, 2,0,0, 3,0,0]] });

  it('adds the fitted correction after rotating the orbital plane, including retrograde motion', () => {
    const f = ChebyshevFileSchema.parse(corrected());
    const start = evaluateChebyshev(f, f.startJdTdb)!;
    expect(start[0]).toBeCloseTo(AU_KM + 1, 5);
    const next = evaluateChebyshev(f, f.startJdTdb + 1)!;
    expect(next[0]).toBeCloseTo(1, 5);
    expect(next[1]).toBeCloseTo(2 - AU_KM, 5);
    expect(next[2]).toBeCloseTo(3, 5);
    expect(evaluateChebyshev(f, f.startJdTdb + 4)![0]).toBeCloseTo(start[0], 5);
    expect(evaluateChebyshev(f, f.startJdTdb - 1)).toBeNull();
    expect(evaluateChebyshev(f, f.startJdTdb + 5)).toBeNull();
  });

  it('requires the correction basis and catalogue to name the same orbit solution', () => {
    const table = corrected();
    const body = { id: table.bodyId, parentId: 'sun' };
    const orbit = {
      type: 'table', represents: 'body',
      table: { file: 'halley.json', sourceId: table.sourceId, validFromJdTdb: 2460000, validToJdTdb: 2460004,
        horizonsCheck: { sampleCount: 2, maxAngularErrorArcsec: 0, maxDistanceErrorKm: 0, sourceId: table.sourceId } },
      smallBody: { group: 'comet', designation: '1P', fullName: '1P/Halley', orbitClass: 'HTC', epochJdTdb: basis.epochJdTdb },
      solution: { sourceId: basis.sourceId, solutionId: '75', conditionCode: 0, firstObservation: '1980-01-01', lastObservation: '1985-01-01', arcDays: 1827 },
      osculatingGm: { value: 1, sourceId: 'gm' },
    } as const;
    expect(tableReferenceError(body, orbit, table)).toBeNull();
    expect(tableReferenceError(body, orbit, { ...table, basis: undefined })).toMatch(/SBDB/);
    expect(tableReferenceError(body, orbit, { ...table, basis: { ...basis, solutionId: '76' } })).toMatch(/SBDB/);
    expect(tableReferenceError(body, { ...orbit, smallBody: undefined }, table)).toMatch(/SBDB/);
  });

  it('requires heliocentric corrections and a positive mean motion', () => {
    expect(ChebyshevFileSchema.safeParse({ ...corrected(), centreId: 'earth' }).success).toBe(false);
    expect(ChebyshevFileSchema.safeParse({ ...corrected(), basis: { ...basis, meanMotionDegDay: 0 } }).success).toBe(false);
  });
});
