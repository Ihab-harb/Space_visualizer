import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, Vector3, type Mesh } from 'three';
import { buildMagnetopause } from './fieldsGeometry';
import { MAGNETOPAUSE_LOOK } from './fieldsLook';
import { FRAGMENT_OUTRO, type FieldsUniforms } from './fieldsUniforms';

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aTail;
varying vec3 vNormalView;
varying vec3 vToCamera;
varying float vTail;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalMatrix * normal;
  vToCamera = -mv.xyz;
  vTail = aTail;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uOpacity;
varying vec3 vNormalView;
varying vec3 vToCamera;
varying float vTail;
void main() {
  vec3 n = vNormalView / max(length(vNormalView), 1e-6);
  vec3 v = vToCamera / max(length(vToCamera), 1e-6);
  // Fresnel edge: faint face-on, brighter where the shell is seen edge-on.
  float edge = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), ${MAGNETOPAUSE_LOOK.rimPower.toFixed(3)});
  float a = ${MAGNETOPAUSE_LOOK.base.toFixed(4)} + ${MAGNETOPAUSE_LOOK.rim.toFixed(4)} * edge;
  // The open tail fades out well before the mesh ends.
  a *= 1.0 - smoothstep(0.35, 1.0, vTail);
  gl_FragColor = vec4(uColor * a, clamp(uOpacity, 0.0, 1.0));
  ${FRAGMENT_OUTRO}
}`;

const X = new Vector3(1, 0, 0);
/** After FieldsModel (-0.4) writes the Sun direction. */
const ORIENT_PRIORITY = -0.39;

/** The magnetopause: a translucent, Fresnel-edged shell whose nose (at the quoted distance) faces the Sun each frame. */
export function Magnetopause({ noseRadii, shared }: { noseRadii: number; shared: FieldsUniforms }) {
  const geometry = useMemo(() => {
    const m = buildMagnetopause(noseRadii, MAGNETOPAUSE_LOOK.around, MAGNETOPAUSE_LOOK.along);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(m.positions, 3));
    g.setAttribute('normal', new Float32BufferAttribute(m.normals, 3));
    g.setAttribute('aTail', new Float32BufferAttribute(m.tail, 1));
    g.setIndex(m.index);
    return g;
  }, [noseRadii]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...shared, uColor: { value: new Color(MAGNETOPAUSE_LOOK.color) } },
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

  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    mesh.current?.quaternion.setFromUnitVectors(X, shared.uSunDirObj.value);
  }, ORIENT_PRIORITY);

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} raycast={() => undefined} />;
}
