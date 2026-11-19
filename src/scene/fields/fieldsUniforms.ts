import { Vector3, type IUniform } from 'three';

/** Uniforms every Fields material shares, written once a frame by FieldsModel. */
export interface FieldsUniforms extends Record<string, IUniform> {
  /** The Fields view's eased progress: everything fades in with it. */
  uOpacity: IUniform<number>;
  /** Animation time in seconds; frozen at 0 under reduced motion. */
  uTime: IUniform<number>;
  /** Unit Sun direction in the body frame. */
  uSunDirObj: IUniform<Vector3>;
  /** The renderer's pixel ratio (point sprite sizes are in CSS pixels). */
  uPixelRatio: IUniform<number>;
}

export function createFieldsUniforms(): FieldsUniforms {
  return { uOpacity: { value: 0 }, uTime: { value: 0 }, uSunDirObj: { value: new Vector3(1, 0, 0) }, uPixelRatio: { value: 1 } };
}

/** Shared GLSL tail: log depth, then the renderer's tone mapping and colour space, as the other scene shaders do. */
export const FRAGMENT_OUTRO = /* glsl */ `
  #include <logdepthbuf_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
