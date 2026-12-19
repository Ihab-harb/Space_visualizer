import { Color, CustomBlending, ShaderMaterial, Vector3 } from 'three';
import { GAUSS_K, KEPLER_STEPS } from '../../core/populations/orbit';
import { AU_KM } from '../../core/units';

/** Shared by every group: one date, one camera, one dot size. */
export function createPopulationUniforms() {
  return { uDays: { value: 0 }, uCameraAu: { value: new Vector3() }, uSize: { value: 2 } };
}

/**
 * Mirrors populationPositionAu in core/populations/orbit.ts, which the unit tests check. `position` holds the semi-major axis,
 * eccentricity and mean anomaly, because three.js counts the points from the attribute of that name.
 */
const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 angles;
uniform float uDays;
uniform vec3 uCameraAu;
uniform float uSize;
void main() {
  float a = position.x;
  float e = position.y;
  float m = position.z + ${GAUSS_K} * pow(a, -1.5) * uDays;
  m -= PI2 * floor((m + PI) / PI2);
  float E = m + 0.85 * e * (m < 0.0 ? -1.0 : 1.0);
  for (int i = 0; i < ${KEPLER_STEPS}; i++) {
    float s = e * sin(E);
    float f = E - s - m;
    float slope = 1.0 - e * cos(E);
    E -= f / (slope - 0.5 * f * s / slope);
  }
  vec2 p = a * vec2(cos(E) - e, sqrt(1.0 - e * e) * sin(E));
  vec3 c = cos(angles);
  vec3 s = sin(angles);
  float u = p.x * c.z - p.y * s.z;
  float v = p.x * s.z + p.y * c.z;
  vec3 au = vec3(u * c.y - v * c.x * s.y, u * s.y + v * c.x * c.y, v * s.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4((au - uCameraAu) * ${AU_KM.toFixed(1)}, 1.0);
  gl_PointSize = uSize;
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float cover = 1.0 - smoothstep(0.55, 1.0, r);
  if (cover <= 0.0) discard;
  gl_FragColor = vec4(uColor, uOpacity * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPopulationMaterial(shared: ReturnType<typeof createPopulationUniforms>, color: string): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { ...shared, uColor: { value: new Color(color) }, uOpacity: { value: 0 } },
    // Blended, yet drawn with the opaque objects and before them (renderOrder), so planets and orbit lines stay on top.
    blending: CustomBlending,
    depthWrite: false,
  });
}

/**
 * Opacity of one group's dots. `coverage` is how many dots lie over an average pixel of the group's disc: a sparse group is
 * nearly solid, and a crowded one fades so that its density still reads instead of filling in. `depth` is the camera's distance
 * from the Sun over the group's: inside a group the dots fill the sky, so they step back behind the planet in view.
 */
export function dotOpacity(coverage: number, depth: number): number {
  return (0.85 / (1 + 2.2 * coverage)) * (0.2 + 0.8 * Math.min(1, depth) ** 2);
}
