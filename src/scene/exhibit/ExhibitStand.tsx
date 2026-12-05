import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Group, Matrix4, SRGBColorSpace, Vector2, Vector3 } from 'three';
import type { Body } from '../../core/catalog/schema';
import { tdbToUtc } from '../../core/time/timescales';
import { useTimeStore } from '../../state/timeStore';
import { useExhibitStore } from '../../state/exhibitStore';
import { useFrameState } from '../FrameStateContext';
import { cutAmounts, drawnExtent } from '../interior/exploreFrame';
import { dateDial, drawDialFace, reliefDial, type DialFace } from './dialFace';
import { STAND_SIZES, standParts, standTop } from './standParts';
import { BlobShadow } from './BlobShadow';

const noPick = () => undefined;
const parts = standParts();
const profile = parts.pedestal.map(([r, h]) => new Vector2(r, h));
const dialSize = 512;

function StandDial({ title, k, angle, heightFrac }: {
  title: DialFace['title']; k: number | null; angle: number; heightFrac: number;
}) {
  const dial = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = dialSize;
    const ctx = canvas.getContext('2d');
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return { ctx, texture };
  }, []);
  // A single texture follows the clock across pause, reverse playback and large jumps.
  const last = useRef<{ jd?: number; day?: number; relief?: number | null }>({});
  useEffect(() => () => dial.texture.dispose(), [dial]);
  useFrame(() => {
    let face: DialFace;
    if (title === 'DATE') {
      const jd = useTimeStore.getState().jdTdb;
      if (last.current.jd === jd) return;
      last.current.jd = jd;
      const day = Math.floor(tdbToUtc(jd) + 0.5);
      if (last.current.day === day) return;
      last.current.day = day;
      face = dateDial(jd);
    } else {
      if (last.current.relief === k) return;
      last.current.relief = k;
      face = reliefDial(k);
    }
    if (dial.ctx) {
      drawDialFace(dial.ctx, face, dialSize);
      dial.texture.needsUpdate = true;
    }
  });
  const front = 0.758;
  return (
    <group position={[Math.sin(angle) * front, (heightFrac - 1) * STAND_SIZES.pedestalHeight, Math.cos(angle) * front]}
      rotation={[0, angle, 0]}>
      <group rotation={[-0.13, 0, 0]}>
        <mesh raycast={noPick} receiveShadow>
          <torusGeometry args={[0.203, 0.013, 8, 64]} />
          <meshStandardMaterial color="#a99a7c" roughness={0.35} metalness={0.75} />
        </mesh>
        <mesh raycast={noPick} position-z={0.004}>
          <circleGeometry args={[0.202, 64]} />
          <meshBasicMaterial map={dial.texture} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Mount in the scene's floating-origin frame, independently of the explored body's daily rotation. */
export function ExhibitStand({ body, blob }: { body: Body; blob: boolean }) {
  const frame = useFrameState();
  const modelReady = useExhibitStore(s => s.entries[body.id]?.status === 'ready');
  const group = useRef<Group>(null);
  const basis = useMemo(() => ({
    x: new Vector3(), up: new Vector3(), front: new Vector3(), centre: new Vector3(), rotation: new Matrix4(),
  }), []);
  useFrame(({ camera }) => {
    const object = group.current;
    if (!object) return;
    const ex = frame.explore;
    const centre = frame.bodyPositionsKm.get(body.id);
    const radius = frame.bodyRenderRadiusKm.get(body.id);
    object.visible = !!ex && ex.bodyId === body.id && !!centre && !!radius;
    if (!object.visible || !ex || !centre || !radius) return;
    const { x, up, front, rotation } = basis;
    basis.centre.set(centre[0] - frame.cameraPositionKm[0], centre[1] - frame.cameraPositionKm[1], centre[2] - frame.cameraPositionKm[2]);
    up.fromArray(ex.upWorld).normalize();
    front.copy(camera.position).sub(basis.centre);
    x.crossVectors(up, front);
    if (x.lengthSq() < 1e-12 * front.lengthSq() || front.lengthSq() === 0) {
      // At the pole, camera-right still supplies a stable dial orientation.
      x.setFromMatrixColumn(camera.matrixWorld, 0);
      x.addScaledVector(up, -x.dot(up));
    }
    x.normalize();
    front.crossVectors(x, up).normalize();
    object.quaternion.setFromRotationMatrix(rotation.makeBasis(x, up, front));
    const bottom = ex.view === 'exploded' ? drawnExtent(ex.drawn, ex.offsets, cutAmounts(ex.view, ex.progress).cut).bottom : -1;
    object.position.copy(basis.centre).addScaledVector(up, standTop(bottom) * radius);
    object.scale.setScalar(radius);
  }, -0.45);
  return (
    <group ref={group} visible={false} name="Exhibit stand">
      {blob && <BlobShadow radius={parts.cradle.radius} height={-0.028} />}
      <mesh receiveShadow raycast={noPick}>
        <latheGeometry args={[profile, 80]} />
        <meshStandardMaterial color="#505557" metalness={0.78} roughness={0.43} />
      </mesh>
      <mesh receiveShadow raycast={noPick} position-y={-STAND_SIZES.pedestalHeight + 0.016}>
        <cylinderGeometry args={[STAND_SIZES.pedestalBaseRadius, 0.83, 0.032, 80]} />
        <meshStandardMaterial color="#34383b" metalness={0.65} roughness={0.46} />
      </mesh>
      <mesh receiveShadow raycast={noPick} position-y={-parts.cradle.tube} rotation-x={Math.PI / 2}>
        <torusGeometry args={[parts.cradle.radius, parts.cradle.tube, 12, 80]} />
        <meshStandardMaterial color="#a69982" metalness={0.78} roughness={0.34} />
      </mesh>
      {parts.dialSlots.map((slot, i) =>
        <StandDial key={i} title={i === 0 ? 'DATE' : 'RELIEF'} k={modelReady ? body.exhibit?.reliefExaggeration ?? null : null}
          angle={slot.angleRad} heightFrac={slot.heightFrac} />)}
    </group>
  );
}
