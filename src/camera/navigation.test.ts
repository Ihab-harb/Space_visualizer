import { expect, it } from 'vitest';
import { makeEarth } from '../test/fixtures';
import { IDENTITY } from '../core/math/mat3';
import { distance } from '../core/math/vec3';
import { enterFly, flyPose, groundPose, hasGround } from './navigation';
import { topDistance, topPose } from './topDown';
import { NO_INPUT } from './types';

it('places the observer two metres above the ellipsoid and faces north at longitude zero', () => {
  const earth = makeEarth();
  const pose = groundPose(earth, [0, 0, 0], IDENTITY, 0, 0, { yaw: 0, pitch: 0 });
  expect(pose.positionKm).toEqual([earth.shape.equatorialRadiusKm + .002, 0, 0]);
  expect(pose.lookAtKm[2]).toBe(1);
  expect(pose.up).toEqual([1, 0, 0]);
  expect(hasGround({ ...earth, rotation: null })).toBe(false);
});

it('stops forward flight at the near face and can back away', () => {
  const obstacle = { centre: [0, 0, 0] as const, radius: 10 };
  const fly = enterFly({ positionKm: [13,0,0], lookAtKm: [0,0,0], up: [0,0,1] });
  for (let i=0; i<5; i++) flyPose(fly, NO_INPUT, new Set(['w','Shift']), .1, [obstacle], 0);
  expect(distance(fly.position, obstacle.centre)).toBeCloseTo(12);
  flyPose(fly, NO_INPUT, new Set(['s']), .1, [obstacle], 0);
  expect(fly.position[0]).toBeGreaterThan(12);
});

it('fits the narrower viewport dimension and keeps the camera above its panned target', () => {
  const distance = topDistance(1000, Math.PI / 2, .5);
  expect(distance).toBeCloseTo(2240);
  const pose = topPose({ distance, x: 0, y: 0 }, [1,2,3], { ...NO_INPUT, rotateX: 20 }, Math.PI / 2, 500, 1);
  expect(pose.positionKm[0]).toBe(pose.lookAtKm[0]);
  expect(pose.positionKm[2] - pose.lookAtKm[2]).toBeCloseTo(distance);
});
