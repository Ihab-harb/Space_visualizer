import { useFrame } from '@react-three/fiber';
import { useStage, type Stage } from '../state/exhibitStage';

import type { LensFlareEffect } from '@react-three/postprocessing';
import type { GodRaysEffect } from 'postprocessing';
import { useMemo, type RefObject } from 'react';
import { Frustum, Matrix4, Vector3, type Camera, type Mesh, type Vector2 } from 'three';
import type { Body } from '../core/catalog/schema';
import { length, sub, type Vec3 } from '../core/math/vec3';
import { sunVisibilityFromObserver } from '../core/shadows/eclipse';
import { useFrameState } from '../scene/FrameStateContext';
import { damp, EXPOSURE, flareOpacity, godRayOpacity, sceneExposure, sunFrameWeight } from './exposure';

export const stagedSunHidden = (stage: Stage | null) => stage !== null;

/** Use the same bounding sphere and clip planes as the ray pass's light-source draw. */
export function createRaySourceInView() {
  const clipFromWorld = new Matrix4();
  const frustum = new Frustum();
  return (camera: Camera, proxy: Mesh) => {
    clipFromWorld.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clipFromWorld, camera.coordinateSystem, camera.reversedDepth);
    return frustum.intersectsObject(proxy);
  };
}

/** Exposure floor while the Sun is explored (illustrative, Task 6). */
export const SUN_EXPLORE_EXPOSURE = 0.8;

/** How far the Sun's own Explore view is in focus (0 when another body, or nothing, is explored). */
export function sunExploreWeight(explore: { bodyId: string; focus: number } | null, sunId: string): number {
  return explore && explore.bodyId === sunId ? explore.focus : 0;
}

/**
 * How much of the lens flare and god rays to keep (1 = all). Any Explore session fades them out with its focus: exploring the
 * Sun so its zones read (spec §6), exploring another body because the Sun, though dimmed, otherwise throws its starburst and
 * flare ghosts across the cut face (Task 8 screenshots, Earth with the Sun behind it).
 */
export function exploreGlareKeep(explore: { bodyId: string; focus: number } | null): number {
  return explore ? 1 - Math.min(1, Math.max(0, explore.focus)) : 1;
}

/** After body positions (-0.5) and uniforms (-0.4), before the composer. */
const SUN_FX_PRIORITY = -0.3;
/**
 * The proxy sits just outside the drawn Sun, so the Sun's own depth (kept by the composer's autoClear={false}) does not hide
 * it, while scene geometry in front of it still occludes the rays.
 */
export const PROXY_RADIUS_FACTOR = 1.02;
/** Off-screen NDC parking spot for the flare when the Sun is behind the camera. */
const OFFSCREEN_NDC = 10;

/**
 * Sun effects driver: god-ray proxy placement, occlusion-aware flare, and scene-driven exposure targets.
 * Always runs (even with rays/flare inactive) because exposure and star dimming depend on it.
 */
export function useSunFx(opts: {
  sun: Body | undefined;
  bodies: readonly Body[];
  proxy: Mesh;
  flare: LensFlareEffect;
  godRays: RefObject<GodRaysEffect | null>;
}): void {
  const frame = useFrameState();
  const stage = useStage();
  const rel = useMemo(() => new Vector3(), []);
  const view = useMemo(() => new Vector3(), []);
  const ndc = useMemo(() => new Vector3(), []);
  const raySourceInView = useMemo(createRaySourceInView, []);
  const occluders = useMemo<Array<{ posKm: Vec3; radiusKm: number }>>(() => [], []);
  useFrame((state, delta) => {
    const { sun, bodies, proxy, flare, godRays } = opts;
    if (!sun || stagedSunHidden(stage)) {
      frame.fx.skyDim = damp(frame.fx.skyDim, sceneExposure(0, 0).skyDim, EXPOSURE.damping, delta);
      flare.uniforms.get('opacity')!.value = 1;
      if (godRays.current) godRays.current.blendMode.opacity.value = 0;
      frame.fx.exposure = damp(frame.fx.exposure, sceneExposure(0, 0).exposure, EXPOSURE.damping, delta);
      return;
    }
    const sunKm = sun && frame.bodyPositionsKm.get(sun.id);
    const sunR = sun && frame.bodyRenderRadiusKm.get(sun.id);
    if (!sun || !sunKm || !sunR) return;
    const d = sub(sunKm, frame.cameraPositionKm);
    rel.set(d[0], d[1], d[2]);
    proxy.position.copy(rel);
    proxy.scale.setScalar(sunR * PROXY_RADIUS_FACTOR);
    proxy.updateMatrixWorld(true);

    // One array and its entries live across frames; only the contents change.
    let n = 0;
    for (const b of bodies) {
      if (b.id === sun.id) continue;
      const p = frame.bodyPositionsKm.get(b.id);
      const r = frame.bodyRenderRadiusKm.get(b.id);
      if (!p || !r) continue;
      const entry = occluders[n];
      if (entry) {
        entry.posKm = p;
        entry.radiusKm = r;
      } else {
        occluders[n] = { posKm: p, radiusKm: r };
      }
      n++;
    }
    occluders.length = n;
    const visible = sunVisibilityFromObserver(frame.cameraPositionKm, sunKm, sunR, occluders);

    state.camera.updateMatrixWorld();
    view.copy(rel).applyMatrix4(state.camera.matrixWorldInverse);
    const inFront = view.z < 0;
    if (inFront) ndc.copy(rel).project(state.camera);
    const weight = sunFrameWeight(visible, inFront ? [ndc.x, ndc.y] : null);
    const angularRadius = Math.asin(Math.min(1, sunR / Math.max(length(d), 1e-9)));
    const target = sceneExposure(weight, angularRadius);
    // Exploring the Sun: the disc fills the frame, but the full dip would grey out its glowing zones (illustrative).
    const sunExplore = sunExploreWeight(frame.explore, sun.id);
    target.exposure += (Math.max(target.exposure, SUN_EXPLORE_EXPOSURE) - target.exposure) * sunExplore;
    frame.fx.exposure = damp(frame.fx.exposure, target.exposure, EXPOSURE.damping, delta);
    frame.fx.skyDim = damp(frame.fx.skyDim, target.skyDim, EXPOSURE.damping, delta);

    const lens = flare.uniforms.get('lensPosition')!.value as Vector2;
    lens.x = inFront ? ndc.x : OFFSCREEN_NDC;
    lens.y = inFront ? ndc.y : OFFSCREEN_NDC;
    // Explore turns the flare and god rays off (the Sun's zones, or the explored body, must read); they fade with the focus.
    const keep = exploreGlareKeep(frame.explore);
    flare.uniforms.get('opacity')!.value = 1 - (1 - flareOpacity(weight)) * keep;
    const res = flare.uniforms.get('screenRes')!.value as Vector2;
    res.set(state.size.width, state.size.height);
    if (godRays.current) {
      const opacity = godRayOpacity(visible, inFront, angularRadius) * keep;
      godRays.current.blendMode.opacity.value = opacity > 0 && raySourceInView(state.camera, proxy) ? opacity : 0;
    }
  }, SUN_FX_PRIORITY);
}

const wrapped = new WeakSet<object>();

/**
 * Wraps `effect.update` so it returns at once while the effect's blend opacity is 0. The god rays render a light scene and blur
 * it in `update`; at opacity 0 the pass shows nothing, so that work is wasted. Safe to call again on the same effect.
 */
export function skipWhenInvisible(effect: { update: (...a: never[]) => void; blendMode: { opacity: { value: number } } }): void {
  if (wrapped.has(effect)) return;
  wrapped.add(effect);
  const original = effect.update.bind(effect) as (...a: unknown[]) => void;
  effect.update = ((...args: unknown[]) => {
    if (effect.blendMode.opacity.value === 0) return;
    original(...args);
  }) as (...a: never[]) => void;
}
