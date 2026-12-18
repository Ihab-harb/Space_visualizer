import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { DoubleSide, RingGeometry, Vector2, type Mesh } from 'three';
import type { Body } from '../../core/catalog/schema';
import { STUDIO_LIGHTS } from '../exhibit/staging';
import { useTieredTexture } from '../textures/useTieredTexture';
import { FRAG_OUTRO } from './chunks';
import { createBodyMaterial } from './createBodyMaterial';
import { RING_UNLIT_SCALE, STUDIO_RING_CEILING } from './illustrative';
import { RING_MAX_SAMPLES, RING_TEXTURE_OPTIONS, MIN_RING_MU, ringRadii, ringsVisible } from './rings';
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
// Profile alpha is 1 - exp(-tau). Correct each covered texel before averaging across gaps.
float slantOpacity(float alpha, float mu) {
  return 1.0 - pow(1.0 - alpha, 1.0 / max(mu, ${MIN_RING_MU.toFixed(4)}));
}
vec4 ringProfile(float x, float mu, out float opacity) {
  int width = textureSize(uRingMap, 0).x;
  float footprint = fwidth(x) * float(width);
  // Initialize both outputs before branching. Pixels outside the profile stay transparent.
  vec4 ring = vec4(0.0);
  opacity = 0.0;
  if (footprint <= 1.0) {
    if (x >= 0.0 && x <= 1.0) {
      float edge = 0.5 / float(width);
      ring = textureLod(uRingMap, vec2(clamp(x, edge, 1.0 - edge), 0.5), 0.0);
      opacity = slantOpacity(ring.a, mu);
    }
  } else {
    // Integrate each texel's overlap with the pixel. Divide by the entire footprint,
    // including the empty space beyond the ring edges, even in edge-on views.
    float centre = x * float(width);
    float left = max(0.0, centre - 0.5 * footprint);
    float right = min(float(width), centre + 0.5 * footprint);
    vec4 sum = vec4(0.0);
    // Mirrors ringSampleStep. Samples sit on a fixed grid of the profile, so they do not slide as the ring moves.
    int stride = max(1, int(ceil(footprint / ${RING_MAX_SAMPLES.toFixed(1)})));
    for (int i = (int(left) / stride) * stride; i < int(ceil(right)); i += stride) {
      float coverage = min(right, float(i + stride)) - max(left, float(i));
      vec4 sampleRing = texelFetch(uRingMap, ivec2(min(i + stride / 2, width - 1), 0), 0);
      if (sampleRing.a == 0.0) continue;
      float weight = coverage * slantOpacity(sampleRing.a, mu);
      sum += sampleRing * weight;
      opacity += weight;
    }
    ring = sum / max(opacity, 1e-6);
    opacity /= footprint;
  }
  return ring;
}
void main() {
  float r = length(vPlane);
  float x = (r - uRingRadii.x) / max(uRingRadii.y - uRingRadii.x, 1e-6);
  vec3 p = vec3(vPlane, 0.0);
  vec3 v = normalize(uCamObj - p);
  float opacity;
  vec4 ring = ringProfile(x, abs(v.z), opacity);
  if (opacity < 0.001) discard;
  float direct;
  if (uStudio > 0.5) {
    direct = ringLight(uKeyDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.key.intensity.toFixed(2)}
           + ringLight(uFillDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.fill.intensity.toFixed(2)}
           + ringLight(uRimDirObj, p, v, ring.a) * ${STUDIO_LIGHTS.rim.intensity.toFixed(2)};
    direct = ${STUDIO_RING_CEILING.toFixed(2)} * (1.0 - exp(-direct / ${STUDIO_RING_CEILING.toFixed(2)}));
  } else {
    direct = ringLight(uSunDirObj, p, v, ring.a) * uSunIntensity * eclipseFactor(p);
  }
  vec3 color = ring.rgb * direct + ring.rgb * 0.01 * uFill;
  gl_FragColor = vec4(color, opacity);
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
  // The shader integrates the full-resolution radial profile over each pixel.
  const texture = useTieredTexture(body.imagery?.rings?.texture, RING_TEXTURE_OPTIONS);
  // Leave room for pixels straddling an edge, especially the narrow outer ring of Uranus.
  const geometry = useMemo(() => {
    const margin = (radii.outer - radii.inner) * 0.05;
    return new RingGeometry(Math.max(0, radii.inner - margin), radii.outer + margin, 256, 1);
  }, [radii.inner, radii.outer]);
  const material = useMemo(() => createRingMaterial(radii.inner, radii.outer), [radii.inner, radii.outer]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  material.uniforms.uRingMap!.value = texture;
  useBodyUniforms(body, [material], bodies, geometry.parameters.outerRadius);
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

