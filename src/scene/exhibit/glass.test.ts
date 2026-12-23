import { Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { EXHIBIT_PRESETS } from '../../render/quality';
import { applyTransmissionScale, createGlassMesh, glassMaterialParams, glassShown } from './glass';

it('refracts at High and preserves transparent depth for the Fresnel rim', () => {
  expect(glassMaterialParams('refract')).toMatchObject({ ior: 1.45, transmission: 1, transparent: false, depthWrite: false });
  expect(glassMaterialParams('fresnel')).toMatchObject({ transmission: 0, depthWrite: false });
});

it('lets pointer rays reach the body and its pins through the scaled globe', () => {
  const glass = createGlassMesh('fresnel', 32);
  glass.updateMatrixWorld();
  const ray = new Raycaster(new Vector3(0, 0, 3), new Vector3(0, 0, -1));
  expect(glass.scale.toArray()).toEqual([1.12, 1.12, 1.12]);
  expect(ray.intersectObject(glass)).toHaveLength(0);
  glass.geometry.dispose();
  glass.material.dispose();
});

it('shows glass in Lab and Studio when permitted by the quality preset', () => {
  for (const stage of ['lab', 'studio'] as const) {
    expect(glassShown(stage, EXHIBIT_PRESETS.low)).toBe(true);
    expect(glassShown(stage, { ...EXHIBIT_PRESETS.medium, glass: 'off' })).toBe(false);
  }
  for (const stage of [null, 'fields', 'exploded'] as const) expect(glassShown(stage, EXHIBIT_PRESETS.high)).toBe(false);
});

it('restores the transmission scale on leaving the globe', () => {
  const gl = { transmissionResolutionScale: 1 };
  const restore = applyTransmissionScale(gl, 0.5);
  expect(gl.transmissionResolutionScale).toBe(0.5);
  restore();
  expect(gl.transmissionResolutionScale).toBe(1);
});
