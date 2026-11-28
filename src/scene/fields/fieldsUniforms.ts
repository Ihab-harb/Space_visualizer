import { Vector3, type IUniform } from 'three';
import { MAGNETOPAUSE_FLARE } from '../../core/fields/magnetopause';
import { TAIL_SHELL, TAIL_STRETCH } from './fieldsLook';

/** Uniforms every Fields material shares, written once a frame by FieldsModel. */
export interface FieldsUniforms extends Record<string, IUniform> {
  /** The Fields view's eased progress: everything fades in with it. */
  uOpacity: IUniform<number>;
  /** Animation time in seconds; frozen at 0 under reduced motion. */
  uTime: IUniform<number>;
  /** Unit Sun direction in the body frame (it turns with the body's spin; the shaders apply it every frame). */
  uSunDirObj: IUniform<Vector3>;
  /** Magnetopause nose distance in body radii; 0 when there is none (no tail, no cut). */
  uNose: IUniform<number>;
  /** The renderer's pixel ratio (point sprite sizes are in CSS pixels). */
  uPixelRatio: IUniform<number>;
}

export function createFieldsUniforms(): FieldsUniforms {
  return { uOpacity: { value: 0 }, uTime: { value: 0 }, uSunDirObj: { value: new Vector3(1, 0, 0) }, uNose: { value: 0 }, uPixelRatio: { value: 1 } };
}

/**
 * The Sun-dependent part of the field, per vertex: the GLSL twins of `tailStretch` (fieldsGeometry) and
 * `insideMagnetopause` (core/fields/magnetopause). Keep them in step. The inside test is the radius rule rewritten without
 * the open tail's infinity: |p| <= nose x (1 / cos^2(angle / 2))^FLARE, with cos^2(angle / 2) = (1 + cos(angle)) / 2.
 */
export const FIELDS_SUN_GLSL = /* glsl */ `
uniform vec3 uSunDirObj;
uniform float uNose;
vec3 tailStretch(vec3 p, float shell) {
  if (uNose <= 0.0 || shell < ${TAIL_SHELL.toFixed(4)}) return p;
  float s = dot(p, uSunDirObj);
  if (s >= 0.0) return p;
  float w = smoothstep(0.0, 1.0, (length(p) - 1.0) / max(shell - 1.0, 1e-3));
  return p + uSunDirObj * (s * ${(TAIL_STRETCH - 1).toFixed(4)} * w);
}
float insideMagnetopause(vec3 p) {
  if (uNose <= 0.0) return 1.0;
  float r = length(p);
  float c = clamp(dot(p, uSunDirObj) / max(r, 1e-6), -1.0, 1.0);
  return pow(r / uNose, ${(1 / MAGNETOPAUSE_FLARE).toFixed(6)}) * (1.0 + c) * 0.5 <= 1.0 ? 1.0 : 0.0;
}
`;

/** Shared GLSL tail: log depth, then the renderer's tone mapping and colour space, as the other scene shaders do. */
export const FRAGMENT_OUTRO = /* glsl */ `
  #include <logdepthbuf_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
