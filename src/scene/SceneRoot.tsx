import { orbitLinesShown, useLayers } from '../state/layers';
import { useViewStore } from '../state/viewStore';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { CameraSystem } from '../camera/CameraSystem';
import type { Catalog } from '../core/catalog/catalog';
import type { Body, SatelliteOrbit } from '../core/catalog/schema';
import { hasSolarOrbit } from '../core/ephemeris/solarOrbit';
import { BodyMesh } from './BodyMesh';
import { ExhibitStage } from './exhibit/ExhibitStage';
import { useStage } from '../state/exhibitStage';
import { EffectsStack } from '../render/EffectsStack';
import { FrameDriver } from './FrameDriver';
import { CAMERA_FAR_KM, CAMERA_FOV_DEG, CAMERA_NEAR_KM } from './cameraRange';
import { FrameStateProvider } from './FrameStateContext';
import { LabelLayerContext } from './LabelLayerContext';
import { OrbitLine } from './OrbitLine';
import { SatelliteOrbitLine } from './SatelliteOrbitLine';
import { SkyBackground } from './sky/SkyBackground';
import { canvasDpr } from '../render/quality';
import { useDevicePixelRatio } from '../render/useDevicePixelRatio';
import { useRenderStore } from '../state/renderStore';
import { FrameCostProbe } from '../render/FrameCostProbe';
import { QualityGovernor } from '../render/QualityGovernor';
import { RenderStateAttributes } from '../render/RenderStateAttributes';
import { TextureReadiness } from './TextureReadiness';
import { useSkyStore } from '../state/skyStore';
import { useSceneStatsStore } from '../state/sceneStatsStore';
import { PopulationPoints, type DotClick } from './populations/PopulationPoints';
import { useFrameState } from './FrameStateContext';
import { useLabelDeclutter } from '../ui/useLabelDeclutter';
import { ExploreDriver } from './interior/useExploreTransition';
import { createLabelBridge, InteriorLabelProjector, InteriorLabels } from './interior/InteriorLabels';
import { clearFeatureOnEmptyClick, clearLayerOnEmptyClick } from '../state/exploreStore';
import { isCraft, useSpacecraft } from '../state/spacecraftStore';
import { CraftMarker } from './spacecraft/CraftMarker';
import { FlightPath } from './spacecraft/FlightPath';
import { createPinBridge, FeaturePinProjector, FeaturePins } from './surface/FeaturePins';

/** A click on empty space (not a drag, not a layer or a body) clears the selected layer, or the selected feature, in Explore. */
const onEmptyClick = () => {
  clearLayerOnEmptyClick();
  clearFeatureOnEmptyClick();
};

const hasSatelliteOrbit = (b: Body): b is Body & { orbit: SatelliteOrbit } => b.orbit.type === 'satellite';

/** Publishes how many bodies are on screen at about 2 Hz (NDC in [-1, 1]^2, in front of the camera). */
function BodiesInView({ visible }: { visible: Catalog }) {
  const frame = useFrameState();
  const camera = useThree((s) => s.camera);
  const scratch = useRef(new Vector3());
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    elapsed.current += delta;
    if (elapsed.current < 0.5) return;
    elapsed.current = 0;
    camera.updateMatrixWorld();
    const v = scratch.current;
    const cam = frame.cameraPositionKm;
    let count = 0;
    for (const [id, p] of frame.bodyPositionsKm) {
      const body = visible.bodyById.get(id);
      if (!body || isCraft(body) || frame.bodyHidden.has(id)) continue;
      v.set(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]);
      v.applyMatrix4(camera.matrixWorldInverse);
      if (v.z >= 0) continue;
      v.applyMatrix4(camera.projectionMatrix);
      if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) count += 1;
    }
    useSceneStatsStore.getState().setBodiesInView(count);
  });
  return null;
}

export function SceneRoot({ catalog, visible = catalog }: { catalog: Catalog; visible?: Catalog }) {
  const stage = useStage();
  const hidden = useLayers(s => s.hidden);
  const view = useViewStore(s => s.view);
  const lines = orbitLinesShown(hidden, view);
  const closeUp = useSpacecraft(s => s.closeUpId !== null);
  const level = useRenderStore((s) => s.level);
  const pixelRatio = useDevicePixelRatio();
  const labelLayer = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const interiorLabels = useMemo(createLabelBridge, []);
  const featurePins = useMemo(createPinBridge, []);
  const dotClick: DotClick = useRef(null);
  const craft = visible.bodies.filter(isCraft);
  const natural = useMemo(() => visible.bodies.filter(b => !isCraft(b)), [visible]);
  const sunId = catalog.bodies.find(b => b.category === 'star')?.id;
  useLabelDeclutter(labelLayer);
  const loadSky = useSkyStore((s) => s.load);
  useEffect(() => {
    if (useSkyStore.getState().status === 'idle') void loadSky();
  }, [loadSky]);
  return (
    <div className="scene" ref={sceneRef}>
      <Canvas
        shadows="percentage"
        // The composer multisamples its own buffers; an MSAA backbuffer would cost memory and a resolve for nothing.
        gl={{ logarithmicDepthBuffer: true, antialias: false }}
        camera={{ fov: CAMERA_FOV_DEG, near: CAMERA_NEAR_KM, far: CAMERA_FAR_KM, position: [0, 0, 0] }}
        dpr={canvasDpr(level, pixelRatio)}
        onPointerMissed={event => { onEmptyClick(); dotClick.current?.(event); }}
      >
        <color attach="background" args={['#03050b']} />
        <LabelLayerContext.Provider value={labelLayer}>
          <FrameStateProvider>
            <SkyBackground hidden={stage !== null || hidden.has('stars')} />
            <FrameDriver catalog={catalog} />
            <CameraSystem catalog={catalog} visible={visible} />
            <ExploreDriver catalog={catalog} />
            <InteriorLabelProjector bridge={interiorLabels} />
            {!hidden.has('pins') && <FeaturePinProjector bridge={featurePins} />}
            <QualityGovernor />
            <FrameCostProbe />
            <BodiesInView visible={visible} />
            {natural.map((body) => (
              <BodyMesh key={body.id} body={body} bodies={catalog.bodies} parentVisible={!body.parentId || visible.bodyById.has(body.parentId)} />
            ))}
            {craft.map(body => <CraftMarker key={body.id} body={body} bodies={natural} sunId={sunId} />)}
            {/* Beside a spacecraft the lines would be broad bars across the view. */}
            <group visible={!closeUp}>
              {lines.orbits && !stage && craft.map(body => body.orbit.path && <FlightPath key={`flight-${body.id}`} body={body} catalog={catalog} />)}
              {lines.orbits && visible.bodies.filter(hasSolarOrbit).map((body) => (
                <OrbitLine key={`orbit-${body.id}`} body={body} tables={catalog.ephemerisTables} />
              ))}
              {lines.moonOrbits && visible.bodies.filter(hasSatelliteOrbit).map((body) => (
                <SatelliteOrbitLine key={`orbit-${body.id}`} body={body} catalog={catalog} />
              ))}
            </group>
            <ExhibitStage catalog={catalog} />
            <PopulationPoints onClick={dotClick} visible={visible} />
            <EffectsStack bodies={natural} />
          </FrameStateProvider>
        </LabelLayerContext.Provider>
      </Canvas>
      <TextureReadiness target={sceneRef} bodies={natural} />
      <RenderStateAttributes target={sceneRef} />
      <div className="label-layer" ref={labelLayer}>
        <InteriorLabels bridge={interiorLabels} catalog={catalog} />
        {!hidden.has('pins') && <FeaturePins bridge={featurePins} catalog={catalog} />}
      </div>
    </div>
  );
}
