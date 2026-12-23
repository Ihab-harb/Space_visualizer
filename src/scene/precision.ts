import { distance, sub, type Vec3 } from '../core/math/vec3';

/** Position error from uploading a camera-relative position as three float32 components. */
export function cameraRelativeErrorKm(bodyKm: Vec3, cameraKm: Vec3): number {
  const relative = sub(bodyKm, cameraKm);
  return distance(relative, [Math.fround(relative[0]), Math.fround(relative[1]), Math.fround(relative[2])]);
}

/** Kilometres per depth-buffer step for three.js logarithmic perspective depth. */
export function logDepthResolutionKm(distanceKm: number, farKm: number, depthBits: number): number {
  return (1 + distanceKm) * Math.log1p(farKm) / 2 ** depthBits;
}
