import { cross, dot, length, sub, type Vec3 } from '../math/vec3';

const acosClamped = (cosine: number) => Math.acos(Math.max(-1, Math.min(1, cosine)));

/** Fraction of the Sun's disc visible behind a spherical occluder (circle-overlap area; soft penumbra). */
export function sunVisibleFraction(sunAngularRadius: number, occluderAngularRadius: number, separation: number): number {
  const rs = sunAngularRadius;
  const ro = occluderAngularRadius;
  const d = separation;
  if (d >= rs + ro) return 1;
  if (d <= Math.abs(ro - rs)) return ro >= rs ? 0 : 1 - (ro * ro) / (rs * rs);
  const a1 = rs * rs * acosClamped((d * d + rs * rs - ro * ro) / (2 * d * rs));
  const a2 = ro * ro * acosClamped((d * d + ro * ro - rs * rs) / (2 * d * ro));
  const a3 = 0.5 * Math.sqrt((-d + rs + ro) * (d + rs - ro) * (d - rs + ro) * (d + rs + ro));
  return Math.max(0, Math.min(1, 1 - (a1 + a2 - a3) / (Math.PI * rs * rs)));
}

/** Radius at which a ray meets the plane z = 0, or null if it never does going forward. */
export function rayPlaneRadius(origin: Vec3, dir: Vec3): number | null {
  if (Math.abs(dir[2]) < 1e-12) return null;
  const t = -origin[2] / dir[2];
  if (t <= 0) return null;
  return Math.hypot(origin[0] + t * dir[0], origin[1] + t * dir[1]);
}

/** Forward ray hit on an ellipsoid with equatorial radius 1 and polar radius `flattening`. */
export function rayHitsEllipsoid(origin: Vec3, dir: Vec3, flattening: number): boolean {
  const o: Vec3 = [origin[0], origin[1], origin[2] / flattening];
  const d: Vec3 = [dir[0], dir[1], dir[2] / flattening];
  const a = dot(d, d);
  const b = dot(o, d);
  const c = dot(o, o) - 1;
  const disc = b * b - a * c;
  if (disc < 0) return false;
  return (-b + Math.sqrt(disc)) / a > 0 && (-b - Math.sqrt(disc)) / a > 1e-9;
}

/** Visible fraction of the Sun's disc seen from an observer, with spherical occluders (all in km). */
export function sunVisibilityFromObserver(
  observerKm: Vec3,
  sunKm: Vec3,
  sunRadiusKm: number,
  occluders: ReadonlyArray<{ posKm: Vec3; radiusKm: number }>,
): number {
  const toSun = sub(sunKm, observerKm);
  const dSun = length(toSun);
  if (dSun <= sunRadiusKm) return 1;
  const sunAngular = Math.asin(Math.min(1, sunRadiusKm / dSun));
  let visible = 1;
  for (const o of occluders) {
    const toOcc = sub(o.posKm, observerKm);
    const dOcc = length(toOcc);
    if (dOcc >= dSun || dOcc <= o.radiusKm) continue;
    const occAngular = Math.asin(Math.min(1, o.radiusKm / dOcc));
    const separation = Math.atan2(length(cross(toSun, toOcc)), dot(toSun, toOcc));
    visible *= sunVisibleFraction(sunAngular, occAngular, separation);
  }
  return visible;
}
