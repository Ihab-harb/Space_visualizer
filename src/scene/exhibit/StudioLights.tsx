import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { ExhibitPreset } from '../../render/quality';
import { sub } from '../../core/math/vec3';
import { useFrameState } from '../FrameStateContext';
import { createStudioRig, placeStudioRig, studioLightDirs } from './staging';
import { configureKeyShadow } from './shadow';

export function StudioLights({ bodyId, shadowMapSize }: { bodyId: string; shadowMapSize: ExhibitPreset['shadowMapSize'] }) {
  const frame = useFrameState();
  const rig = useMemo(createStudioRig, []);
  useEffect(() => () => {
    rig.key.dispose();
    rig.fill.dispose();
    rig.rim.dispose();
  }, [rig]);
  useFrame(() => {
    const centre = frame.bodyPositionsKm.get(bodyId);
    const radius = frame.bodyRenderRadiusKm.get(bodyId);
    const camera = frame.exploreCamera;
    rig.group.visible = !!centre && !!radius && !!camera;
    if (!centre || !radius || !camera) return;
    configureKeyShadow(rig.key, radius, shadowMapSize);
    placeStudioRig(rig, sub(centre, frame.cameraPositionKm), studioLightDirs(camera.toCameraWorld, camera.upWorld), radius);
  });
  return <primitive object={rig.group} />;
}
