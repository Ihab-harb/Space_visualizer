import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { geometryView, useExploreStore } from '../state/exploreStore';
import { useSelectionStore } from '../state/selectionStore';
import { useRenderStore } from '../state/renderStore';
import { frameCostLog } from './frameCost';
import { takeAutoFrameMs } from './framePacing';
import { createAutoQuality, createTransitionGate, resyncAuto, type AutoQuality } from './autoQuality';

/**
 * In Auto mode, adjusts the level from measured frame times. The pixel ratio itself is applied by the Canvas dpr prop
 * (SceneRoot, via canvasDpr), so a Canvas re-render can never reset it; no setDpr call is needed here.
 */
export function QualityGovernor() {
  const level = useRenderStore((s) => s.level);
  const mode = useRenderStore((s) => s.mode);
  const gl = useThree((s) => s.gl);
  /** Created lazily; every entry into Auto starts a fresh controller (warm-up, back-off) from the store's reset level. */
  const controller = useRef<AutoQuality | null>(null);
  const transitionGate = useRef(createTransitionGate());

  useEffect(() => {
    if (mode === 'auto') controller.current = createAutoQuality(useRenderStore.getState().level);
  }, [mode]);
  useEffect(() => {
    // A level set by anything other than the controller while in Auto restarts the controller from that level.
    if (mode === 'auto') controller.current = resyncAuto(controller.current, level);
  }, [mode, level]);

  useEffect(() => {
    // A new scene (another target body, Explore entered or left): Auto forgets the blocked levels and warms up again.
    const reset = () => controller.current?.reset();
    const unsubSelection = useSelectionStore.subscribe((s, prev) => {
      if (s.selectedId !== prev.selectedId) reset();
    });
    const unsubExplore = useExploreStore.subscribe((s, prev) => {
      if (s.active !== prev.active) reset();
    });
    return () => {
      unsubSelection();
      unsubExplore();
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__svRenderInfo = () => ({
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
      programs: gl.info.programs?.length ?? 0,
    });
    return () => {
      delete window.__svRenderInfo;
    };
  }, [gl]);

  useFrame((_, delta) => {
    const rafMs = delta * 1000;
    const frameMs = takeAutoFrameMs(gl.domElement, rafMs);
    const store = useRenderStore.getState();
    if (store.mode !== 'auto') return;
    const visible = document.visibilityState === 'visible';
    if (frameMs === null && visible) return;
    controller.current ??= createAutoQuality(store.level);
    // A transition into Exploded, Section or Fields is moving (its progress changed within 500 ms and is below 1, for 4 s at most): not evidence.
    const ex = useExploreStore.getState();
    const now = performance.now();
    const transitioning = transitionGate.current(ex.active && geometryView(ex.view) !== 'whole', ex.progress, now);
    const next = controller.current.sample(
      frameMs ?? rafMs,
      now,
      visible,
      frameCostLog.latestGpuMs(),
      transitioning,
    );
    if (next) store.setLevel(next);
  });
  return null;
}
