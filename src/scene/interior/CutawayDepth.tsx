import { useEffect, useMemo } from 'react';
import { MeshDepthMaterial, type IUniform } from 'three';
import { SURFACE_POINT } from '../materials/chunks';
import { FACE_RANGE, INTERIOR_CLIP, INTERIOR_RADIUS, INTERIOR_VERTEX_POSITION, type InteriorPart } from './interiorMaterial';

type ShadowPart = 'body' | InteriorPart;

/** Preserve Three's shadow projection and depth encoding. Add only the cut geometry's coverage test. */
export function createCutawayDepth(part: ShadowPart, uniforms: Record<string, IUniform>) {
  const depth = new MeshDepthMaterial();
  const outer = part === 'body';
  const varying = outer ? 'varying vec3 vUnit;' : 'varying vec3 vBody;';
  const vertexHeader = outer ? varying : varying + '\nuniform mat4 uLocal;';
  const setPoint = outer ? 'vUnit = position;' : INTERIOR_VERTEX_POSITION;
  let fragmentHeader: string;
  let discard: string;
  if (outer) {
    fragmentHeader = `uniform vec4 uClip; uniform float uFlattening;\n${SURFACE_POINT}`;
    discard = 'if (dot(uClip.xyz, surfacePoint(vUnit)) > uClip.w) discard;';
  } else if (part === 'face') {
    fragmentHeader = `uniform vec2 uRange; uniform float uFlattening; uniform float uEquatorialRatio;\n${INTERIOR_RADIUS}`;
    discard = `vec3 p = vBody;\n${FACE_RANGE}`;
  } else {
    fragmentHeader = `uniform float uClipOn; uniform vec3 uPlane; uniform float uPlaneOffset;\n${INTERIOR_CLIP}`;
    discard = 'if (clipped(vBody)) discard;';
  }
  depth.customProgramCacheKey = () => 'exhibit-depth-' + (part === 'hollow' ? 'shell' : part);
  depth.onBeforeCompile = shader => {
    // Keep references to the live colour uniforms so changes of plane, radius, lift and view reach the same frame.
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = vertexHeader + '\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + setPoint);
    shader.fragmentShader = varying + '\n' + fragmentHeader + '\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + discard);
  };
  return depth;
}

export function CutawayDepth({ part, uniforms }: { part: ShadowPart; uniforms: Record<string, IUniform> }) {
  const depth = useMemo(() => createCutawayDepth(part, uniforms), [part, uniforms]);
  useEffect(() => () => depth.dispose(), [depth]);
  return <primitive object={depth} attach="customDepthMaterial" />;
}
