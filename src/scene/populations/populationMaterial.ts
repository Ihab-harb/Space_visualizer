import { Color, CustomBlending, ShaderMaterial, Vector3 } from 'three';
import { GAUSS_K, KEPLER_STEPS } from '../../core/populations/orbit';
import { AU_KM } from '../../core/units';

/** Shared by every group: one camera, one dot size. The date is each group's own, because the comets change ellipses. */
export function createPopulationUniforms() {
  return { uCameraAu: { value: new Vector3() }, uSize: { value: 2 } };
}

/**
 * Mirrors populationPositionAu in core/populations/orbit.ts, which the unit tests check. `position` holds the semi-major axis,
 * perihelion distance and mean anomaly, because three.js counts the points from the attribute of that name.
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
  float q = position.y;
  float w = q / a;
  float e = 1.0 - w;
  float m = position.z + ${GAUSS_K} * pow(a, -1.5) * uDays;
  m -= PI2 * floor((m + PI) / PI2);
  float alpha = w / (4.0 * e + 0.5);
  float beta = 0.5 * abs(m) / (4.0 * e + 0.5);
  float z = pow(beta + sqrt(beta * beta + alpha * alpha * alpha), 1.0 / 3.0);
  float g = z - alpha / z;
  g -= 0.078 * g * g * g * g * g / (1.0 + e);
  float E = (m < 0.0 ? -1.0 : 1.0) * (abs(m) + e * (3.0 * g - 4.0 * g * g * g));
  for (int i = 0; i < ${KEPLER_STEPS}; i++) {
    float h = sin(0.5 * E);
    float x = E * E;
    float lessSine = abs(E) > 0.5 ? E - sin(E) : E * x / 6.0 * (1.0 - x / 20.0 * (1.0 - x / 42.0 * (1.0 - x / 72.0)));
    float f = w * E + e * lessSine - m;
    float slope = w + 2.0 * e * h * h;
    E -= f / (slope - 0.5 * f * e * sin(E) / slope);
  }
  float h = sin(0.5 * E);
  vec2 p = vec2(q - 2.0 * a * h * h, sqrt(q * (2.0 * a - q)) * sin(E));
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
    uniforms: { ...shared, uDays: { value: 0 }, uColor: { value: new Color(color) }, uOpacity: { value: 0 } },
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
