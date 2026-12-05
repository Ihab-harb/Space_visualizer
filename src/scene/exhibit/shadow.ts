import type { DirectionalLight } from 'three';
import type { ExhibitPreset } from '../../render/quality';
import { STAGE_SIZES } from './staging';

export function shadowFrustum(radiusKm: number) {
  return {
    halfSizeKm: STAGE_SIZES.shadowExtent * radiusKm,
    distanceKm: STAGE_SIZES.lightDistance * radiusKm,
    nearKm: STAGE_SIZES.shadowNear * radiusKm,
    farKm: STAGE_SIZES.shadowFar * radiusKm,
  };
}

export function applyShadowSize(light: DirectionalLight, size: ExhibitPreset['shadowMapSize']) {
  const shadow = light.shadow;
  if (shadow.mapSize.x === size && shadow.mapSize.y === size) return;
  shadow.map?.dispose();
  shadow.map = null;
  shadow.mapSize.set(size, size);
}

export function configureKeyShadow(light: DirectionalLight, radiusKm: number, size: ExhibitPreset['shadowMapSize']) {
  light.castShadow = size > 0;
  applyShadowSize(light, size);
  if (!size) return;
  const camera = light.shadow.camera;
  if (camera.right === STAGE_SIZES.shadowExtent * radiusKm && camera.near === STAGE_SIZES.shadowNear * radiusKm) return;
  const { halfSizeKm, nearKm, farKm } = shadowFrustum(radiusKm);
  camera.left = camera.bottom = -halfSizeKm;
  camera.right = camera.top = halfSizeKm;
  camera.near = nearKm;
  camera.far = farKm;
  camera.updateProjectionMatrix();
}
