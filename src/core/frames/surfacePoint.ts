import type { Body } from '../catalog/schema';
import { normalize, scale, type Vec3 } from '../math/vec3';

const DEG = Math.PI / 180;

/**
 * Unit body-fixed direction of a point (longitude east). Matches the rotated unit SphereGeometry and uvForLonLat.
 * The latitude is used as the mesh's own latitude (the texture row), which is how the maps are drawn. Gazetteer latitudes
 * are planetocentric and GNIS latitudes geodetic; on the flattened globe the difference is at most about 0.17° (about 10 km on Mars).
 */
export function surfaceDirection(latDeg: number, lonDegE: number): Vec3 {
  const lat = latDeg * DEG;
  const lon = lonDegE * DEG;
  const c = Math.cos(lat);
  return [c * Math.cos(lon), c * Math.sin(lon), Math.sin(lat)];
}

type Shape = Body['shape'];

/** Body-fixed axes in km, with +X at longitude zero and +Z at the north pole. */
export function ellipsoidScale(shape: Shape, k: number): Vec3 {
  if (shape.triaxialRadiiKm) return scale(shape.triaxialRadiiKm, k);
  const a = shape.equatorialRadiusKm * k;
  return [a, a, shape.polarRadiusKm * k];
}

export function equatorialRatio(shape: Shape): number {
  return shape.triaxialRadiiKm ? shape.triaxialRadiiKm[1] / shape.equatorialRadiusKm : 1;
}

/** Position in units of the first equatorial radius, matching the mesh's texture coordinates. */
export function surfacePoint(latDeg: number, lonDegE: number, flattening: number, yRatio = 1): Vec3 {
  const d = surfaceDirection(latDeg, lonDegE);
  return [d[0], yRatio * d[1], flattening * d[2]];
}

/** Inverse scaling of a unit sphere normal, shared by the ground camera, labels and pins. */
export function surfaceNormal(d: Vec3, flattening: number, yRatio = 1): Vec3 {
  return normalize([d[0], d[1] / yRatio, d[2] / flattening]);
}
