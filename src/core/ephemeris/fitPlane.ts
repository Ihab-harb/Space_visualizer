import { cross, dot, normalize, scale, sub, type Vec3 } from '../math/vec3';

/** Axes of the fixed fit frame, expressed in ecliptic J2000. */
export interface FitPlaneBasis {
  x: Vec3;
  y: Vec3;
  z: Vec3;
}

export function fitPlaneBasis(pole: Vec3): FitPlaneBasis {
  const z = normalize(pole);
  const reference: Vec3 = Math.abs(z[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = normalize(sub(reference, scale(z, dot(reference, z))));
  return { x, y: cross(z, x), z };
}

/** Express an ecliptic position, velocity or direction in the fixed fit frame. */
export function toFitPlane(vector: Vec3, basis: FitPlaneBasis): Vec3 {
  return [dot(vector, basis.x), dot(vector, basis.y), dot(vector, basis.z)];
}

export function fromFitPlane([x, y, z]: Vec3, basis: FitPlaneBasis): Vec3 {
  return [
    x * basis.x[0] + y * basis.y[0] + z * basis.z[0],
    x * basis.x[1] + y * basis.y[1] + z * basis.z[1],
    x * basis.x[2] + y * basis.y[2] + z * basis.z[2],
  ];
}
