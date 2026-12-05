import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DirectionalLight, WebGLRenderTarget } from 'three';
import { expect, it, vi } from 'vitest';
import { applyShadowSize, configureKeyShadow, shadowFrustum } from './shadow';
import { EXHIBIT_PRESETS, exhibitPresetFor } from '../../render/quality';

it('uses the supported PCF shadow mode throughout the app', () => {
  expect(readFileSync('src/scene/SceneRoot.tsx', 'utf8')).toContain('shadows="percentage"');
  const deprecated = 'PCFSoft' + 'ShadowMap';
  const paths = readdirSync('src', { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map(entry => join(entry.parentPath, entry.name));
  expect(paths.filter(path => readFileSync(path, 'utf8').includes(deprecated))).toEqual([]);
});

it('sizes the shadow camera in the units of the drawn body', () => {
  const f = shadowFrustum(6378.1366);
  expect(f.halfSizeKm).toBeCloseTo(14031.90052, 6);
  expect(f.distanceKm).toBeCloseTo(38268.8196, 6);
  const key = new DirectionalLight();
  configureKeyShadow(key, 5, 1024);
  expect(key.castShadow).toBe(true);
  expect(key.shadow.camera).toMatchObject({ left: -11, right: 11, top: 11, bottom: -11, near: 5, far: 60 });
  configureKeyShadow(key, 5, 0);
  expect(key.castShadow).toBe(false);
});

it('disposes the old shadow target once when its size changes', () => {
  const key = new DirectionalLight();
  applyShadowSize(key, 2048);
  const target = new WebGLRenderTarget(2048, 2048);
  key.shadow.map = target;
  const dispose = vi.spyOn(target, 'dispose');
  applyShadowSize(key, 2048);
  expect(dispose).not.toHaveBeenCalled();
  applyShadowSize(key, 1024);
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(key.shadow.map).toBeNull();
  expect(key.shadow.mapSize.toArray()).toEqual([1024, 1024]);
});

it('uses the measured Medium ladder in order and only on Medium', () => {
  expect(EXHIBIT_PRESETS.medium).toEqual({ shadowMapSize: 1024, glass: 'fresnel', dof: 'off', transmissionScale: 0 });
  expect(exhibitPresetFor('medium', 1).shadowMapSize).toBe(512);
  expect(exhibitPresetFor('medium', 2)).toMatchObject({ shadowMapSize: 0, glass: 'fresnel' });
  expect(exhibitPresetFor('medium', 3)).toMatchObject({ shadowMapSize: 0, glass: 'off' });
  expect(exhibitPresetFor('high', 3)).toBe(EXHIBIT_PRESETS.high);
  expect(exhibitPresetFor('low', 3)).toBe(EXHIBIT_PRESETS.low);
});
