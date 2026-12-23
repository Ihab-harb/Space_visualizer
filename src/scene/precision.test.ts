import { expect, it } from 'vitest';
import { MAX_DISTANCE_KM } from '../camera/orbitController';
import { orbitPolylineInto, positionAtEccentricAnomaly } from '../core/ephemeris/conic';
import { add, distance, sub, type Vec3 } from '../core/math/vec3';
import { AU_KM } from '../core/units';
import { CAMERA_FAR_KM } from './cameraRange';
import { cameraRelativeErrorKm, logDepthResolutionKm } from './precision';

const erisRadiusKm = 1163;
const closeOffset: Vec3 = [0, 1.2 * erisRadiusKm, 0];

it('preserves a close camera offset at the distance of Eris', () => {
  const body: Vec3 = [97.5 * AU_KM, 0, 0];
  expect(cameraRelativeErrorKm(body, add(body, closeOffset))).toBeLessThan(1e-4 * erisRadiusKm);
  const radialCamera = add(body, [1.2 * erisRadiusKm, 0, 0]);
  expect(cameraRelativeErrorKm(body, radialCamera)).toBeLessThan(1e-4 * erisRadiusKm);
});

it('keeps the first float32 orbit vertex on the body near Eris aphelion', () => {
  const orbit = { aKm: 67.9 * AU_KM, e: 0.44, iRad: 44 * Math.PI / 180, nodeRad: 0.8, argPeriRad: 0.5 };
  const startE = 3;
  const body = positionAtEccentricAnomaly(orbit, startE);
  const camera = add(body, closeOffset);
  const segments = 64;
  const vertices = new Float32Array(3 * (segments + 1));
  orbitPolylineInto(orbit, startE, segments, vertices, camera);
  expect(distance([vertices[0]!, vertices[1]!, vertices[2]!], sub(body, camera))).toBeLessThan(1e-4 * erisRadiusKm);
});

it('resolves sub-kilometre depth at ten Pluto radii and quantifies depth at Eris', () => {
  expect(logDepthResolutionKm(11883, CAMERA_FAR_KM, 24)).toBeLessThan(1);
  const farResolutionKm = logDepthResolutionKm(1.46e10, CAMERA_FAR_KM, 24);
  expect(farResolutionKm).toBeGreaterThan(1e4);
  expect(farResolutionKm).toBeLessThan(1e5);
});

it('can frame the distant catalogue inside the far clip plane', () => {
  expect(MAX_DISTANCE_KM).toBeGreaterThanOrEqual(3 * 1.46e10);
  expect(CAMERA_FAR_KM).toBeGreaterThanOrEqual(10 * MAX_DISTANCE_KM);
});
