import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { DoubleSide, RingGeometry, Vector2, type Mesh } from 'three';
import type { Body } from '../../core/catalog/schema';
import { STUDIO_LIGHTS } from '../exhibit/staging';
import { useTieredTexture } from '../textures/useTieredTexture';
import { FRAG_OUTRO } from './chunks';
import { createBodyMaterial } from './createBodyMaterial';
import { RING_UNLIT_SCALE } from './illustrative';
import { ringRadii, ringsVisible } from './rings';
import { useFrameState } from '../FrameStateContext';
import { useBodyUniforms } from './useBodyUniforms';
import { createStudioUniforms, STUDIO_GLSL, useStudioUniforms } from './useStudioUniforms';

const FRAGMENT = /* glsl */ `
uniform sampler2D uRingMap;
uniform vec2 uRingRadii;
${STUDIO_GLSL}
// One incoming light, evaluated in the equatorial frame of the drawn ring.
float ringLight(vec3 lightDir, vec3 p, vec3 v, float alpha) {
  float mu0 = abs(lightDir.z);
  float mu = max(abs(v.z), 1e-3);
  bool litFace = lightDir.z * v.z >= 0.0;
  // Lit face: Lommel-Seeliger. Unlit face: light diffusing through the layer, peaking at medium optical depth.
  float reflected = 2.0 * mu0 / max(mu0 + mu, 1e-3);
  float transmitted = ${RING_UNLIT_SCALE.toFixed(4)} * 4.0 * alpha * (1.0 - alpha) * mu0 / max(mu0 + mu, 1e-3);
  float brightness = litFace ? reflected : transmitted;
  float forward = pow(max(dot(-lightDir, v), 0.0), 12.0) * (1.0 - alpha) * 1.5;
  return rayHitsEllipsoid(p, lightDir, uFlattening) ? 0.0 : brightness + forward;
}
void main() {
  float r = length(vPlane);
  float x = (r - uRingRadii.x) / max(uRingRadii.y - uRingRadii.x, 1e-6);
  if (x < 0.0 || x > 1.0) discard;
  vec4 ring = texture2D(uRingMap, vec2(clamp(x, 0.0005, 0.9995), 0.5));
  if (ring.a < 0.004) discard;
  vec3 p = vec3(vPlane, 0.0);
  vec3 v = normalize(uCamObj - p);
  float direct;
  if (uStudio > 0.5) {
    direct = ringLight(uKeyDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.key.intensity.toFixed(2)}
           + ringLight(uFillDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.fill.intensity.toFixed(2)}
           + ringLight(uRimDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.rim.intensity.toFixed(2)};
  } else {
    direct = ringLight(uSunDirObj, p, v, ring.a) * uSunIntensity;
  }
  vec3 color = ring.rgb * direct + ring.rgb * 0.01 * uFill;
  gl_FragColor = vec4(color, ring.a);
  ${FRAG_OUTRO}
}`;

export function createRingMaterial(inner: number, outer: number) {
  return createBodyMaterial({
    fragment: FRAGMENT,
    uniforms: { uRingMap: { value: null }, uRingRadii: { value: new Vector2(inner, outer) }, ...createStudioUniforms() },
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
  });
}

export function RingShell({ body, bodies }: { body: Body; bodies: readonly Body[] }) {
  const radii = ringRadii(body)!;
  // No mipmaps: the fragment samples after a discard (ledger ruling).
  const texture = useTieredTexture(body.imagery?.rings?.texture, { maxTier: '2k', srgb: true, mipmaps: false });
  const geometry = useMemo(() => new RingGeometry(radii.inner, radii.outer, 256, 1), [radii.inner, radii.outer]);
  const material = useMemo(() => createRingMaterial(radii.inner, radii.outer), [radii.inner, radii.outer]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  material.uniforms.uRingMap!.value = texture;
  useBodyUniforms(body, [material], bodies);
  useStudioUniforms(material, body);
  // Hidden while its own body is opened in Explore, so the rings never cross the cut (spec §6).
  const frame = useFrameState();
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (mesh.current) mesh.current.visible = ringsVisible(body.id, frame.explore);
  });
  if (!texture) return null;
  return <mesh ref={mesh} geometry={geometry} material={material} raycast={() => null} renderOrder={3} />;
}

