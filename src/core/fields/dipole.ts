import type { Magnetosphere } from '../details/schema';
import { surfaceDirection } from '../frames/surfacePoint';
import { DEG, normalizeDeg360 } from '../math/angles';
import { add, cross, dot, normalize, scale, sub, type Vec3 } from '../math/vec3';

export type LongitudeSense = 'east' | 'west';

// Task 2 will check these provisional model longitude conventions against official sources.
export const TILT_LONGITUDE_SENSE: Readonly<Record<string, LongitudeSense>> = {
  jupiter: 'west',
  uranus: 'east',
  neptune: 'east',
};

const SPIN_NORTH: Vec3 = [0, 0, 1];

export function tiltLongitudeToEast(lonDeg: number, sense: LongitudeSense): number {
  return normalizeDeg360(sense === 'west' ? -lonDeg : lonDeg);
}

/** Unit magnetic north in the body frame. The illustrative dipole is centred. */
export function magneticAxis(bodyId: string, magnetosphere: Magnetosphere): Vec3 | null {
  if (magnetosphere.kind !== 'dipole') return null;
  if (bodyId === 'earth' && magnetosphere.dipolePole) {
    return surfaceDirection(magnetosphere.dipolePole.latDeg, magnetosphere.dipolePole.lonDegE);
  }

  const tilt = magnetosphere.tiltDeg?.value ?? 0;
  if (tilt === 0) return SPIN_NORTH;

  // Use the prime meridian as a drawing fallback when the tilt has no stated azimuth.
  const longitude = magnetosphere.tiltLongitudeDeg?.value ?? 0;
  const sense = TILT_LONGITUDE_SENSE[bodyId] ?? 'east';
  return surfaceDirection(90 - tilt, tiltLongitudeToEast(longitude, sense));
}

function magneticBasis(axis: Vec3): { x: Vec3; y: Vec3; z: Vec3 } {
  const z = normalize(axis);
  // Project a body-frame axis into the magnetic equator to set longitude zero.
  const reference: Vec3 = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const x = normalize(sub(reference, scale(z, dot(reference, z))));
  return { x, y: cross(z, x), z };
}

/** Sample a dipole line in body radii, with `steps` segments and a vertex at its apex. */
export function fieldLine(axis: Vec3, shellL: number, magLonRad: number, steps: number): Vec3[] {
  if (shellL < 1 || !Number.isFinite(shellL) || steps < 2 || !Number.isSafeInteger(steps)) return [];

  const { x, y, z } = magneticBasis(axis);
  const equator = add(scale(x, Math.cos(magLonRad)), scale(y, Math.sin(magLonRad)));
  const footLatitude = Math.acos(1 / Math.sqrt(shellL));
  const southSteps = Math.floor(steps / 2);
  const northSteps = steps - southSteps;
  const points: Vec3[] = [];

  for (let i = 0; i <= steps; i++) {
    const latitude = i <= southSteps
      ? footLatitude * (i - southSteps) / southSteps
      : footLatitude * (i - southSteps) / northSteps;
    const cosLatitude = Math.cos(latitude);
    const direction = add(scale(equator, cosLatitude), scale(z, Math.sin(latitude)));
    points.push(scale(direction, shellL * cosLatitude ** 2));
  }

  return points;
}

/** Sample a closed ring on the unit sphere at the given absolute magnetic latitude. */
export function auroralOval(axis: Vec3, magLatDeg: number, steps: number, hemisphere: 1 | -1): Vec3[] {
  if (steps < 3 || !Number.isSafeInteger(steps)) return [];

  const { x, y, z } = magneticBasis(axis);
  const latitude = magLatDeg * DEG;
  const height = scale(z, hemisphere * Math.sin(latitude));
  const radius = Math.cos(latitude);
  const points: Vec3[] = [];

  for (let i = 0; i < steps; i++) {
    const longitude = 2 * Math.PI * i / steps;
    const radial = add(scale(x, radius * Math.cos(longitude)), scale(y, radius * Math.sin(longitude)));
    points.push(add(radial, height));
  }
  points.push(points[0]!);

  return points;
}
