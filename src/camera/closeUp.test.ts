import { describe, expect, it } from 'vitest';
import { cross, dot, length, normalize, sub, type Vec3 } from '../core/math/vec3';
import { closeDistanceKm, freeCentre, shiftPose } from './closeUp';

const fov = 50 * Math.PI / 180, viewport = { width: 1280, height: 720 };
const free = { left: 536, top: 240, width: 728, height: 320 };

describe('close-up framing', () => {
  it('puts the target in the middle of the free area, from the same side', () => {
    const target: Vec3 = [5e8, 2e8, 1e7], from: Vec3 = [target[0] + 0.02, target[1] - 0.015, target[2] + 0.01];
    const pose = shiftPose({ positionKm: from, lookAtKm: target, up: [0, 0, 1] }, target, freeCentre(free, viewport), viewport, fov);
    const forward = normalize(sub(pose.lookAtKm, pose.positionKm)), right = normalize(cross(forward, [0, 0, 1])), up = cross(right, forward);
    const to = sub(target, pose.positionKm), scale = 360 / Math.tan(fov / 2) / dot(to, forward);
    // Positions this far from the Sun are good to a tenth of a millimetre, which is a few hundredths of a pixel here.
    expect(640 + dot(to, right) * scale).toBeCloseTo(900, 0);
    expect(360 - dot(to, up) * scale).toBeCloseTo(400, 0);
    expect(length(sub(forward, normalize(sub(target, from))))).toBeLessThan(1e-4);
  });
  it('comes nearer when more of the screen is free', () => {
    const whole = { left: 0, top: 0, ...viewport };
    expect(closeDistanceKm(0.01, free, viewport, fov)).toBeCloseTo(0.0355, 3);
    expect(closeDistanceKm(0.01, whole, viewport, fov)).toBeLessThan(0.018);
    expect(closeDistanceKm(0.01, { ...free, width: 0, height: 0 }, viewport, fov)).toBeLessThan(0.3);
  });
});
