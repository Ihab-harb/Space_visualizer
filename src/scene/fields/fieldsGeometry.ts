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
 * One drawn field line in the body frame, before the Sun is applied: a closed dipole loop and the shell it belongs to.
 * The night-side tail and the magnetopause cut depend on the Sun, which turns with the body's spin; they are applied per
 * vertex in the shaders (`FIELDS_SUN_GLSL`), so these buffers are built once per body and quality level, never per frame.
 */
export interface ShellLine {
  shell: number;
  points: Vec3[];
}

/**
 * The drawn shells (`drawnShells`) at the level's magnetic longitudes. Empty for a nose at or inside the body (no
 * magnetosphere to draw).
 */
export function fieldShellLines(axis: Vec3, noseRadii: number | null, quality: QualityLevel, flattening: number): ShellLine[] {
  if (noseRadii !== null && !(noseRadii > 1)) return [];
  const longitudes = PRESETS[quality].fieldLongitudes;
  const lines: ShellLine[] = [];
  for (const shell of drawnShells(noseRadii)) {
    for (let i = 0; i < longitudes; i++) {
      const points = fieldLine(axis, shell, (2 * Math.PI * i) / longitudes, FIELD_LINE_STEPS, flattening);
      if (points.length >= 2) lines.push({ shell, points });
    }
  }
  return lines;
}

/**
 * Night-side stretch of a tail shell (the CPU twin of `tailStretch` in FIELDS_SUN_GLSL): with a magnetopause, the
 * anti-sunward part of a point on a shell from TAIL_SHELL on moves further from the Sun, by up to TAIL_STRETCH at the
 * line's far end. The feet stay on the surface; |result| <= TAIL_STRETCH x |p|. Used only by tests and
 * `buildFieldLines`: it replays the shader on the CPU so the shape can be checked; the scene never calls it.
 */
export function tailStretch(p: Vec3, shell: number, sunDir: Vec3, noseRadii: number | null): Vec3 {
  if (noseRadii === null || shell < TAIL_SHELL) return p;
  const s = dot(p, sunDir);
  if (s >= 0) return p;
  const w = smoothstep((length(p) - 1) / Math.max(shell - 1, 1e-3));
  return add(p, scale(sunDir, s * (TAIL_STRETCH - 1) * w));
}

/** Line-segment pairs and each vertex's shell, for one LineSegments whose shader applies the Sun. */
export function lineSegmentBuffers(lines: readonly ShellLine[]): { positions: Float32Array; shells: Float32Array } {
  const count = lines.reduce((n, line) => n + line.points.length - 1, 0);
  const positions = new Float32Array(count * 6);
  const shells = new Float32Array(count * 2);
  let k = 0;
  for (const line of lines) {
    for (let i = 1; i < line.points.length; i++) {
      positions.set(line.points[i - 1]!, k * 6);
      positions.set(line.points[i]!, k * 6 + 3);
      shells[k * 2] = line.shell;
      shells[k * 2 + 1] = line.shell;
      k++;
    }
  }
  return { positions, shells };
}

/**
 * Field lines for one Sun direction, as segment pairs in body radii: the tail stretched and every segment with an end
 * beyond the magnetopause dropped. This is what the line shader draws for that Sun (it cuts per pixel rather than per
 * segment); the scene itself uploads `lineSegmentBuffers` once and lets the shader apply the Sun. Test-only: a CPU
 * replay of the shader, so the tests can check what is drawn; the scene never calls it.
 */
export function buildFieldLines(axis: Vec3, noseRadii: number | null, sunDirObj: Vec3, quality: QualityLevel, flattening: number): Float32Array {
  const pairs: number[] = [];
  for (const line of fieldShellLines(axis, noseRadii, quality, flattening)) {
    const points = line.points.map((p) => tailStretch(p, line.shell, sunDirObj, noseRadii));
    const inside = points.map((p) => noseRadii === null || insideMagnetopause(p, sunDirObj, noseRadii));
    for (let i = 1; i < points.length; i++) if (inside[i - 1] && inside[i]) pairs.push(...points[i - 1]!, ...points[i]!);
  }
  return new Float32Array(pairs);
}

export interface ParticleTracks {
  /** RGBA rows of TRACK_POINTS points each (xyz before the Sun is applied, w = the shell), for a float data texture. */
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
 * Particle tracks: each line is split at its farthest point (its apex) into two halves that run down toward the poles,
 * each resampled by arc length to TRACK_POINTS points. The shader stretches and cuts them for the current Sun.
 */
export function buildParticleTracks(lines: readonly ShellLine[]): ParticleTracks {
  const tracks: Array<{ points: Vec3[]; length: number; shell: number }> = [];
  for (const { points, shell } of lines) {
    let apex = 0;
    points.forEach((p, i) => {
      if (length(p) > length(points[apex]!)) apex = i;
    });
    for (const half of [points.slice(0, apex + 1).reverse(), points.slice(apex)]) {
      if (half.length < 2) continue;
      const track = resample(half, TRACK_POINTS);
      if (track.length > 0) tracks.push({ ...track, shell });
    }
  }
  const data = new Float32Array(tracks.length * TRACK_POINTS * 4);
  tracks.forEach((track, row) => {
    track.points.forEach((p, i) => data.set([p[0], p[1], p[2], track.shell], (row * TRACK_POINTS + i) * 4));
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
