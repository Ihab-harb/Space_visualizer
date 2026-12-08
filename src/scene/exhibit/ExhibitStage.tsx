import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Group, PMREMGenerator, Vector3 } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Catalog } from '../../core/catalog/catalog';
import { exhibitPresetFor, type ExhibitPreset } from '../../render/quality';
import { useRenderStore } from '../../state/renderStore';
import { useStage } from '../../state/exhibitStage';
import { useExploreStore } from '../../state/exploreStore';
import { applyStageEnvironment } from './staging';
import { StudioBackdrop } from './StudioBackdrop';
import { StudioLights } from './StudioLights';
import { ExhibitStand } from './ExhibitStand';
import { GlassGlobe } from './GlassGlobe';
import { StudioFloor } from './StudioFloor';
import { useFrameState } from '../FrameStateContext';
import { glassShown } from './glass';

const localUp = new Vector3(0, 1, 0);

function GlobeAndFloor({ bodyId, stage, preset }: {
  bodyId: string; stage: 'lab' | 'studio'; preset: ExhibitPreset;
}) {
  const frame = useFrameState();
  const group = useRef<Group>(null);
  const up = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const centre = frame.bodyPositionsKm.get(bodyId);
    const radius = frame.bodyRenderRadiusKm.get(bodyId);
    const camera = frame.exploreCamera;
    node.visible = !!centre && !!radius && !!camera;
    if (!centre || !radius || !camera) return;
    const origin = frame.cameraPositionKm;
    node.position.set(centre[0] - origin[0], centre[1] - origin[1], centre[2] - origin[2]);
    node.quaternion.setFromUnitVectors(localUp, up.fromArray(frame.explore?.upWorld ?? camera.upWorld).normalize());
    node.scale.setScalar(radius);
  }, -0.45);
  return <group ref={group} visible={false}>
    {glassShown(stage, preset) && preset.glass !== 'off' &&
      <GlassGlobe glass={preset.glass} transmissionScale={preset.transmissionScale} />}
    {stage === 'studio' && <StudioFloor blob={preset.shadowMapSize === 0} />}
  </group>;
}

function StudioEnvironment() {
  const scene = useThree(s => s.scene);
  const gl = useThree(s => s.gl);
  useEffect(() => applyStageEnvironment(scene, gl.domElement, () => {
    const room = new RoomEnvironment();
    const pmrem = new PMREMGenerator(gl);
    try {
      const target = pmrem.fromScene(room);
      return { texture: target.texture, dispose: () => target.dispose() };
    } finally {
      room.dispose();
      pmrem.dispose();
    }
  }), [scene, gl]);
  return null;
}

export function ExhibitStage({ catalog }: { catalog: Catalog }) {
  const stage = useStage();
  const level = useRenderStore(s => s.level);
  const preset = exhibitPresetFor(level);
  const bodyId = useExploreStore(s => s.bodyId);
  const body = bodyId && catalog.bodyById.get(bodyId);
  if (!stage || !body) return null;
  return <>
    <StudioEnvironment />
    <StudioBackdrop />
    <StudioLights bodyId={body.id} shadowMapSize={stage === 'fields' ? 0 : preset.shadowMapSize} />
    {(stage === 'lab' || stage === 'exploded') && <ExhibitStand body={body} blob={preset.shadowMapSize === 0} />}
    {(stage === 'lab' || stage === 'studio') && <GlobeAndFloor bodyId={body.id} stage={stage} preset={preset} />}
  </>;
}
