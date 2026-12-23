import { Mesh, MeshPhysicalMaterial, SphereGeometry, type MeshPhysicalMaterialParameters } from 'three';
import type { ExhibitPreset } from '../../render/quality';
import type { Stage } from '../../state/exhibitStage';
import { STAGE_SIZES } from './staging';

type Glass = Exclude<ExhibitPreset['glass'], 'off'>;

export function glassMaterialParams(glass: Glass): MeshPhysicalMaterialParameters {
  return glass === 'refract'
    // Keep the room's light panels below the streak threshold and let depth of field focus on the model.
    ? { transmission: 1, ior: 1.45, thickness: 0.025, roughness: 0.05, specularIntensity: 0.055,
        metalness: 0, transparent: false, depthWrite: false }
    : { transparent: true, transmission: 0, opacity: 0.18, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false };
}

export function createGlassMesh(glass: Glass, segments: number) {
  const material = new MeshPhysicalMaterial(glassMaterialParams(glass));
  if (glass === 'fresnel') {
    // Keep the front clear for landmarks and reveal the room reflections toward the grazing angle.
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
        'diffuseColor.a *= 0.12 + 0.88 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);\n#include <opaque_fragment>');
    };
  }
  const mesh = new Mesh(new SphereGeometry(1, segments, segments / 2), material);
  mesh.scale.setScalar(STAGE_SIZES.globeRadius);
  mesh.name = 'Exhibit glass globe';
  mesh.raycast = () => undefined;
  return mesh;
}

export function glassShown(stage: Stage | null, preset: ExhibitPreset) {
  return (stage === 'lab' || stage === 'studio') && preset.glass !== 'off';
}

export function applyTransmissionScale(gl: { transmissionResolutionScale: number }, scale: number) {
  const previous = gl.transmissionResolutionScale;
  gl.transmissionResolutionScale = scale;
  return () => { gl.transmissionResolutionScale = previous; };
}
