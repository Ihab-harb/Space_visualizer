import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef } from 'react';
import { Mesh as ThreeMesh, type Group, type Mesh } from 'three';
import { length, sub } from '../../core/math/vec3';
import { useLayers } from '../../state/layers';
import { useSelectionStore } from '../../state/selectionStore';
import type { Craft } from '../../state/spacecraftStore';
import { useStage } from '../../state/exhibitStage';
import { useViewStore } from '../../state/viewStore';
import { BodyLabel } from '../BodyLabel';
import { useFrameState } from '../FrameStateContext';
import { pixelsPerRadian } from '../scaleMode';

/** Half the marker's height on screen, in CSS pixels, at every distance: a spacecraft is far too small to draw to scale. */
const MARKER_PX = 6;
const CLICK_DRAG_TOLERANCE_PX = 4;
const noRaycast = () => undefined;

/** A small diamond where the spacecraft is. Planets are round, so the two are never confused. */
export function CraftMarker({ body, sunId }: { body: Craft; sunId: string | undefined }) {
  const labels = useLayers(s => !s.hidden.has('labels'));
  const { select, hover } = useSelectionStore.getState();
  const stage = useStage();
  const frame = useFrameState();
  const group = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);

  // Between the camera (-1) and the labels (0), like BodyMesh.
  useFrame(() => {
    const position = frame.bodyPositionsKm.get(body.id);
    if (!position || !group.current || !mesh.current) return;
    const rel = sub(position, frame.cameraPositionKm);
    group.current.position.set(rel[0], rel[1], rel[2]);
    const radius = MARKER_PX * length(rel) / pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
    frame.bodyRenderRadiusKm.set(body.id, radius);
    const hidden = frame.bodyUnknown.has(body.id) || stage !== null || frame.explore !== null;
    if (hidden) frame.bodyHidden.add(body.id);
    else frame.bodyHidden.delete(body.id);
    group.current.visible = !hidden;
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
        <meshBasicMaterial color={body.display.color} toneMapped={false} />
      </mesh>
      {labels && <BodyLabel body={body} sunId={sunId} />}
    </group>
  );
}
