import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mesh as ThreeMesh, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import type { Body } from '../../core/catalog/schema';
import { length, sub } from '../../core/math/vec3';
import { useLayers } from '../../state/layers';
import { useSelectionStore } from '../../state/selectionStore';
import { useSpacecraft, type Craft } from '../../state/spacecraftStore';
import { useStage } from '../../state/exhibitStage';
import { useViewStore } from '../../state/viewStore';
import { BodyLabel } from '../BodyLabel';
import { useFrameState } from '../FrameStateContext';
import { pixelsPerRadian } from '../scaleMode';
import { CraftModel } from './CraftModel';
import { markerShare, MODEL_FROM_PX, MODEL_LOAD_PX } from './craftLook';

/** Half the marker's height on screen, in CSS pixels, at every distance: a spacecraft is far too small to draw to scale. */
const MARKER_PX = 6;
const CLICK_DRAG_TOLERANCE_PX = 4;
const noRaycast = () => undefined;

/**
 * A small diamond where the spacecraft is. Planets are round, so the two are never confused. Within some kilometres NASA's model
 * takes its place.
 */
export function CraftMarker({ body, bodies, sunId }: { body: Craft; bodies: readonly Body[]; sunId: string | undefined }) {
  const labels = useLayers(s => !s.hidden.has('labels'));
  const { select, hover } = useSelectionStore.getState();
  const stage = useStage();
  const frame = useFrameState();
  const group = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);
  const near = useRef<Group>(null);
  const closeUp = useSpacecraft(s => s.closeUpId === body.id);
  // A spacecraft that is switched off in a close-up gives the lines back.
  useEffect(() => () => useSpacecraft.getState().reportCloseUp(body.id, false), [body.id]);
  const { model } = body.mission;
  const failed = useSpacecraft(s => s.models[body.id] === 'error');
  const [wanted, setWanted] = useState(false);
  const ready = useRef(false);
  const onReady = useCallback((is: boolean) => { ready.current = is; }, []);

  // Between the camera (-1) and the labels (0), like BodyMesh.
  useFrame(() => {
    const position = frame.bodyPositionsKm.get(body.id);
    if (!position || !group.current || !mesh.current) return;
    const rel = sub(position, frame.cameraPositionKm);
    group.current.position.set(rel[0], rel[1], rel[2]);
    const kmPerPx = length(rel) / pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
    const modelKm = (model?.radiusM ?? 0) / 1000, modelPx = modelKm / kmPerPx;
    if (modelPx > MODEL_LOAD_PX !== wanted) setWanted(modelPx > MODEL_LOAD_PX);
    // Until the model has arrived the marker stands for it.
    const share = ready.current ? markerShare(modelPx) : 1;
    // Under half the reach, so that a click beside the body of the craft goes past it.
    const radius = Math.max(MARKER_PX * kmPerPx, ready.current ? modelKm / 2 : 0);
    frame.bodyRenderRadiusKm.set(body.id, share < 1 ? modelKm : radius);
    if (near.current) near.current.visible = ready.current && modelPx >= MODEL_FROM_PX;
    const marker = mesh.current.material as MeshBasicMaterial;
    marker.opacity = share;
    marker.depthWrite = marker.colorWrite = share > 0;
    const hidden = frame.bodyUnknown.has(body.id) || stage !== null || frame.explore !== null;
    if (hidden) frame.bodyHidden.add(body.id);
    else frame.bodyHidden.delete(body.id);
    group.current.visible = !hidden;
    useSpacecraft.getState().reportCloseUp(body.id, !hidden && share === 0);
    mesh.current.raycast = hidden ? noRaycast : ThreeMesh.prototype.raycast;
    mesh.current.scale.set(radius * 0.7, radius * 0.7, radius);
  }, -0.5);

  return (
    <group ref={group} visible={false}>
      <mesh
        ref={mesh}
        name={`craft-${body.id}`}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta <= CLICK_DRAG_TOLERANCE_PX) select(body.id);
        }}
        onDoubleClick={e => { e.stopPropagation(); useViewStore.getState().requestFocus(body.id); }}
        onPointerOver={e => { e.stopPropagation(); hover(body.id); }}
        onPointerOut={() => hover(null)}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={body.display.color} toneMapped={false} transparent />
      </mesh>
      {model && wanted && !failed && <group ref={near} name={`model-${body.id}`} visible={false}><CraftModel id={body.id} model={model} bodies={bodies} onReady={onReady} /></group>}
      {labels && !closeUp && <BodyLabel body={body} sunId={sunId} />}
    </group>
  );
}
