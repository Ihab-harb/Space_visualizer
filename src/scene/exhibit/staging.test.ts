import { expect, it, vi } from 'vitest';
import { Texture } from 'three';
import { length } from '../../core/math/vec3';
import { applyStageEnvironment, createStudioRig, placeStudioRig, stagedHides, studioLightDirs } from './staging';
import { stagedSunHidden } from '../../render/sunFx';
import { createStylizedMaterial } from '../materials/StylizedMaterial';

it('places camera-relative studio lights on opposite sides and handles a pole-on camera', () => {
  const dirs = studioLightDirs([1, 0, 0], [0, 0, 1]);
  expect(dirs.key[0]).toBeGreaterThan(0.5);
  expect(dirs.key[2]).toBeGreaterThan(0);
  expect(dirs.fill[1] * dirs.key[1]).toBeLessThan(0);
  for (const d of Object.values({ ...dirs, pole: studioLightDirs([0, 0, 1], [0, 0, 1]).key })) expect(length(d)).toBeCloseTo(1, 12);
  const rig = createStudioRig();
  expect([rig.key.castShadow, rig.fill.castShadow, rig.rim.castShadow]).toEqual([true, false, false]);
  expect(rig.key.target.parent).toBe(rig.group);
  placeStudioRig(rig, [8, 2, -1], dirs, 10);
  expect(rig.key.target.getWorldPosition(rig.key.position.clone()).toArray()).toEqual([8, 2, -1]);
  expect(rig.key.position.distanceTo(rig.key.target.position)).toBeCloseTo(60, 9);
});

it('suppresses the solar effects and the other bodies on stage', () => {
  expect(stagedHides('lab', 'earth', 'mars')).toBe(true);
  expect(stagedHides('lab', 'mars', 'mars')).toBe(false);
  expect(stagedHides(null, 'earth', 'mars')).toBe(false);
  expect(stagedSunHidden('studio')).toBe(true);
  expect(stagedSunHidden(null)).toBe(false);
  const material = createStylizedMaterial('lit');
  for (const name of ['uStudio','uKeyDirObj','uFillDirObj','uRimDirObj']) expect(material.uniforms).toHaveProperty(name);
  material.dispose();
});

it('restores the previous environment and disposes the generated texture once', () => {
  const initial = new Texture();
  const resource = { texture: new Texture(), dispose: vi.fn() };
  const scene = { environment: initial };
  const restore = applyStageEnvironment(scene, new EventTarget(), () => resource);
  expect(scene.environment).toBe(resource.texture);
  restore();
  restore();
  expect(scene.environment).toBe(initial);
  expect(resource.dispose).toHaveBeenCalledTimes(1);
});

it('regenerates the room reflection after each context restore while the stage is mounted', () => {
  const canvas = new EventTarget();
  const initial = new Texture();
  const scene = { environment: initial };
  const make = vi.fn(() => ({ texture: new Texture(), dispose: vi.fn() }));
  const cleanup = applyStageEnvironment(scene, canvas, make);
  for (let i = 0; i < 2; i++) {
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(make.mock.results[i]!.value.dispose).toHaveBeenCalledTimes(1);
    expect(scene.environment).toBe(make.mock.results[i + 1]!.value.texture);
  }
  cleanup();
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(make).toHaveBeenCalledTimes(3);
  expect(make.mock.results[2]!.value.dispose).toHaveBeenCalledTimes(1);
  expect(scene.environment).toBe(initial);
});
