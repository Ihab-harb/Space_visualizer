import { angleBetween, length, type Vec3 } from '../math/vec3';

export const MAGNETOPAUSE_FLARE = 0.6; // Illustrative shape exponent.

/** Illustrative flaring boundary at an angle of 0 to pi from the sunward nose. */
export function magnetopauseRadius(noseRadii: number, angleFromSunRad: number): number {
  if (angleFromSunRad === Math.PI) return Infinity; // The anti-solar tail stays open.
  // cos²(angle / 2) = (1 + cos(angle)) / 2, with better precision near the tail.
  return noseRadii * (1 / Math.cos(angleFromSunRad / 2) ** 2) ** MAGNETOPAUSE_FLARE;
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
