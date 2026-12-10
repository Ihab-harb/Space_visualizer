import { BufferAttribute, BufferGeometry } from 'three';
import { DEG } from '../core/math/angles';
import { apply, type Mat3 } from '../core/math/mat3';
import { surfaceDirection } from '../core/frames/surfacePoint';
import type { Vec3 } from '../core/math/vec3';

const ROWS = 64;
const COLUMNS = 128;
const EYE_KM = 0.002;

/**
 * The fine cap around a two-metre observer, in place of the globe (from 2 m the rest of the globe is below the horizon). It
 * uses the globe's texture projection. Positions are stored relative to the site (unit vector minus the site's unit vector,
 * subtracted in float64), so float32 keeps them precise near the eye; the vertex shader rebuilds the unit vector as
 * position + uSite, and BodyMesh moves the mesh to the site in float64 (ADR 0003).
 */
export function groundGeometry(radius: number, latitude: number, longitude: number): BufferGeometry {
  const site = surfaceDirection(latitude, longitude);
  const half = Math.min(Math.PI / 2, 4 * Math.sqrt(2 * EYE_KM / radius));
  const lat = latitude * DEG;
  const south = Math.max(-Math.PI / 2, lat - half), north = Math.min(Math.PI / 2, lat + half);
  const phi = (longitude + 180) * DEG;
  const full = 2 * Math.PI;
  const width = Math.abs(lat) + half >= Math.PI / 2 ? Math.PI : Math.asin(Math.min(1, Math.sin(half) / Math.cos(lat)));
  // Split on the map seam so triangles always interpolate UVs on the same side.
  const pieces: Array<[number, number]> = [];
  for (const offset of [-full, 0, full]) {
    const start = Math.max(0, phi - width + offset), end = Math.min(full, phi + width + offset);
    if (end - start >= 1e-12) pieces.push([start, end]);
  }
  const perPiece = (ROWS + 1) * (COLUMNS + 1);
  const positions = new Float32Array(pieces.length * perPiece * 3);
  const normals = new Float32Array(pieces.length * perPiece * 3);
  const uvs = new Float32Array(pieces.length * perPiece * 2);
  const indices: number[] = [];
  let v = 0;
  for (const [start, end] of pieces) {
    const first = v;
    for (let iy = 0; iy <= ROWS; iy++) {
      const latitudeRad = north - (iy / ROWS) * (north - south);
      const c = Math.cos(latitudeRad), z = Math.sin(latitudeRad);
      for (let ix = 0; ix <= COLUMNS; ix++) {
        const angle = start + (ix / COLUMNS) * (end - start);
        // The globe's SphereGeometry, rotated so the poles are on +Z: longitude = angle - 180°.
        const x = -c * Math.cos(angle), y = -c * Math.sin(angle);
        positions.set([x - site[0], y - site[1], z - site[2]], v * 3);
        normals.set([x, y, z], v * 3);
        uvs.set([angle / full, 0.5 + latitudeRad / Math.PI], v * 2);
        v++;
      }
    }
    // SphereGeometry's winding, so the cap faces outward like the globe.
    const at = (iy: number, ix: number) => first + iy * (COLUMNS + 1) + ix;
    for (let iy = 0; iy < ROWS; iy++) {
      for (let ix = 0; ix < COLUMNS; ix++) {
        const a = at(iy, ix + 1), b = at(iy, ix), c = at(iy + 1, ix), d = at(iy + 1, ix + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** The unit-sphere point the cap is stored relative to (the shader's uSite). */
export function groundSite(latitude: number, longitude: number): Vec3 {
  return surfaceDirection(latitude, longitude);
}

/** The mesh's offset from the body centre in float64: the site scaled by the mesh's (ellipsoid) scale and turned with the body. */
export function groundMeshOffset(orientation: Mat3, meshScale: Vec3, latitude: number, longitude: number): Vec3 {
  const site = groundSite(latitude, longitude);
  return apply(orientation, [site[0] * meshScale[0], site[1] * meshScale[1], site[2] * meshScale[2]]);
}
