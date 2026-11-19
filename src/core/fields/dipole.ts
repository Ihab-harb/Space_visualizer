import type { Magnetosphere } from '../details/schema';
import { surfaceDirection } from '../frames/surfacePoint';
import { DEG, normalizeDeg360 } from '../math/angles';
import { add, cross, dot, normalize, scale, sub, type Vec3 } from '../math/vec3';

export type LongitudeSense = 'east' | 'west';

// Task 2 will check these provisional model longitude conventions against official sources. Neptune's sheet says
// "288 degrees (IAU convention)", which does not say east or west; a wrong sense mirrors the axis across the meridian.
export const TILT_LONGITUDE_SENSE: Readonly<Record<string, LongitudeSense>> = {
  jupiter: 'west',
  uranus: 'east',
  neptune: 'east',
};

const SPIN_NORTH: Vec3 = [0, 0, 1];

export function tiltLongitudeToEast(lonDeg: number, sense: LongitudeSense): number {
  return normalizeDeg360(sense === 'west' ? -lonDeg : lonDeg);
}

/**
 * Unit magnetic north in the body frame. The illustrative dipole is centred.
 * A cited dipole pole wins; otherwise the cited tilt and its longitude are used. Returns null for a field that is not a
 * dipole, and for a tilt whose direction is not stated or whose longitude convention is not known: nothing is drawn
 * rather than a guessed direction.
 */
export function magneticAxis(bodyId: string, magnetosphere: Magnetosphere): Vec3 | null {
  if (magnetosphere.kind !== 'dipole') return null;
  if (magnetosphere.dipolePole) {
    return surfaceDirection(magnetosphere.dipolePole.latDeg, magnetosphere.dipolePole.lonDegE);
  }

  const tilt = magnetosphere.tiltDeg?.value ?? 0;
  if (tilt === 0) return SPIN_NORTH;

  const longitude = magnetosphere.tiltLongitudeDeg?.value;
  const sense = TILT_LONGITUDE_SENSE[bodyId];
  if (longitude === undefined || sense === undefined) return null;
  return surfaceDirection(90 - tilt, tiltLongitudeToEast(longitude, sense));
}

function magneticBasis(axis: Vec3): { x: Vec3; y: Vec3; z: Vec3 } {
  const z = normalize(axis);
  // Project a body-frame axis into the magnetic equator to set longitude zero.
  const reference: Vec3 = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const x = normalize(sub(reference, scale(z, dot(reference, z))));
  return { x, y: cross(z, x), z };
}

/**
 * Ellipsoid norm of a body-frame point: 1 on the surface of a body with equatorial radius 1 and polar radius
 * `flattening` (polar over equatorial radius, as `surfacePoint` uses), below 1 inside it.
 */
function ellipsoidNorm(p: Vec3, flattening: number): number {
  return Math.hypot(p[0], p[1], p[2] / flattening);
}

function linePoint(equator: Vec3, z: Vec3, shellL: number, latitude: number): Vec3 {
  const cosLatitude = Math.cos(latitude);
  return scale(add(scale(equator, cosLatitude), scale(z, Math.sin(latitude))), shellL * cosLatitude ** 2);
}

const FOOT_SCAN_STEPS = 64;
const FOOT_BISECTIONS = 60;

/**
 * Magnetic latitude (signed by `hemisphere`) where the line meets the flattened surface. On a sphere this is
 * acos(1/sqrt(L)). On a flattened body the line is still above the ground there, so scan poleward for the first point
 * inside the surface and bisect.
 */
function footLatitude(equator: Vec3, z: Vec3, shellL: number, hemisphere: 1 | -1, flattening: number): number {
  const sphereFoot = Math.acos(1 / Math.sqrt(shellL));
  if (flattening === 1) return hemisphere * sphereFoot;

  const outside = (latitude: number) => ellipsoidNorm(linePoint(equator, z, shellL, hemisphere * latitude), flattening) > 1;
  let low = sphereFoot;
  let high = Math.PI / 2;
  for (let i = 1; i <= FOOT_SCAN_STEPS; i++) {
    const latitude = sphereFoot + (Math.PI / 2 - sphereFoot) * i / FOOT_SCAN_STEPS;
    if (!outside(latitude)) {
      high = latitude;
      break;
    }
    low = latitude;
  }
  for (let i = 0; i < FOOT_BISECTIONS; i++) {
    const middle = (low + high) / 2;
    if (outside(middle)) low = middle;
    else high = middle;
  }
  return hemisphere * (low + high) / 2;
}

/**
 * Sample a dipole line in body radii, with `steps` segments and a vertex at its apex. Both feet sit on the body's
 * surface: the unit sphere, or the flattened shape when `flattening` (polar over equatorial radius) is below 1.
 * A shell of L ≤ 1 never leaves the surface and gives no points.
 */
export function fieldLine(axis: Vec3, shellL: number, magLonRad: number, steps: number, flattening = 1): Vec3[] {
  if (shellL <= 1 || !Number.isFinite(shellL) || steps < 2 || !Number.isSafeInteger(steps)) return [];

  const { x, y, z } = magneticBasis(axis);
  const equator = add(scale(x, Math.cos(magLonRad)), scale(y, Math.sin(magLonRad)));
  const southFoot = footLatitude(equator, z, shellL, -1, flattening);
  const northFoot = footLatitude(equator, z, shellL, 1, flattening);
  const southSteps = Math.floor(steps / 2);
  const northSteps = steps - southSteps;
  const points: Vec3[] = [];

  for (let i = 0; i <= steps; i++) {
    const latitude = i <= southSteps
      ? southFoot * (southSteps - i) / southSteps
      : northFoot * (i - southSteps) / northSteps;
    points.push(linePoint(equator, z, shellL, latitude));
  }

  return points;
}

/**
 * Sample a closed ring at the given absolute magnetic latitude on the body's surface: the unit sphere, or the
 * flattened shape when `flattening` (polar over equatorial radius) is below 1.
 */
export function auroralOval(axis: Vec3, magLatDeg: number, steps: number, hemisphere: 1 | -1, flattening = 1): Vec3[] {
  if (steps < 3 || !Number.isSafeInteger(steps)) return [];

  const { x, y, z } = magneticBasis(axis);
  const latitude = magLatDeg * DEG;
  const height = scale(z, hemisphere * Math.sin(latitude));
  const radius = Math.cos(latitude);
  const points: Vec3[] = [];

  for (let i = 0; i < steps; i++) {
    const longitude = 2 * Math.PI * i / steps;
    const radial = add(scale(x, radius * Math.cos(longitude)), scale(y, radius * Math.sin(longitude)));
    const onSphere = add(radial, height);
    points.push(flattening === 1 ? onSphere : scale(onSphere, 1 / ellipsoidNorm(onSphere, flattening)));
  }
  points.push(points[0]!);

  return points;
}
