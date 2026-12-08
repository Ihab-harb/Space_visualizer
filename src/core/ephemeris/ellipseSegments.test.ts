import { describe, expect, it } from 'vitest';
import { makeEllipseTable } from '../../test/fixtures';
import { DEG, normalizeDeg180 } from '../math/angles';
import { distance, type Vec3 } from '../math/vec3';
import { orbitNormal, positionAtEccentricAnomaly } from './conic';
import { ellipseAt, ellipseSegmentsRange, evaluateEllipseSegments } from './ellipseSegments';
import { fitPlaneBasis, toFitPlane } from './fitPlane';

describe('ellipse segments', () => {
  it('places a circular orbit on +x at the middle and +y a quarter period later', () => {
    const file = makeEllipseTable();
    const mid = file.startJdTdb + file.segmentDays / 2;
    expect(evaluateEllipseSegments(file, mid)).toEqual([421700, 0, 0]);
    const [x, y, z] = evaluateEllipseSegments(file, mid + 90 / 203.4889538)!;
    expect(Math.hypot(x, y - 421700, z)).toBeLessThan(1e-6);
  });

  it('reaches periapsis at zero mean anomaly on an eccentric orbit', () => {
    const file = makeEllipseTable();
    file.segments[0][1] = 0.1;
    const position = evaluateEllipseSegments(file, file.startJdTdb + file.segmentDays / 2)!;
    expect(Math.hypot(...position)).toBeCloseTo(421700 * 0.9, 6);
  });

  it('propagates the node, periapsis and accelerated mean longitude from the middle', () => {
    const file = makeEllipseTable();
    file.segments[0] = [421700, 0.1, 10, 0, 1, 23, -0.5, 0, 203.4889538, 2e-6];
    const mid = file.startJdTdb + file.segmentDays / 2;
    const normal = orbitNormal(ellipseAt(file, mid + 5)!.conic);
    expect(normal[0]).toBeCloseTo(Math.sin(10 * DEG) * Math.sin(5 * DEG), 12);
    expect(normal[1]).toBeCloseTo(-Math.sin(10 * DEG) * Math.cos(5 * DEG), 12);
    expect(normal[2]).toBeCloseTo(Math.cos(10 * DEG), 12);
    const { conic, eccentricAnomalyRad: E } = ellipseAt(file, mid + 10)!;
    const varpi = (conic.argPeriRad + conic.nodeRad) / DEG;
    expect(varpi).toBeCloseTo(18, 12);
    const lambda = (E - conic.e * Math.sin(E)) / DEG + varpi;
    expect(normalizeDeg180(lambda - (203.4889538 * 10 + 1e-4))).toBeCloseTo(0, 9);
  });

  it('selects the right segment at a boundary with a fractional length and a full Julian date', () => {
    const file = { ...makeEllipseTable(3), startJdTdb: 2378499.5, segmentDays: 14.1536 };
    const boundary = file.startJdTdb + file.segmentDays;
    expect(ellipseAt(file, boundary - 1e-9)!.conic.aKm).toBe(421700);
    expect(ellipseAt(file, boundary)!.conic.aKm).toBe(421800);
  });

  it.each([
    { pole: [0, 0.6, 0.8], rotate: ([x, y, z]: Vec3): Vec3 => [x, 0.8 * y + 0.6 * z, -0.6 * y + 0.8 * z] },
    { pole: [0.6, 0, 0.8], rotate: ([x, y, z]: Vec3): Vec3 => [0.8 * x + 0.6 * z, y, -0.6 * x + 0.8 * z] },
    { pole: [1, 0, 0], rotate: ([x, y, z]: Vec3): Vec3 => [z, x, y] },
    { pole: [0, 0, -1], rotate: ([x, y, z]: Vec3): Vec3 => [x, -y, -z] },
    { pole: [0, 0, 1], rotate: (v: Vec3) => v },
  ] as const)('rotates positions and the entire ellipse into ecliptic J2000 for pole $pole', ({ pole, rotate }) => {
    const local = makeEllipseTable(2);
    local.segments[0] = [420000, 0, 0, 85, 0, 72, 0, 28, 200, 0];
    local.segments[1] = [425000, 0.23, 122, 50, 0.1, 31, -0.2, 293, 198, 0.001];
    const file = { ...local, fitPole: pole };
    const basis = fitPlaneBasis(pole);
    const v: Vec3 = [-1.2, 2, 3.1];
    expect(distance(toFitPlane(rotate(v), basis), v)).toBeLessThan(1e-14);
    const start = file.startJdTdb;
    const boundary = start + file.segmentDays;
    const end = boundary + file.segmentDays;
    for (const jd of [start, boundary - 1e-8, boundary, end]) {
      const expected = ellipseAt(local, jd)!;
      const actual = ellipseAt(file, jd)!;
      expect(actual.eccentricAnomalyRad).toBe(expected.eccentricAnomalyRad);
      const wantedPosition = rotate(evaluateEllipseSegments(local, jd)!);
      expect(distance(evaluateEllipseSegments(file, jd)!, wantedPosition)).toBeLessThan(1e-7);
      for (const anomaly of [0, 0.9, 2.5, 4.7]) {
        const position = positionAtEccentricAnomaly(actual.conic, anomaly);
        const wanted = rotate(positionAtEccentricAnomaly(expected.conic, anomaly));
        expect(distance(position, wanted)).toBeLessThan(1e-7);
      }
    }
    expect(ellipseAt(file, start - 1 / 86400)).toBeNull();
    expect(evaluateEllipseSegments(file, end + 1 / 86400)).toBeNull();
  });

  it('evaluates the final instant and rejects times outside the inclusive range', () => {
    const file = makeEllipseTable(3);
    const range = ellipseSegmentsRange(file);
    expect(range).toEqual({ fromJdTdb: 0, toJdTdb: 96 });
    const [x, y, z] = evaluateEllipseSegments(file, range.toJdTdb)!;
    const angle = 203.4889538 * (file.segmentDays / 2) * DEG;
    expect(Math.hypot(x - 421900 * Math.cos(angle), y - 421900 * Math.sin(angle), z)).toBeLessThan(1e-6);
    expect(evaluateEllipseSegments(file, range.fromJdTdb - 1 / 86400)).toBeNull();
    expect(evaluateEllipseSegments(file, range.toJdTdb + 1 / 86400)).toBeNull();
  });
});
