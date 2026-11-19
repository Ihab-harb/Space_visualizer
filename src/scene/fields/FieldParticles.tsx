import { useEffect, useLayoutEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DataTexture, Float32BufferAttribute, FloatType, NearestFilter, RGBAFormat, ShaderMaterial, Vector2 } from 'three';
import type { ParticleTracks } from './fieldsGeometry';
import { PARTICLE_LOOK, TRACK_POINTS } from './fieldsLook';
import { FIELDS_SUN_GLSL, FRAGMENT_OUTRO, type FieldsUniforms } from './fieldsUniforms';

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
${FIELDS_SUN_GLSL}
uniform sampler2D uTracks;
uniform vec2 uTrackSize;
uniform float uTime;
uniform float uPixelRatio;
uniform float uSize;
attribute vec3 aParticle;
varying float vFade;
vec4 trackPoint(float row, float i) {
  return texture2D(uTracks, vec2((i + 0.5) / uTrackSize.x, (row + 0.5) / uTrackSize.y));
}
void main() {
  // aParticle: track row, phase, cycles per second. Each track runs from a line's apex down to its foot.
  float t = fract(aParticle.y + uTime * aParticle.z);
  float x = t * (uTrackSize.x - 1.0);
  float i0 = floor(x);
  float i1 = min(i0 + 1.0, uTrackSize.x - 1.0);
  // The texture holds the track before the Sun is applied (w = its shell): stretch the tail, hide beyond the magnetopause.
  vec4 q = mix(trackPoint(aParticle.x, i0), trackPoint(aParticle.x, i1), x - i0);
  vec3 p = tailStretch(q.xyz, q.w);
  vFade = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.8, 1.0, t)) * insideMagnetopause(p);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = max(uSize * uPixelRatio, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - d * d);
  a *= a;
  gl_FragColor = vec4(uColor * a * vFade, clamp(uOpacity, 0.0, 1.0) * ${PARTICLE_LOOK.opacity.toFixed(3)});
  ${FRAGMENT_OUTRO}
}`;

/** A fixed pseudo-random phase in [0, 1) (golden-ratio sequence), so particles on neighbouring tracks do not line up. */
const jitter = (n: number) => (n * 0.6180339887) % 1;

/**
 * Small bright points flowing down the field lines toward the poles (illustrative speed). One Points draw: each point
 * reads its track from a float texture and moves along it with the shared time uniform (frozen under reduced motion).
 * The tracks are built once per body and quality level; the Sun's tail stretch and cut are applied in the shader.
 */
export function FieldParticles({ tracks, perTrack, shared }: { tracks: ParticleTracks; perTrack: number; shared: FieldsUniforms }) {
  const texture = useMemo(() => {
    const t = new DataTexture(tracks.data, TRACK_POINTS, Math.max(tracks.rows, 1), RGBAFormat, FloatType);
    t.minFilter = NearestFilter;
    t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }, [tracks]);
  useEffect(() => () => texture.dispose(), [texture]);

  const geometry = useMemo(() => {
    const count = tracks.rows * perTrack;
    const particle = new Float32Array(count * 3);
    for (let row = 0; row < tracks.rows; row++) {
      const rate = PARTICLE_LOOK.speed / Math.sqrt(Math.max(tracks.lengths[row] ?? 1, 0.25));
      for (let k = 0; k < perTrack; k++) {
        const i = (row * perTrack + k) * 3;
        particle[i] = row;
        particle[i + 1] = (k + jitter(row + 1)) / perTrack;
        particle[i + 2] = rate * (0.85 + 0.3 * jitter(row * perTrack + k + 7));
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aParticle', new Float32BufferAttribute(particle, 3));
    return g;
  }, [tracks, perTrack]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          ...shared,
          uTracks: { value: null },
          uTrackSize: { value: new Vector2(TRACK_POINTS, 1) },
          uSize: { value: PARTICLE_LOOK.sizePx },
          uColor: { value: new Color(PARTICLE_LOOK.color) },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [shared],
  );
  useEffect(() => () => material.dispose(), [material]);
  // A new body or quality level brings new tracks: swap the texture, never the material (no shader recompile). A layout
  // effect, so no frame draws the new geometry with the old texture.
  useLayoutEffect(() => {
    material.uniforms.uTracks!.value = texture;
    (material.uniforms.uTrackSize!.value as Vector2).set(TRACK_POINTS, Math.max(tracks.rows, 1));
  }, [material, texture, tracks.rows]);

  if (tracks.rows === 0 || perTrack === 0) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={4} raycast={() => undefined} />;
}
