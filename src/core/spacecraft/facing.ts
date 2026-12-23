import type { Mat3 } from '../math/mat3';
import { cross, dot, length, normalize, scale, sub, type Vec3 } from '../math/vec3';

/**
 * Turns a model so that its +Z (the antenna, or the Sun shield) points at the target, with its +Y as far north of the ecliptic
 * as that allows. The result takes model directions to ecliptic ones. Illustrative: Horizons does not say how a craft was turned.
 */
export function facingMatrix(craftKm: Vec3, targetKm: Vec3): Mat3 {
  const toTarget = sub(targetKm, craftKm);
  const z: Vec3 = length(toTarget) > 0 ? normalize(toTarget) : [1, 0, 0];
  const pole: Vec3 = Math.abs(z[2]) < 0.999 ? [0, 0, 1] : [0, 1, 0];
  const y = normalize(sub(pole, scale(z, dot(pole, z))));
  const x = cross(y, z);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
