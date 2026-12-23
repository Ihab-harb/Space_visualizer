import { surfaceDirection } from '../frames/surfacePoint';
import { add, cross, normalize, type Vec3 } from '../math/vec3';

export const EXHIBIT_LEVEL = 5;
export const EXHIBIT_VERTEX_COUNT = 10242;
export const EXHIBIT_FACE_COUNT = 20480;

export interface Icosphere {
  level: number;
  positions: Float64Array;
  faces: Uint32Array;
}

function vertex(s: Icosphere, index: number): Vec3 {
  const i = 3 * index;
  return [s.positions[i]!, s.positions[i + 1]!, s.positions[i + 2]!];
}

/** The vertex and face order is part of the Exhibit file format. */
export function icosphere(level: number): Icosphere {
  if (!Number.isInteger(level) || level < 0 || 60 * 4 ** level > 0xffffffff) {
    throw new RangeError('Invalid icosphere subdivision level: ' + level);
  }
  const vertices: Vec3[] = [[0, 0, 1]];
  const latitude = Math.atan(0.5) * 180 / Math.PI;
  for (let i = 0; i < 5; i++) vertices.push(surfaceDirection(latitude, i * 72));
  for (let i = 0; i < 5; i++) vertices.push(surfaceDirection(-latitude, 36 + i * 72));
  vertices.push([0, 0, -1]);

  let faces = new Uint32Array(60);
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5;
    faces.set([0, 1 + i, 1 + next], 3 * i);
    faces.set([1 + i, 6 + i, 1 + next], 15 + 3 * i);
    faces.set([6 + i, 6 + next, 1 + next], 30 + 3 * i);
    faces.set([11, 6 + next, 6 + i], 45 + 3 * i);
  }
  for (let depth = 0; depth < level; depth++) {
    const midpoints = new Map<string, number>();
    const midpoint = (a: number, b: number) => {
      const key = Math.min(a, b) + ',' + Math.max(a, b);
      const known = midpoints.get(key);
      if (known !== undefined) return known;
      const index = vertices.length;
      vertices.push(normalize(add(vertices[a]!, vertices[b]!)));
      midpoints.set(key, index);
      return index;
    };
    const children = new Uint32Array(faces.length * 4);
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i]!, b = faces[i + 1]!, c = faces[i + 2]!;
      const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
      children.set([a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca], i * 4);
    }
    faces = children;
  }
  const positions = new Float64Array(vertices.length * 3);
  vertices.forEach((v, i) => positions.set(v, 3 * i));
  return { level, positions, faces };
}

let shared: Icosphere | undefined;

export function exhibitSphere(): Icosphere {
  return shared ??= icosphere(EXHIBIT_LEVEL);
}

function lonLat([x, y, z]: Vec3) {
  const toDegrees = 180 / Math.PI;
  const lon = Math.atan2(y, x) * toDegrees;
  return { lonDeg: lon <= -180 ? 180 : lon, latDeg: Math.atan2(z, Math.hypot(x, y)) * toDegrees };
}

export function vertexLonLat(s: Icosphere, index: number) {
  return lonLat(vertex(s, index));
}

export function faceCentroidLonLat(s: Icosphere, face: number) {
  const i = 3 * face;
  const a = vertex(s, s.faces[i]!), b = vertex(s, s.faces[i + 1]!), c = vertex(s, s.faces[i + 2]!);
  return lonLat(add(add(a, b), c));
}

export function vertexNeighbours(s: Icosphere): Uint32Array[] {
  const adjacent = Array.from({ length: s.positions.length / 3 }, () => new Set<number>());
  for (let i = 0; i < s.faces.length; i += 3) {
    for (let corner = 0; corner < 3; corner++) {
      const a = s.faces[i + corner]!, b = s.faces[i + (corner + 1) % 3]!;
      adjacent[a]!.add(b);
      adjacent[b]!.add(a);
    }
  }
  return adjacent.map(indices => Uint32Array.from(indices));
}

// Each spherical triangle is bounded by three planes through the origin. Cache their inward normals at every depth.
const lookup = new WeakMap<Icosphere, Float64Array[]>();
function edgePlanes(s: Icosphere): Float64Array[] {
  const cached = lookup.get(s);
  if (cached) return cached;
  const levels: Float64Array[] = [];
  for (let depth = 0; depth <= s.level; depth++) {
    const descendants = 4 ** (s.level - depth);
    const count = s.faces.length / (3 * descendants);
    const planes = new Float64Array(count * 9);
    for (let face = 0; face < count; face++) {
      const i = face * descendants * 3;
      // The first three children start at the three corners of their parent.
      const step = descendants === 1 ? 1 : (descendants / 4) * 3;
      const a = vertex(s, s.faces[i]!), b = vertex(s, s.faces[i + step]!), c = vertex(s, s.faces[i + 2 * step]!);
      planes.set(cross(b, c), 9 * face);
      planes.set(cross(c, a), 9 * face + 3);
      planes.set(cross(a, b), 9 * face + 6);
    }
    levels.push(planes);
  }
  lookup.set(s, levels);
  return levels;
}

function planeDistance(normals: Float64Array, i: number, [x, y, z]: Vec3) {
  return normals[i]! * x + normals[i + 1]! * y + normals[i + 2]! * z;
}

/** Intersect the radial ray with the flat face. Input longitude wraps across the antimeridian. */
export function faceAt(s: Icosphere, latDeg: number, lonDegE: number): { face: number; bary: [number, number, number] } {
  if (!Number.isFinite(latDeg) || Math.abs(latDeg) > 90 || !Number.isFinite(lonDegE)) {
    throw new RangeError('Invalid surface coordinates');
  }
  const ray = surfaceDirection(latDeg, lonDegE % 360);
  let face = 0, count = 20;
  let a = 0, b = 0, c = 0;
  for (const planes of edgePlanes(s)) {
    const first = face * 4;
    let found = false;
    for (let candidate = first; candidate < first + count; candidate++) {
      const i = 9 * candidate;
      a = planeDistance(planes, i, ray);
      b = planeDistance(planes, i + 3, ray);
      c = planeDistance(planes, i + 6, ray);
      if (Math.min(a, b, c) >= -1e-14) {
        face = candidate;
        found = true;
        break;
      }
    }
    if (!found) throw new Error('Surface direction fell outside the icosphere');
    count = 4;
  }
  a = Math.max(0, a);
  b = Math.max(0, b);
  c = Math.max(0, c);
  const total = a + b + c;
  return { face, bary: [a / total, b / total, c / total] };
}
