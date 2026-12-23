import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackSide, Color, DirectionalLight, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry,
  Vector3, type WebGLRenderer,
} from 'three';
import type { Body, CraftModel as ModelRef } from '../../core/catalog/schema';
import { length, normalize, scale, sub, ZERO, type Vec3 } from '../../core/math/vec3';
import { facingMatrix } from '../../core/spacecraft/facing';
import { EXHIBIT_PRESETS } from '../../render/quality';
import { useRenderStore } from '../../state/renderStore';
import { useSpacecraft } from '../../state/spacecraftStore';
import { applyShadowSize } from '../exhibit/shadow';
import { useFrameState } from '../FrameStateContext';
import { eclipseLight } from '../materials/eclipseMath';
import { createOccluderBuffer, pickOccluders } from '../materials/useBodyUniforms';
import { writeMatrix4 } from '../threeMath';
import { CRAFT_LOOK } from './craftLook';
import { loadCraftModel } from './loadCraftModel';

/** What the metal parts mirror: a dark sky, and a soft light round the Sun, which stands at +Z. Illustrative. */
function mirroredSky(gl: WebGLRenderer) {
  const scene = new Scene();
  const geometry = new SphereGeometry(10, 32, 16);
  const material = new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; void main() {
      float toSun = normalize(vDir).z;
      gl_FragColor = vec4(vec3(${CRAFT_LOOK.skyDark}) + vec3(1.0, 0.97, 0.92) * ${CRAFT_LOOK.skySun} * smoothstep(0.55, 1.0, toSun) + vec3(0.6, 0.75, 1.0) * ${CRAFT_LOOK.skyBack} * smoothstep(0.2, -1.0, toSun), 1.0);
    }`,
  });
  scene.add(new Mesh(geometry, material));
  const generator = new PMREMGenerator(gl);
  const target = generator.fromScene(scene, 0.03, 0.1, 100);
  generator.dispose();
  geometry.dispose();
  material.dispose();
  return target;
}

/** NASA's model of a spacecraft, at real size, lit by the Sun. The parent group stands at the spacecraft and hides it until it is near. */
export function CraftModel({ id, model, bodies, onReady }: { id: string; model: ModelRef; bodies: readonly Body[]; onReady: (ready: boolean) => void }) {
  const frame = useFrameState();
  const gl = useThree(s => s.gl);
  const level = useRenderStore(s => s.level);
  const [source, setSource] = useState<Group | null>(null);
  const group = useRef<Group>(null);
  const occluders = useMemo(() => createOccluderBuffer(), []);
  const radiusKm = model.radiusM / 1000;

  useEffect(() => {
    let current = true;
    const { reportModel } = useSpacecraft.getState();
    reportModel(id, 'loading');
    loadCraftModel(model.file).then(
      scene => { if (current) { setSource(scene); reportModel(id, 'ready'); } },
      () => { if (current) reportModel(id, 'error'); },
    );
    return () => {
      current = false;
      // Gone before the model came: there is nothing to say about it any more.
      if (useSpacecraft.getState().models[id] === 'loading') reportModel(id, undefined);
    };
  }, [id, model.file]);

  const drawn = useMemo(() => {
    if (!source) return null;
    const sky = mirroredSky(gl);
    // Materials of its own: the Voyagers share a file, and each mirrors its own sky.
    const materials = new Map<unknown, MeshStandardMaterial>();
    const scene = source.clone(true);
    scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      let material = materials.get(object.material);
      if (!material) {
        material = (object.material as MeshStandardMaterial).clone();
        material.envMap = sky.texture;
        material.envMapIntensity = 1;
        materials.set(object.material, material);
      }
      object.material = material;
      object.castShadow = object.receiveShadow = true;
    });
    // The loader numbers parts that share a name.
    const { part } = model.released ?? {};
    const leaving = part ? scene.children.filter(o => o.name.startsWith(part)) : [];
    return { scene, leaving, materials: [...materials.values()], sky };
  }, [source, gl, model.released]);
  useEffect(() => {
    onReady(drawn !== null);
    return () => { onReady(false); drawn?.sky.dispose(); drawn?.materials.forEach(m => m.dispose()); };
  }, [drawn, onReady]);

  const sun = useMemo(() => {
    const light = new DirectionalLight(0xffffff, CRAFT_LOOK.sun);
    const { camera } = light.shadow;
    camera.left = camera.bottom = -radiusKm;
    camera.right = camera.top = radiusKm;
    camera.near = radiusKm;
    camera.far = 5 * radiusKm;
    light.shadow.bias = CRAFT_LOOK.shadowBias;
    light.shadow.normalBias = CRAFT_LOOK.shadowNormalBiasM / 1000;
    return light;
  }, [radiusKm]);
  useEffect(() => () => sun.dispose(), [sun]);
  const scratch = useMemo(() => ({ turn: new Matrix4(), euler: new Euler(), color: new Color(), dir: new Vector3() }), []);

  useFrame(() => {
    const at = frame.bodyPositionsKm.get(id);
    if (!at || !drawn || !group.current) return;
    const target = (model.facing === 'earth' && frame.bodyPositionsKm.get('earth')) || ZERO;
    group.current.quaternion.setFromRotationMatrix(writeMatrix4(facingMatrix(at, target), scratch.turn));
    const toSun: Vec3 = normalize(sub(ZERO, at));
    sun.position.set(...scale(toSun, 3 * radiusKm));
    const mapSize = EXHIBIT_PRESETS[level].shadowMapSize;
    sun.castShadow = mapSize > 0;
    applyShadowSize(sun, mapSize);
    // In a planet's shadow the Sun's light goes out.
    const shade = eclipseLight(ZERO, sub(ZERO, at), 695700, pickOccluders(id, bodies, frame.bodyPositionsKm, ZERO, frame.bodyUnknown, 4, occluders)
      .map(o => ({ posTrue: sub(o.posKm, at), radiusTrue: o.radiusKm, atmosphere: o.atmosphere })));
    sun.color.setRGB(...shade);
    const lit = length(shade) / Math.sqrt(3);
    // The mirrored sky turns with the Sun.
    scratch.euler.setFromRotationMatrix(writeMatrix4(facingMatrix(ZERO, toSun), scratch.turn));
    for (const material of drawn.materials) {
      material.envMapRotation.copy(scratch.euler);
      material.envMapIntensity = CRAFT_LOOK.ambient + (1 - CRAFT_LOOK.ambient) * lit;
    }
    for (const part of drawn.leaving) part.visible = frame.jdTdb < model.released!.jdTdb;
  });

  return <>
    <primitive object={sun} />
    <primitive object={sun.target} />
    <group ref={group} scale={0.001}>{drawn && <primitive object={drawn.scene} />}</group>
  </>;
}
