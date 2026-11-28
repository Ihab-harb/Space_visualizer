import { describe, expect, it } from 'vitest';
import { realDetails } from '../../test/realData';
import { magneticAxis } from '../../core/fields/dipole';
import { drawnShells, insideMagnetopause, MAGNETOPAUSE_FLARE } from '../../core/fields/magnetopause';
import { DEG } from '../../core/math/angles';
import { dot, length, normalize, scale, type Vec3 } from '../../core/math/vec3';
import { AURORA_LIFT, FIELD_LINE_STEPS, FIELD_LONGITUDES, TAIL_LENGTH, TAIL_SHELL, TAIL_STRETCH, TRACK_POINTS } from './fieldsLook';
import { buildAuroraBand, buildFieldLines, buildMagnetopause, buildParticleTracks, fieldShellLines, lineSegmentBuffers, tailStretch } from './fieldsGeometry';
import { FIELDS_SUN_GLSL } from './fieldsUniforms';

const SUN: Vec3 = normalize([1, 0.3, -0.2]);
const EARTH_FLATTENING = 6356.7519 / 6378.1366;
const SATURN_FLATTENING = 54364 / 60268;
const earthAxis = magneticAxis('earth', realDetails('earth').magnetosphere)!;
const uranusAxis = magneticAxis('uranus', realDetails('uranus').magnetosphere)!;

const points = (a: Float32Array): Vec3[] => {
  const out: Vec3[] = [];
  for (let i = 0; i < a.length; i += 3) out.push([a[i]!, a[i + 1]!, a[i + 2]!]);
  return out;
};
const segments = (a: Float32Array) => a.length / 6;
const ellipsoidNorm = (p: Vec3, flattening: number) => Math.hypot(p[0], p[1], p[2] / flattening);
const largest = (a: Float32Array) => Math.max(...points(a).map(length));

describe('buildFieldLines', () => {
  const earth = buildFieldLines(earthAxis, 10, SUN, 'high', EARTH_FLATTENING);

  it('gives whole segment pairs with no NaN', () => {
    expect(earth.length).toBeGreaterThan(0);
    expect(earth.length % 6).toBe(0);
    expect(earth.every(Number.isFinite)).toBe(true);
  });

  it('keeps no day-side point beyond the magnetopause (Earth, nose 10)', () => {
    for (const p of points(earth)) if (dot(p, SUN) > 0) expect(insideMagnetopause(p, SUN, 10)).toBe(true);
  });

  it('drops the day-side part of a shell that reaches past a close nose', () => {
    const close = buildFieldLines(earthAxis, 2.5, SUN, 'high', EARTH_FLATTENING);
    const open = buildFieldLines(earthAxis, null, SUN, 'high', EARTH_FLATTENING);
    expect(drawnShells(2.5)).toEqual(drawnShells(null));
    expect(segments(close)).toBeLessThan(segments(open));
    for (const p of points(close)) expect(insideMagnetopause(p, SUN, 2.5)).toBe(true);
  });

  it('Low draws half the segments of High', () => {
    expect(segments(buildFieldLines(earthAxis, 10, SUN, 'low', EARTH_FLATTENING))).toBe(segments(earth) / 2);
    expect(segments(buildFieldLines(earthAxis, 10, SUN, 'medium', EARTH_FLATTENING))).toBe(segments(earth));
    expect(segments(buildFieldLines(uranusAxis, null, SUN, 'low', 1))).toBe(segments(buildFieldLines(uranusAxis, null, SUN, 'high', 1)) / 2);
  });

  it('is in unit radii: no point beyond the largest drawn shell times the tail stretch', () => {
    const shells = drawnShells(10);
    const outer = shells[shells.length - 1]!;
    expect(largest(earth)).toBeLessThanOrEqual(outer * TAIL_STRETCH + 1e-6);
    // The night-side tail reaches past the outer shell, away from the Sun.
    expect(Math.min(...points(earth).map((p) => dot(p, SUN)))).toBeLessThan(-outer);
    expect(Math.max(...points(earth).map((p) => dot(p, SUN)))).toBeLessThanOrEqual(outer + 1e-6);
  });

  it('with no magnetopause draws every closed shell up to the third and no tail', () => {
    const none = buildFieldLines(uranusAxis, null, SUN, 'high', 1);
    expect(segments(none)).toBe(3 * FIELD_LONGITUDES * FIELD_LINE_STEPS);
    expect(largest(none)).toBeLessThanOrEqual(3 + 1e-6);
    expect(largest(none)).toBeGreaterThan(2.9);
  });

  it('puts the feet on the flattened surface', () => {
    const saturn = points(buildFieldLines([0, 0, 1], null, SUN, 'high', SATURN_FLATTENING));
    const lowest = Math.min(...saturn.map((p) => ellipsoidNorm(p, SATURN_FLATTENING)));
    expect(lowest).toBeCloseTo(1, 4);
  });

  it('draws nothing for a nose at or inside the body', () => {
    expect(buildFieldLines(earthAxis, 0.5, SUN, 'high', 1)).toHaveLength(0);
    expect(buildFieldLines(earthAxis, 1, SUN, 'high', 1)).toHaveLength(0);
    expect(fieldShellLines(earthAxis, 0.5, 'high', 1)).toEqual([]);
  });
});

describe('the Sun is applied per vertex, not by rebuilding', () => {
  // The scene uploads lineSegmentBuffers once per body and quality level (fieldShellLines takes no Sun); the line shader
  // then applies tailStretch and the magnetopause cut from uSunDirObj each frame. This CPU replay of that per-vertex step
  // must give the reference drawing for any Sun, so the buffers never need rebuilding as the body turns.
  const buffers = lineSegmentBuffers(fieldShellLines(earthAxis, 10, 'high', EARTH_FLATTENING));
  const replay = (sun: Vec3) => {
    const out: number[] = [];
    for (let k = 0; k < buffers.shells.length; k += 2) {
      const a = tailStretch(points(buffers.positions.subarray(k * 3, k * 3 + 3))[0]!, buffers.shells[k]!, sun, 10);
      const b = tailStretch(points(buffers.positions.subarray(k * 3 + 3, k * 3 + 6))[0]!, buffers.shells[k + 1]!, sun, 10);
      if (insideMagnetopause(a, sun, 10) && insideMagnetopause(b, sun, 10)) out.push(...a, ...b);
    }
    return new Float32Array(out);
  };

  it.each([[SUN], [normalize([-0.2, 1, 0.4])], [normalize([0.1, -0.3, -1])]] as Vec3[][])('matches buildFieldLines for the Sun at %j', (sun) => {
    const reference = buildFieldLines(earthAxis, 10, sun, 'high', EARTH_FLATTENING);
    const replayed = replay(sun);
    expect(replayed.length).toBe(reference.length);
    for (let i = 0; i < reference.length; i++) expect(replayed[i]).toBeCloseTo(reference[i]!, 4);
  });

  it('tags every vertex with its shell, and stretches only tail shells, only with a magnetopause', () => {
    expect(buffers.shells.length * 3).toBe(buffers.positions.length);
    expect(new Set(buffers.shells)).toEqual(new Set(drawnShells(10)));
    const night: Vec3 = scale(SUN, -4);
    expect(tailStretch(night, TAIL_SHELL, SUN, 10)).not.toEqual(night);
    expect(tailStretch(night, TAIL_SHELL - 2, SUN, 10)).toEqual(night);
    expect(tailStretch(night, TAIL_SHELL, SUN, null)).toEqual(night);
    expect(tailStretch(scale(SUN, 4), TAIL_SHELL, SUN, 10)).toEqual(scale(SUN, 4));
  });

  it('the shader twin uses the same constants', () => {
    expect(FIELDS_SUN_GLSL).toContain(`shell < ${TAIL_SHELL.toFixed(4)}`);
    expect(FIELDS_SUN_GLSL).toContain(`${(TAIL_STRETCH - 1).toFixed(4)}`);
    expect(FIELDS_SUN_GLSL).toContain(`${(1 / MAGNETOPAUSE_FLARE).toFixed(6)}`);
  });
});

describe('buildParticleTracks', () => {
  it('splits each line at its apex into two tracks that run down to the surface', () => {
    const lines = fieldShellLines(earthAxis, 10, 'high', EARTH_FLATTENING);
    const tracks = buildParticleTracks(lines);
    expect(tracks.rows).toBe(2 * lines.length);
    expect(tracks.data.length).toBe(tracks.rows * TRACK_POINTS * 4);
    expect(tracks.data.every(Number.isFinite)).toBe(true);
    for (let row = 0; row < tracks.rows; row++) {
      const at = (i: number): Vec3 => {
        const k = (row * TRACK_POINTS + i) * 4;
        return [tracks.data[k]!, tracks.data[k + 1]!, tracks.data[k + 2]!];
      };
      expect(length(at(0))).toBeGreaterThan(length(at(TRACK_POINTS - 1)));
      expect(ellipsoidNorm(at(TRACK_POINTS - 1), EARTH_FLATTENING)).toBeCloseTo(1, 3);
      expect(tracks.lengths[row]).toBeGreaterThan(0);
      // w carries the shell, for the shader's tail stretch.
      expect(drawnShells(10)).toContain(tracks.data[row * TRACK_POINTS * 4 + 3]);
    }
  });

  it('is empty for no lines', () => {
    expect(buildParticleTracks([])).toEqual({ data: new Float32Array(0), rows: 0, lengths: [] });
  });
});

describe('buildAuroraBand', () => {
  const magneticLatitude = (p: Vec3) => Math.asin(dot(normalize(p), earthAxis)) / DEG;

  it('lifts the band 1 % off the flattened surface', () => {
    expect(AURORA_LIFT).toBe(1.01);
    const band = buildAuroraBand(earthAxis, { fromDeg: 65, toDeg: 70, quoted: true }, 1, EARTH_FLATTENING, 64);
    const all = points(band.positions);
    for (const p of all) expect(ellipsoidNorm(p, EARTH_FLATTENING)).toBeCloseTo(AURORA_LIFT, 6);
    expect(band.index.length % 3).toBe(0);
    expect(Math.max(...band.index)).toBeLessThan(all.length);
  });

  it('rings the magnetic pole of its hemisphere, with the core across the band', () => {
    const north = buildAuroraBand(earthAxis, { fromDeg: 65, toDeg: 70, quoted: true }, 1, 1, 64);
    const south = buildAuroraBand(earthAxis, { fromDeg: 65, toDeg: 70, quoted: true }, -1, 1, 64);
    const core = (b: typeof north) => points(b.positions).filter((_, i) => Math.abs(b.across[i]!) <= 1);
    for (const p of core(north)) {
      expect(magneticLatitude(p)).toBeGreaterThan(65 - 1e-4);
      expect(magneticLatitude(p)).toBeLessThan(70 + 1e-4);
    }
    for (const p of core(south)) expect(magneticLatitude(p)).toBeLessThan(-65 + 1e-4);
    expect(north.across.every(Number.isFinite) && north.along.every(Number.isFinite)).toBe(true);
  });
});

describe('buildMagnetopause', () => {
  it('puts the nose at the cited distance toward +X and ends the tail at TAIL_LENGTH nose distances', () => {
    const mesh = buildMagnetopause(10, 16, 12);
    const all = points(mesh.positions);
    expect(all[0]![0]).toBeCloseTo(10, 9);
    expect(Math.max(...all.map(length))).toBeCloseTo(10 * TAIL_LENGTH, 6);
    expect(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite)).toBe(true);
    // The normal at the nose points to the Sun; every normal is a unit vector.
    expect(mesh.normals[0]).toBeCloseTo(1, 6);
    for (const n of points(mesh.normals)) expect(length(n)).toBeCloseTo(1, 6);
    expect(mesh.tail[0]).toBe(0);
    expect(mesh.tail[mesh.tail.length - 1]).toBe(1);
  });
});
