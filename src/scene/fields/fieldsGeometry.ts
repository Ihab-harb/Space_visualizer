import { auroralOval, fieldLine } from '../../core/fields/dipole';
import { drawnShells, insideMagnetopause, magnetopauseAngleAt, magnetopauseRadius } from '../../core/fields/magnetopause';
import { add, distance, dot, length, scale, type Vec3 } from '../../core/math/vec3';
import { PRESETS, type QualityLevel } from '../../render/quality';
import { AURORA_LIFT, AURORA_SOFT_DEG, FIELD_LINE_STEPS, TAIL_LENGTH, TAIL_SHELL, TAIL_STRETCH, TRACK_POINTS, type AuroraBand } from './fieldsLook';

/**
 * Geometry of the Fields view in body radii, in the body-fixed frame (the mesh is scaled by the render radius and turned
 * with the body). Shapes are illustrative; the axis, the nose distance and a quoted auroral latitude are the cited facts.
 */

const smoothstep = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * Night-side stretch of a tail shell: the anti-sunward part of a point moves further from the Sun, by up to
 * TAIL_STRETCH at the line's far end. The feet stay on the surface; |result| ≤ TAIL_STRETCH × |p|.
 */
function stretchTail(p: Vec3, sunDir: Vec3, shellL: number): Vec3 {
  const s = dot(p, sunDir);
  if (s >= 0) return p;
  const w = smoothstep((length(p) - 1) / (shellL - 1));
  return add(p, scale(sunDir, s * (TAIL_STRETCH - 1) * w));
}

/**
 * The drawn field lines as continuous runs of points. Each drawn shell (`drawnShells`) is sampled at the level's magnetic
 * longitudes; with a magnetopause, shells from TAIL_SHELL on are stretched into the night-side tail, and points beyond the
 * magnetopause are dropped (a line it cuts becomes two runs). `sunDir` is the unit Sun direction in the body frame.
 */
export function fieldRuns(axis: Vec3, noseRadii: number | null, sunDir: Vec3, quality: QualityLevel, flattening: number): Vec3[][] {
  const longitudes = PRESETS[quality].fieldLongitudes;
  const runs: Vec3[][] = [];
  for (const shell of drawnShells(noseRadii)) {
    for (let i = 0; i < longitudes; i++) {
      let points = fieldLine(axis, shell, (2 * Math.PI * i) / longitudes, FIELD_LINE_STEPS, flattening);
      if (noseRadii !== null && shell >= TAIL_SHELL) points = points.map((p) => stretchTail(p, sunDir, shell));
      let run: Vec3[] = [];
      for (const p of points) {
        if (noseRadii === null || insideMagnetopause(p, sunDir, noseRadii)) {
          run.push(p);
          continue;
        }
        if (run.length >= 2) runs.push(run);
        run = [];
      }
      if (run.length >= 2) runs.push(run);
    }
  }
  return runs;
}

/** Runs as line-segment pairs (x, y, z of each end), for one LineSegments. */
export function runSegments(runs: readonly Vec3[][]): Float32Array {
  const count = runs.reduce((n, run) => n + run.length - 1, 0);
  const out = new Float32Array(count * 6);
  let k = 0;
  for (const run of runs) {
    for (let i = 1; i < run.length; i++) {
      out.set(run[i - 1]!, k);
      out.set(run[i]!, k + 3);
      k += 6;
    }
  }
  return out;
}

/** Field lines as segment pairs in body radii (see `fieldRuns`). */
export function buildFieldLines(axis: Vec3, noseRadii: number | null, sunDirObj: Vec3, quality: QualityLevel, flattening: number): Float32Array {
  return runSegments(fieldRuns(axis, noseRadii, sunDirObj, quality, flattening));
}

export interface ParticleTracks {
  /** RGBA rows of TRACK_POINTS points each (xyz, w = 1), for a float data texture. */
  data: Float32Array;
  rows: number;
  /** Arc length of each track, body radii. */
  lengths: number[];
}

function resample(points: readonly Vec3[], count: number): { points: Vec3[]; length: number } {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) cumulative.push(cumulative[i - 1]! + distance(points[i - 1]!, points[i]!));
  const total = cumulative[cumulative.length - 1]!;
  const out: Vec3[] = [];
  let j = 1;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    while (j < points.length - 1 && cumulative[j]! < target) j++;
    const span = cumulative[j]! - cumulative[j - 1]!;
    const f = span > 0 ? Math.min(1, Math.max(0, (target - cumulative[j - 1]!) / span)) : 0;
    const a = points[j - 1]!;
    const b = points[j]!;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
  }
  return { points: out, length: total };
}

/**
 * Particle tracks: each run is split at its farthest point (its apex) into two halves that run down toward the poles,
 * each resampled by arc length to TRACK_POINTS points.
 */
export function buildParticleTracks(runs: readonly Vec3[][]): ParticleTracks {
  const tracks: Array<{ points: Vec3[]; length: number }> = [];
  for (const run of runs) {
    let apex = 0;
    run.forEach((p, i) => {
      if (length(p) > length(run[apex]!)) apex = i;
    });
    for (const half of [run.slice(0, apex + 1).reverse(), run.slice(apex)]) {
      if (half.length < 2) continue;
      const track = resample(half, TRACK_POINTS);
      if (track.length > 0) tracks.push(track);
    }
  }
  const data = new Float32Array(tracks.length * TRACK_POINTS * 4);
  tracks.forEach((track, row) => {
    track.points.forEach((p, i) => data.set([p[0], p[1], p[2], 1], (row * TRACK_POINTS + i) * 4));
  });
  return { data, rows: tracks.length, lengths: tracks.map((t) => t.length) };
}

export interface AuroraMesh {
  positions: Float32Array;
  /** -1 at the band's equatorward edge, +1 at its poleward edge; beyond ±1 is the soft glow. */
  across: Float32Array;
  /** 0 to 1 around the oval. */
  along: Float32Array;
  index: number[];
}

/** How far `across` runs past the band's edges into the soft glow. */
export function auroraSoftEdge(band: AuroraBand): number {
  const halfWidth = Math.max((band.toDeg - band.fromDeg) / 2, 0.5);
  return 1 + AURORA_SOFT_DEG / halfWidth;
}

/**
 * One oval as a strip of rings between magnetic latitudes, on the flattened surface lifted by AURORA_LIFT. The rings sit
 * at the band's edges, its middle and the ends of the soft glow.
 */
export function buildAuroraBand(axis: Vec3, band: AuroraBand, hemisphere: 1 | -1, flattening: number, steps: number): AuroraMesh {
  const middle = (band.fromDeg + band.toDeg) / 2;
  const halfWidth = Math.max((band.toDeg - band.fromDeg) / 2, 0.5);
  const soft = auroraSoftEdge(band);
  const acrossRings = [-soft, -1, 0, 1, soft];
  const positions: number[] = [];
  const across: number[] = [];
  const along: number[] = [];
  for (const a of acrossRings) {
    const latitude = Math.min(89.5, middle + a * halfWidth);
    const ring = auroralOval(axis, latitude, steps, hemisphere, flattening);
    ring.forEach((p, i) => {
      positions.push(...scale(p, AURORA_LIFT));
      across.push(a);
      along.push(i / steps);
    });
  }
  const perRing = steps + 1;
  const index: number[] = [];
  for (let r = 0; r < acrossRings.length - 1; r++) {
    for (let i = 0; i < steps; i++) {
      const a = r * perRing + i;
      const b = a + perRing;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions: new Float32Array(positions), across: new Float32Array(across), along: new Float32Array(along), index };
}

export interface MagnetopauseMesh {
  positions: Float32Array;
  normals: Float32Array;
  /** 0 at the nose, 1 at the end of the tail. */
  tail: Float32Array;
  index: number[];
}

/**
 * The magnetopause as a surface of revolution about +X (the mesh is turned so +X faces the Sun), from the nose out to where
 * the boundary reaches TAIL_LENGTH nose distances (`magnetopauseAngleAt`); it never samples up to pi, where it is open.
 */
export function buildMagnetopause(noseRadii: number, around: number, along: number): MagnetopauseMesh {
  const end = magnetopauseAngleAt(noseRadii, noseRadii * TAIL_LENGTH);
  const positions: number[] = [];
  const normals: number[] = [];
  const tail: number[] = [];
  const h = 1e-4;
  for (let j = 0; j <= along; j++) {
    const theta = (end * j) / along;
    const r = magnetopauseRadius(noseRadii, theta);
    const dr = (magnetopauseRadius(noseRadii, theta + h) - magnetopauseRadius(noseRadii, theta - h)) / (2 * h);
    const dx = dr * Math.cos(theta) - r * Math.sin(theta);
    const drho = dr * Math.sin(theta) + r * Math.cos(theta);
    const n = Math.hypot(dx, drho) || 1;
    for (let i = 0; i <= around; i++) {
      const phi = (2 * Math.PI * i) / around;
      positions.push(r * Math.cos(theta), r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi));
      normals.push(drho / n, (-dx / n) * Math.cos(phi), (-dx / n) * Math.sin(phi));
      tail.push(j / along);
    }
  }
  const perRing = around + 1;
  const index: number[] = [];
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * perRing + i;
      const b = a + perRing;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), tail: new Float32Array(tail), index };
}
