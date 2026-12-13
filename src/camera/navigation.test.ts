// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { makeEarth } from '../test/fixtures';
import { IDENTITY } from '../core/math/mat3';
import { distance } from '../core/math/vec3';
import { enterFly, flyPose, groundPose, hasGround, heldKey } from './navigation';
import { makeJupiter, makeSun } from '../test/fixtures';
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

it('places the observer two metres above the shorter equatorial axis of a triaxial body', () => {
  const moon = makeEarth();
  moon.shape = { ...moon.shape, equatorialRadiusKm: 13, polarRadiusKm: 9.1, triaxialRadiiKm: [13, 11.4, 9.1] };
  const pose = groundPose(moon, [0, 0, 0], IDENTITY, 0, 90, { yaw: 0, pitch: 0 });
  expect(pose.positionKm[1]).toBeCloseTo(11.402, 9);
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

it('takes the movement keys from the page but leaves them to focused controls', () => {
  const press = (key: string, target: EventTarget | null = document.body, extra = {}) => ({ key, target, altKey: false, ctrlKey: false, metaKey: false, ...extra });
  expect(heldKey(press('ArrowLeft'), 'ground', false)).toBe('ArrowLeft');
  expect(heldKey(press('W'), 'fly', false)).toBe('w');
  expect(heldKey(press('w'), 'ground', false)).toBeNull();
  expect(heldKey(press('ArrowUp'), 'orbit', false)).toBeNull();
  expect(heldKey(press('ArrowUp'), 'fly', true)).toBeNull();
  expect(heldKey(press('ArrowUp', document.body, { ctrlKey: true }), 'fly', false)).toBeNull();
  const slider = document.createElement('input');
  slider.type = 'range';
  const tabs = document.createElement('div');
  tabs.setAttribute('role', 'tablist');
  const tab = document.createElement('button');
  tabs.append(tab);
  for (const target of [slider, tab, document.createElement('select')]) {
    expect(heldKey(press('ArrowRight', target), 'ground', false)).toBeNull();
    expect(heldKey(press('ArrowRight', target), 'fly', false)).toBeNull();
  }  // A clicked checkbox or the time slider keeps focus, but the flight keys still fly; a text box keeps its letters.
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  for (const target of [checkbox, slider]) {
    expect(heldKey(press('w', target), 'fly', false)).toBe('w');
    expect(heldKey(press('Shift', target), 'fly', false)).toBe('Shift');
  }
  const text = document.createElement('input');
  expect(heldKey(press('w', text), 'fly', false)).toBeNull();
});

it('turns From-body off for the Sun, the giants, Venus and bodies with no rotation model', () => {
  const earth = makeEarth();
  expect(hasGround(earth)).toBe(true);
  expect(hasGround({ ...earth, render: { ...earth.render, shader: 'rocky' } })).toBe(true);
  expect(hasGround(makeSun())).toBe(false);
  expect(hasGround(makeJupiter())).toBe(false);
  expect(hasGround({ ...earth, id: 'venus', render: { ...earth.render, shader: 'venus' } })).toBe(false);
  expect(hasGround({ ...earth, rotation: null })).toBe(false);
  expect(hasGround(undefined)).toBe(false);
});

it('measures the speed from the altitude after the push out to 1.2 radii', () => {
  const obstacle = { centre: [0, 0, 0] as const, radius: 10 };
  // Inside the body (as From-body's eye is, at 1.0002 radii), looking straight out along +x.
  const fly = enterFly({ positionKm: [5, 0, 0], lookAtKm: [6, 0, 0], up: [0, 0, 1] });
  flyPose(fly, NO_INPUT, new Set(['w']), .1, [obstacle], 0);
  // Pushed to 12 km: altitude 2 km, so the step is (2 + 1) x 0.1 s.
  expect(fly.position[0]).toBeCloseTo(12.3, 9);
});
