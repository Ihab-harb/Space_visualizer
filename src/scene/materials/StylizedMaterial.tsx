import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Vector2, Vector3, type ShaderMaterial } from 'three';
import { apply, transpose } from '../../core/math/mat3';
import { useStage } from '../../state/exhibitStage';
import { STUDIO_LIGHTS, studioLightDirs } from '../exhibit/staging';
import type { Body } from '../../core/catalog/schema';
import { useFrameState } from '../FrameStateContext';
import { useTieredTexture } from '../textures/useTieredTexture';
import { FRAG_OUTRO, FRAG_OUTRO_NO_TONEMAP, RING_SHADOW } from './chunks';
import { createBodyMaterial } from './createBodyMaterial';
import { EXHIBIT_LOOK } from './illustrative';
import { ringRadii, ringsVisible } from './rings';
import { useBodyUniforms } from './useBodyUniforms';

export const STYLIZED_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aColor;
varying vec3 vColor;
varying vec3 vUnit;
varying vec2 vUv;
varying vec2 vPlane;
void main() {
  vColor = aColor;
  vUnit = position;
  vUv = uv;
  vPlane = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;

export const STYLIZED_FRAGMENT = /* glsl */ `
varying vec3 vColor;
uniform float uStudio;
uniform vec3 uKeyDirObj;
uniform vec3 uFillDirObj;
uniform vec3 uRimDirObj;
${RING_SHADOW}
void main() {
  vec3 p = surfacePoint(vUnit);
  vec3 geometric = surfaceNormal(normalize(vUnit));
  vec3 facet = normalize(cross(dFdx(p), dFdy(p)));
  if (dot(facet, geometric) < 0.0) facet = -facet;
  vec3 viewDir = normalize(uCamObj - p);
  vec3 color;
  if (uStudio > 0.5) {
    float key = max(dot(facet, uKeyDirObj), 0.0) * ${STUDIO_LIGHTS.key.intensity.toFixed(2)};
    float fill = max(dot(facet, uFillDirObj), 0.0) * ${STUDIO_LIGHTS.fill.intensity.toFixed(2)};
    float rim = max(dot(facet, uRimDirObj), 0.0) * ${STUDIO_LIGHTS.rim.intensity.toFixed(2)};
    color = vColor * (key + fill + rim) + cinematicFill(vColor, facet, viewDir);
  } else {
    float diffuse = max(dot(facet, uSunDirObj), 0.0);
    float limb = 1.0 - clamp(dot(geometric, viewDir), 0.0, 1.0);
    float sunAngle = dot(geometric, uSunDirObj);
    float rim = ${EXHIBIT_LOOK.rimStrength.toFixed(3)} * pow(limb, ${EXHIBIT_LOOK.rimPower.toFixed(1)}) * max(sunAngle + ${EXHIBIT_LOOK.rimSunOffset.toFixed(3)}, 0.0);
    vec3 direct = vColor * (diffuse + rim) * eclipseLight(p) * ringTransmission(p) * uSunIntensity;
    color = direct + cinematicFill(vColor, facet, viewDir) + featureLight(vColor, vUnit, facet, sunAngle);
  }
  gl_FragColor = vec4(color, 1.0);
  ${FRAG_OUTRO}
}`;

export const STYLIZED_SUN_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor * 2.2, 1.0);
  ${FRAG_OUTRO_NO_TONEMAP}
}`;

export function createStylizedMaterial(kind: 'lit' | 'sun'): ShaderMaterial {
  if (kind === 'sun') {
    return createBodyMaterial({ vertex: STYLIZED_VERTEX, fragment: STYLIZED_SUN_FRAGMENT, toneMapped: false, unlit: true });
  }
  return createBodyMaterial({
    vertex: STYLIZED_VERTEX, fragment: STYLIZED_FRAGMENT,
    uniforms: {
      uRingMap: { value: null }, uHasRings: { value: 0 }, uRingRadii: { value: new Vector2() },
      uStudio: { value: 0 }, uKeyDirObj: { value: new Vector3() },
      uFillDirObj: { value: new Vector3() }, uRimDirObj: { value: new Vector3() },
    },
  });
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

export function StylizedMaterial({ body, bodies }: { body: Body; bodies: readonly Body[] }) {
  const kind = body.category === 'star' ? 'sun' : 'lit';
  const material = useMemo(() => createStylizedMaterial(kind), [kind]);
  useEffect(() => () => material.dispose(), [material]);
  useBodyUniforms(body, [material], bodies);
  useStudioUniforms(material, body);
  const rings = useTieredTexture(body.imagery?.rings?.texture, { maxTier: '2k', srgb: true, mipmaps: false });
  const radii = ringRadii(body);
  const frame = useFrameState();
  useFrame(() => {
    if (kind === 'sun') return;
    material.uniforms.uRingMap!.value = rings;
    material.uniforms.uHasRings!.value = rings && radii && ringsVisible(body.id, frame.explore) ? 1 : 0;
    if (radii) material.uniforms.uRingRadii!.value.set(radii.inner, radii.outer);
  });
  return <primitive object={material} attach="material" />;
}
