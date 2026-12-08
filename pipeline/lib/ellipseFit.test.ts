import { describe, expect, it } from 'vitest';
import type { EllipseSegmentsFile } from '../../src/core/catalog/schema';
import { evaluateEllipseSegments } from '../../src/core/ephemeris/ellipseSegments';
import { DEG, normalizeDeg180 } from '../../src/core/math/angles';
import { distance, scale, sub, type Vec3 } from '../../src/core/math/vec3';
import { SECONDS_PER_DAY } from '../../src/core/units';
import { fitEllipseSegment, fitEllipseTable, fitPoleFromSamples, inFitPlane, osculatingStart, propagateStart, seedEllipse } from './ellipseFit';

const io = [421700, 0.0041, 2.2, 337, -0.0136, 100, 0.7394, 10, 203.4889538, 0];

function synthetic(params: number[], days: number, count: number) {
  const file: EllipseSegmentsFile = {
    schemaVersion: 1, kind: 'ellipse-segments', bodyId: 'synthetic', centreId: 'parent',
    frame: 'ecliptic-j2000', unit: 'km', sourceId: 'test', startJdTdb: -days / 2,
    segmentDays: days, segments: [params],
  };
  const position = (jd: number) => evaluateEllipseSegments(file, jd)!;
  const periodDays = 360 / params[8];
  const gm = params[0] ** 3 * (params[8] * DEG / SECONDS_PER_DAY) ** 2;
  const fit = Array.from({ length: count }, (_, i) => {
    const jdTdb = days * (i / (count - 1) - 0.5);
    return { jdTdb, positionKm: position(jdTdb) };
  });
  const state = (jdTdb: number) => {
    const step = periodDays * 1e-5;
    const positionKm = position(jdTdb);
    // Second-order forward difference, including at the first sample.
    const v1 = sub(position(jdTdb + step), positionKm);
    const v2 = sub(position(jdTdb + 2 * step), positionKm);
    const velocityKmS = scale(sub(scale(v1, 4), v2), 1 / (2 * step * SECONDS_PER_DAY));
    return { jdTdb, positionKm, velocityKmS };
  };
  const samples = fit.map(s => ({ t: s.jdTdb, positionKm: s.positionKm }));
  return { samples, fit, file, gm, periodDays, firstState: state(-days / 2), middleState: state(0) };
}

describe('precessing ellipse fit', () => {
  it('estimates a tilted mean pole from training chords over complete precession cycles', () => {
    // A circular, inclined orbit makes three revolutions per nodal cycle.
    const inclination = 0.12;
    const pole: Vec3 = [0, -0.6, 0.8];
    const fit = Array.from({ length: 97 }, (_, i) => {
      const node = 2 * Math.PI * i / 48;
      const phase = 3 * node;
      const x = Math.cos(phase), y = Math.sin(phase) * Math.cos(inclination);
      const z = Math.sin(phase) * Math.sin(inclination);
      const planeY = x * Math.sin(node) + y * Math.cos(node);
      const positionKm: Vec3 = [x * Math.cos(node) - y * Math.sin(node), 0.8 * planeY - 0.6 * z, 0.6 * planeY + 0.8 * z];
      return { jdTdb: i, positionKm };
    });
    expect(distance(fitPoleFromSamples(fit), pole)).toBeLessThan(1e-12);
    expect(() => fitPoleFromSamples(fit.slice(0, 1))).toThrow('degenerate positions');
  });

  it('fits Mimas-like nodal precession about a tilted pole and recovers ecliptic positions between samples', () => {
    const p = [185539, 0.0196, 1.57, 110, -1, 18, 2, 50, 381.9945, 0];
    const days = 32 * 360 / p[8];
    const data = synthetic(p, days, 97);
    const pole: Vec3 = [0, -0.6, 0.8];
    const rotate = ([x, y, z]: Vec3): Vec3 => [x, 0.8 * y - 0.6 * z, 0.6 * y + 0.8 * z];
    const fit = data.fit.map(s => ({ ...s, positionKm: rotate(s.positionKm) }));
    const state = { ...fit[0], velocityKmS: rotate(data.firstState.velocityKmS) };
    const local = inFitPlane(fit, state, pole);
    const result = fitEllipseTable(local.fit, {
      startJdTdb: -days / 2, segmentDays: days, segmentCount: 1, firstState: local.firstState,
      gmKm3S2: data.gm, periodDays: data.periodDays, failMaxKm: 1e-3,
    });
    expect(result.failedSegment).toBeNull();
    const file = { ...data.file, fitPole: pole, segments: result.segments };
    for (let i = 1; i < fit.length; i++) {
      const jd = (fit[i - 1].jdTdb + fit[i].jdTdb) / 2;
      const expected = rotate(evaluateEllipseSegments(data.file, jd)!);
      expect(distance(evaluateEllipseSegments(file, jd)!, expected)).toBeLessThan(1e-3);
    }
  });

  it('recovers the ten Io-like elements from the instantaneous middle state', () => {
    const { samples, middleState, gm } = synthetic(io, 30, 64);
    const solution = fitEllipseSegment(samples, osculatingStart(middleState, gm));
    expect(solution.converged).toBe(true);
    expect(solution.rmsKm).toBeLessThan(1e-4);
    solution.params.forEach((value, i) => {
      if ([3, 5, 7].includes(i)) expect(Math.abs(normalizeDeg180(value - io[i]))).toBeLessThan(1e-7);
      else expect(Math.abs(value - io[i])).toBeLessThan(io[i] ? Math.abs(io[i]) * 1e-6 : 1e-10);
    });
  });

  it.each([
    ['Deimos', [23458, 0, 0, 0, 0, 0, 0, -95, 285.16, 0]],
    ['Triton', [354759, 0.0002, 157.3, 42, -0.01, 70, 0.02, 38, 61.2573, 0]],
    ['Mimas', [185539, 0.0196, 1.57, 110, -1, 18, 2, 50, 381.9945, 0]],
    ['Titan', [1221870, 0.0288, 27, 112, -0.003, 146, 0.01, 38, 22.577, 0]],
  ] as const)('converges on a 64-period %s-like segment from a staged seed', (_name, params) => {
    const data = synthetic([...params], 64 * 360 / params[8], 193);
    const seed = seedEllipse(data.fit, data.firstState, data.gm, data.periodDays, 0);
    const result = fitEllipseSegment(data.samples, seed);
    expect(result.converged).toBe(true);
    expect(result.rmsKm).toBeLessThan(1e-3);
    expect(result.params.every(Number.isFinite)).toBe(true);
  });

  it('resolves a small Phobos-like longitude acceleration', () => {
    const p = [9376, 0.015, 12, 30, -0.1, 75, 0.25, 81, 1128.8445, 1e-9];
    const { samples, middleState, gm } = synthetic(p, 10, 80);
    const result = fitEllipseSegment(samples, osculatingStart(middleState, gm));
    expect(result.converged).toBe(true);
    expect(Math.abs(result.params[9] - p[9])).toBeLessThan(1e-11);
  });

  it('rounds three independently fitted segments and meets the adjacent ellipse at each boundary', () => {
    const data = synthetic(io, 30, 97);
    const options = {
      startJdTdb: -15, segmentDays: 10, segmentCount: 3, firstState: data.firstState,
      gmKm3S2: data.gm, periodDays: data.periodDays, failMaxKm: 0.01,
    };
    const table = fitEllipseTable(data.fit, options);
    expect(table.failedSegment).toBeNull();
    expect(table.segments).toHaveLength(3);
    const parts = table.segments.map((params, i) => ({
      ...data.file, segmentDays: 10, startJdTdb: -15 + 10 * i, segments: [params],
    }));
    for (const part of parts) {
      for (let j = 0; j <= 40; j++) {
        const jd = part.startJdTdb + j / 4;
        expect(distance(evaluateEllipseSegments(part, jd)!, evaluateEllipseSegments(data.file, jd)!)).toBeLessThan(0.01);
      }
    }
    for (let i = 1; i < parts.length; i++) {
      const jd = parts[i].startJdTdb;
      expect(distance(evaluateEllipseSegments(parts[i], jd)!, evaluateEllipseSegments(parts[i-1], jd)!)).toBeLessThan(1e-3);
    }
    const noise = data.fit.map(({ jdTdb }, i) => ({
      jdTdb, positionKm: [Math.sin(i * 34), Math.sin(i * 4.7), Math.cos(i * 12.7)] as Vec3,
    }));
    expect(fitEllipseTable(noise, options).failedSegment).toBe(0);
  });

  it('propagates accelerated longitude and its rate to a new middle', () => {
    const p = [100, 0.2, 3, 10, 0.1, 15, 2, 22, 120, 1.4];
    const q = propagateStart(p, 3);
    expect(q[3]).toBeCloseTo(10.3);
    expect(q[5]).toBeCloseTo(21);
    expect(normalizeDeg180(q[7] - (22 + 360 + 6.3))).toBeCloseTo(0);
    expect(q[8]).toBeCloseTo(124.2);
  });

  it('needs at least six samples', () => {
    const { samples } = synthetic(io, 2, 5);
    expect(() => fitEllipseSegment(samples, io)).toThrow('need at least 6 samples');
  });

  it('recovers from an unbound initial estimate using the local positions and orbital period', () => {
    const p = [9376, 0.015, 12, 30, -0.1, 75, 0.25, 81, 1128.8445, 0];
    const days = 8 * 360 / p[8];
    const data = synthetic(p, days, 16);
    const result = fitEllipseTable(data.fit, {
      startJdTdb: -days / 2, segmentDays: days, segmentCount: 1,
      firstState: { ...data.firstState, velocityKmS: scale(data.firstState.velocityKmS, 3) },
      gmKm3S2: data.gm, periodDays: data.periodDays, failMaxKm: 1e-3,
    });
    expect(result.failedSegment).toBeNull();
    expect(result.maxFitKm).toBeLessThan(1e-3);
  });
});
