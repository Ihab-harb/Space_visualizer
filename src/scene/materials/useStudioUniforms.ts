import { useFrame } from '@react-three/fiber';
import { Vector3, type ShaderMaterial } from 'three';
import type { Body } from '../../core/catalog/schema';
import { apply, transpose } from '../../core/math/mat3';
import { useStage } from '../../state/exhibitStage';
import { useFrameState } from '../FrameStateContext';
import { studioLightDirs } from '../exhibit/staging';

export const STUDIO_GLSL = /* glsl */ `
uniform float uStudio;
uniform vec3 uKeyDirObj;
uniform vec3 uFillDirObj;
uniform vec3 uRimDirObj;
`;

export function createStudioUniforms() {
  return {
    uStudio: { value: 0 },
    uKeyDirObj: { value: new Vector3() },
    uFillDirObj: { value: new Vector3() },
    uRimDirObj: { value: new Vector3() },
  };
}

export function useStudioUniforms(material: ShaderMaterial, body: Body) {
  const stage = useStage();
  const frame = useFrameState();
  useFrame(() => {
    if (!material.uniforms.uStudio) return; // The Sun stays emissive.
    const camera = frame.exploreCamera;
    const orientation = frame.bodyOrientation.get(body.id);
    const active = stage !== null && frame.explore?.bodyId === body.id;
    material.uniforms.uStudio.value = active && camera && orientation ? 1 : 0;
    if (!active || !camera || !orientation) return;
    const dirs = studioLightDirs(camera.toCameraWorld, camera.upWorld);
    const toObject = transpose(orientation);
    material.uniforms.uKeyDirObj!.value.set(...apply(toObject, dirs.key));
    material.uniforms.uFillDirObj!.value.set(...apply(toObject, dirs.fill));
    material.uniforms.uRimDirObj!.value.set(...apply(toObject, dirs.rim));
  });
}
