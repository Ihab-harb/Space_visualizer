import { BackSide, Color } from 'three';
import { BACKDROP } from './staging';

const uniforms = { uTop: { value: new Color(BACKDROP.top) }, uBottom: { value: new Color(BACKDROP.bottom) } };
// Use the vertical screen coordinate so the gradient remains upright while the camera turns.
const vertex = `
varying vec2 vClipYW;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vClipYW = gl_Position.yw;
}`;
const fragment = `
varying vec2 vClipYW;
uniform vec3 uTop;
uniform vec3 uBottom;
void main() {
  float height = 0.5 + 0.5 * vClipYW.x / vClipYW.y;
  gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(0.0, 1.0, height)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function StudioBackdrop() {
  return <mesh name="Exhibit backdrop" renderOrder={-1000} frustumCulled={false} raycast={() => null}>
    <sphereGeometry args={[1, 40, 24]} />
    <shaderMaterial side={BackSide} depthTest={false} depthWrite={false}
      uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} />
  </mesh>;
}
