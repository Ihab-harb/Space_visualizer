import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial } from 'three';
import { LINE_LOOK } from './fieldsLook';
import { FIELDS_SUN_GLSL, FRAGMENT_OUTRO, type FieldsUniforms } from './fieldsUniforms';

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
${FIELDS_SUN_GLSL}
uniform float uExtent;
attribute float aShell;
varying float vOut;
varying vec3 vBody;
void main() {
  vec3 p = tailStretch(position, aShell);
  vBody = p;
  // 0 at the surface, 1 at the outermost drawn shell and beyond (positions are in body radii).
  vOut = sqrt(clamp((length(p) - 1.0) / max(uExtent - 1.0, 1e-3), 0.0, 1.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${FIELDS_SUN_GLSL}
uniform vec3 uInnerColor;
uniform vec3 uOuterColor;
uniform float uInner;
uniform float uOpacity;
varying float vOut;
varying vec3 vBody;
void main() {
  // Nothing beyond the magnetopause.
  if (insideMagnetopause(vBody) < 0.5) discard;
  float glow = mix(uInner, ${LINE_LOOK.outer.toFixed(3)}, vOut);
  gl_FragColor = vec4(mix(uInnerColor, uOuterColor, vOut) * glow, clamp(uOpacity, 0.0, 1.0));
  ${FRAGMENT_OUTRO}
}`;

/** The line colours (illustrative): the body's colour, more saturated, near the planet; tinted cool outward. */
export function lineColours(bodyColour: string): { inner: Color; outer: Color } {
  const body = new Color(bodyColour);
  const hsl = body.getHSL({ h: 0, s: 0, l: 0 });
  const inner = new Color().setHSL(hsl.h, Math.max(hsl.s, LINE_LOOK.innerSaturation), hsl.l);
  return { inner, outer: body.clone().lerp(new Color(LINE_LOOK.coolTint), LINE_LOOK.tintMix) };
}

/** Inner brightness for a field framed out to `extent` body radii (see LINE_LOOK.densityShell). */
export function innerBrightness(extent: number): number {
  const scale = Math.sqrt(LINE_LOOK.densityShell / Math.max(extent, 1));
  return LINE_LOOK.inner * Math.min(1, Math.max(LINE_LOOK.densityFloor, scale));
}

/**
 * All field lines as one LineSegments with a soft additive glow. `segments` are pairs in body radii, before the Sun is
 * applied; the shader stretches the tail and cuts at the magnetopause for the current Sun each frame.
 */
export function FieldLines({ segments, extent, colour, shared }: { segments: { positions: Float32Array; shells: Float32Array }; extent: number; colour: string; shared: FieldsUniforms }) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(segments.positions, 3));
    g.setAttribute('aShell', new Float32BufferAttribute(segments.shells, 1));
    return g;
  }, [segments]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...shared, uExtent: { value: 1 }, uInner: { value: LINE_LOOK.inner }, uInnerColor: { value: new Color() }, uOuterColor: { value: new Color() } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [shared],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    const { inner, outer } = lineColours(colour);
    material.uniforms.uExtent!.value = extent;
    material.uniforms.uInner!.value = innerBrightness(extent);
    (material.uniforms.uInnerColor!.value as Color).copy(inner);
    (material.uniforms.uOuterColor!.value as Color).copy(outer);
  }, [material, extent, colour]);

  return <lineSegments geometry={geometry} material={material} frustumCulled={false} renderOrder={3} raycast={() => undefined} />;
}
