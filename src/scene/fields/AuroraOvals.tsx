import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial } from 'three';
import type { Vec3 } from '../../core/math/vec3';
import { auroraSoftEdge, buildAuroraBand } from './fieldsGeometry';
import { AURORA_GAIN, AURORA_STEPS, SHIMMER, type AuroraBand } from './fieldsLook';
import { FRAGMENT_OUTRO, type FieldsUniforms } from './fieldsUniforms';

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aAcross;
attribute float aAlong;
varying float vAcross;
varying float vAlong;
void main() {
  vAcross = aAcross;
  vAlong = aAlong;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCore;
uniform vec3 uFringe;
uniform float uSoft;
uniform float uTime;
uniform float uOpacity;
varying float vAcross;
varying float vAlong;
void main() {
  float a = abs(vAcross);
  // Full across the band, a soft glow out to uSoft beyond its edges.
  float profile = a <= 1.0 ? 1.0 - 0.3 * smoothstep(0.2, 1.0, a) : 0.7 * (1.0 - smoothstep(1.0, max(uSoft, 1.001), a));
  // A slow shimmer along the oval (drifting waves of uneven length). uTime is wall-clock time: it runs while the
  // simulation is paused and freezes only under reduced motion.
  float s = uTime * ${SHIMMER.speed.toFixed(3)};
  float x = vAlong * 6.2831853;
  float w = 0.5 + 0.25 * sin(x * 5.0 + s) + 0.25 * sin(x * 13.0 - s * 1.6 + vAcross * 0.8);
  float shimmer = 1.0 - ${SHIMMER.depth.toFixed(3)} + ${SHIMMER.depth.toFixed(3)} * w;
  vec3 colour = mix(uCore, uFringe, smoothstep(0.55, 1.25, a));
  gl_FragColor = vec4(colour * (profile * shimmer * ${AURORA_GAIN.toFixed(3)}), clamp(uOpacity, 0.0, 1.0));
  ${FRAGMENT_OUTRO}
}`;

function ovalGeometry(axis: Vec3, band: AuroraBand, hemisphere: 1 | -1, flattening: number): BufferGeometry {
  const m = buildAuroraBand(axis, band, hemisphere, flattening, AURORA_STEPS);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(m.positions, 3));
  g.setAttribute('aAcross', new Float32BufferAttribute(m.across, 1));
  g.setAttribute('aAlong', new Float32BufferAttribute(m.along, 1));
  g.setIndex(m.index);
  return g;
}

/** Two soft emissive ovals around the magnetic poles, lifted 1 % off the flattened surface, with a slow shimmer. */
export function AuroraOvals({ axis, band, flattening, look, shared }: { axis: Vec3; band: AuroraBand; flattening: number; look: { core: string; fringe: string }; shared: FieldsUniforms }) {
  const geometries = useMemo(() => [ovalGeometry(axis, band, 1, flattening), ovalGeometry(axis, band, -1, flattening)], [axis, band, flattening]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...shared, uCore: { value: new Color() }, uFringe: { value: new Color() }, uSoft: { value: 1 } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    [shared],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    (material.uniforms.uCore!.value as Color).set(look.core);
    (material.uniforms.uFringe!.value as Color).set(look.fringe);
    material.uniforms.uSoft!.value = auroraSoftEdge(band);
  }, [material, look.core, look.fringe, band]);

  return (
    <>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} frustumCulled={false} renderOrder={1} raycast={() => undefined} />
      ))}
    </>
  );
}
