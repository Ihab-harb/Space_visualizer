import { angleBetween, length, type Vec3 } from '../math/vec3';

export const MAGNETOPAUSE_FLARE = 0.6; // Illustrative shape exponent.

/**
 * Illustrative flaring boundary at an angle from the sunward nose. The shape is symmetric about the Sun line, so the
 * sign of the angle does not matter. The tail never closes: the radius grows without bound toward pi and is Infinity
 * from pi on. A mesh must stop its tail at a set length with `magnetopauseAngleAt`, not sample up to pi.
 */
export function magnetopauseRadius(noseRadii: number, angleFromSunRad: number): number {
  const angle = Math.abs(angleFromSunRad);
  if (angle >= Math.PI) return Infinity; // The anti-solar tail stays open.
  // cos²(angle / 2) = (1 + cos(angle)) / 2, with better precision near the tail.
  return noseRadii * (1 / Math.cos(angle / 2) ** 2) ** MAGNETOPAUSE_FLARE;
}

/**
 * The angle from the nose (0 to below pi) at which the boundary reaches `radius`; the inverse of `magnetopauseRadius`.
 * 0 for a radius at or inside the nose; NaN for a nose that is not positive or a radius that is not finite.
 */
export function magnetopauseAngleAt(noseRadii: number, radius: number): number {
  if (!(noseRadii > 0) || !Number.isFinite(radius)) return NaN;
  if (radius <= noseRadii) return 0;
  return 2 * Math.acos(Math.sqrt((noseRadii / radius) ** (1 / MAGNETOPAUSE_FLARE)));
}

export function insideMagnetopause(point: Vec3, sunDir: Vec3, noseRadii: number): boolean {
  return length(point) <= magnetopauseRadius(noseRadii, angleBetween(sunDir, point));
}

// Illustrative L-shell apex distances in body radii.
export const FIELD_SHELLS = [1.5, 2, 3, 5, 8, 12, 20, 40, 80] as const;
const MIN_DRAWN_SHELLS = 3;

export function drawnShells(noseRadii: number | null): number[] {
  const belowNose = noseRadii === null ? [] : FIELD_SHELLS.filter((shell) => shell < noseRadii);
  return belowNose.length >= MIN_DRAWN_SHELLS ? belowNose : FIELD_SHELLS.slice(0, MIN_DRAWN_SHELLS);
}
