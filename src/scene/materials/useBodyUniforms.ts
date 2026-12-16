import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { ShaderMaterial } from 'three';
import type { Body } from '../../core/catalog/schema';
import type { BodyDetails } from '../../core/details/schema';
import { equatorialRatio, surfaceDirection } from '../../core/frames/surfacePoint';
import { add, scale, ZERO, type Vec3 } from '../../core/math/vec3';
import { J2000_JD } from '../../core/units';
import { useFrameState } from '../FrameStateContext';
import { useRenderStore } from '../../state/renderStore';
import { computeBodyFrameUniforms, retainPossibleShadows } from './bodyUniforms';
import { advanceSpot, CINEMATIC_FILL, receivesEarthshine } from './illustrative';
import { useDetailsStore } from '../../state/detailsStore';
import { useExploreStore } from '../../state/exploreStore';
import { featureLightShown, useFeatureLightStore } from '../../state/featureLightStore';
import { featureEntry } from '../../ui/explore/featureModel';
import { NO_CLIP } from './createBodyMaterial';
import { exploreShellUniforms } from '../interior/exploreFrame';
import { prefersReducedMotion } from '../../state/reducedMotion';

interface Occluder {
  id: string;
  posKm: Vec3;
  radiusKm: number;
  atmosphere: boolean;
}

export function createOccluderBuffer(max = 4) {
  const slots: Occluder[] = Array.from({ length: max }, () => ({ id: '', posKm: ZERO, radiusKm: 0, atmosphere: false }));
  return { slots, scores: new Float64Array(slots.length), selected: [] as Occluder[] };
}

/** Keep the largest angular radii on the Sun's side of the receiver. The render loop reuses its own buffer. */
export function pickOccluders(
  bodyId: string, bodies: readonly Body[], positions: ReadonlyMap<string, Vec3>, sunPos: Vec3,
  unknown: ReadonlySet<string>, max = 4, buffer = createOccluderBuffer(max),
): Occluder[] {
  const { slots, scores, selected } = buffer;
  const limit = Math.min(Math.floor(max), slots.length);
  const self = positions.get(bodyId);
  if (!self || unknown.has(bodyId) || limit <= 0) {
    selected.length = 0;
    return selected;
  }
  let count = 0;
  const sx = sunPos[0] - self[0], sy = sunPos[1] - self[1], sz = sunPos[2] - self[2];
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i]!;
    if (body.id === bodyId || body.category === 'star' || unknown.has(body.id)) continue;
    const pos = positions.get(body.id);
    if (!pos) continue;
    const x = pos[0] - self[0], y = pos[1] - self[1], z = pos[2] - self[2];
    if (x * sx + y * sy + z * sz <= 0) continue;
    const radiusKm = body.shape.equatorialRadiusKm;
    const score = radiusKm * radiusKm / (x * x + y * y + z * z);
    let index = count;
    while (index > 0 && scores[index - 1]! < score) index--;
    if (index >= limit) continue;

    // Insert in descending order, recycling the last slot when the shader's list is full.
    const last = Math.min(count, limit - 1);
    const slot = slots[last]!;
    for (let j = last; j > index; j--) {
      scores[j] = scores[j - 1]!;
      slots[j] = slots[j - 1]!;
    }
    slot.id = body.id;
    slot.posKm = pos;
    slot.radiusKm = radiusKm;
    slot.atmosphere = body.render.atmosphere !== null;
    scores[index] = score;
    slots[index] = slot;
    if (count < limit) count++;
  }
  for (let i = 0; i < count; i++) selected[i] = slots[i]!;
  selected.length = count;
  return selected;
}

/**
 * The feature the feature light should fall on: the selected feature of the explored body, on the Surface tab, once its
 * details are ready. Null otherwise (another body, the Interior tab, nothing selected, an unknown id).
 */
export function spotFeature(bodyId: string, explore: { active: boolean; bodyId: string | null; view: string; selectedFeatureId: string | null }, details: BodyDetails | null): { id: string; dir: Vec3 } | null {
  if (!explore.active || explore.bodyId !== bodyId || explore.view !== 'whole' || !explore.selectedFeatureId || !details) return null;
  const f = featureEntry(details, explore.selectedFeatureId);
  return f ? { id: f.id, dir: surfaceDirection(f.latDeg, f.lonDegE) } : null;
}

/** Writes object-space lighting uniforms into the given materials every frame (after BodyMesh positions, before render). */
export function useBodyUniforms(body: Body, materials: Array<ShaderMaterial | null>, bodies: readonly Body[], outerRadius = 1): void {
  const frame = useFrameState();
  const occluders = useMemo(() => createOccluderBuffer(), []);
  const sun = bodies.find((b) => b.category === 'star');
  const earthshineFrom = receivesEarthshine(body) ? body.parentId : null;
  // Feature light: the last feature lit (kept so the light fades out where it was) and its strength.
  const spot = useRef<{ id: string | null; dir: Vec3; strength: number }>({ id: null, dir: [0, 0, 1], strength: 0 });
  useFrame((state, delta) => {
    const ex = useExploreStore.getState();
    const sp = spot.current;
    let spotOn = false;
    if (ex.active && ex.bodyId === body.id && ex.view === 'whole' && ex.selectedFeatureId) {
      // Looked up when the selection changes (and each frame only while the details are still loading), not every frame.
      if (sp.id !== ex.selectedFeatureId) {
        const entry = useDetailsStore.getState().entries[body.id];
        const target = spotFeature(body.id, ex, entry?.status === 'ready' ? entry.details : null);
        if (target) {
          sp.id = target.id;
          sp.dir = target.dir;
        }
      }
      spotOn = sp.id === ex.selectedFeatureId;
    }
    if (spotOn || sp.strength > 0) sp.strength = advanceSpot(sp.strength, spotOn, delta, prefersReducedMotion());
    const wasLit = sp.id !== null;
    if (!spotOn && sp.strength === 0) sp.id = null;
    if (wasLit && sp.id === null && useFeatureLightStore.getState().shown) useFeatureLightStore.setState({ shown: false });
    const centre = frame.bodyPositionsKm.get(body.id);
    const renderRadiusKm = frame.bodyRenderRadiusKm.get(body.id);
    if (!centre || !renderRadiusKm) return;
    // Explore: the explored body's outer shell is cut and may be lifted (shade it where it is drawn); other bodies dim.
    const shell = exploreShellUniforms(frame.explore, body.id);
    const pos = shell.liftRadii ? add(centre, scale(frame.explore!.upWorld, shell.liftRadii * renderRadiusKm)) : centre;
    const sunPos = (sun && frame.bodyPositionsKm.get(sun.id)) ?? ZERO;
    const u = computeBodyFrameUniforms({
      bodyPosKm: pos,
      cameraPosKm: frame.cameraPositionKm,
      sunPosKm: sunPos,
      orientation: frame.bodyOrientation.get(body.id),
      renderRadiusKm,
      trueRadiusKm: body.shape.equatorialRadiusKm,
      sunRadiusKm: sun?.shape.equatorialRadiusKm ?? 695700,
      occluders: pickOccluders(body.id, bodies, frame.bodyPositionsKm, sunPos, frame.bodyUnknown, 4, occluders),
      ...(earthshineFrom && frame.bodyPositionsKm.has(earthshineFrom) ? { earthPosKm: frame.bodyPositionsKm.get(earthshineFrom)! } : {}),
    });
    const flattening = body.shape.polarRadiusKm / body.shape.equatorialRadiusKm;
    const ratio = equatorialRatio(body.shape);
    retainPossibleShadows(u, outerRadius * Math.max(1, flattening, ratio));
    // The overlay labels the light while it shows. Only the body that is lit, or was just lit, reports.
    if (sp.id !== null || sp.strength > 0) {
      const shown = featureLightShown(sp.strength, sp.dir, u.sunDirObj);
      if (useFeatureLightStore.getState().shown !== shown) useFeatureLightStore.setState({ shown });
    }
    const effects = useRenderStore.getState().effects;
    for (const m of materials) {
      if (!m) continue;
      const un = m.uniforms;
      un.uSunDirObj!.value.set(...u.sunDirObj);
      un.uCamObj!.value.set(...u.camObj);
      un.uSunDistTrue!.value = u.sunDistTrue;
      un.uSunRadiusTrue!.value = u.sunRadiusTrue;
      un.uOccluderCount!.value = u.occluders.length;
      u.occluders.forEach((o, i) => {
        un.uOccluders!.value[i].set(o.posTrue[0], o.posTrue[1], o.posTrue[2], o.radiusTrue);
        un.uOccluderAtmo!.value.setComponent(i, o.atmosphere ? 1 : 0);
      });
      un.uEarthshine!.value = u.earthshine?.strength ?? 0;
      if (u.earthshine) un.uEarthshineDir!.value.set(...u.earthshine.dirObj);
      un.uEquatorialRatio!.value = ratio;
      un.uFlattening!.value = flattening;
      un.uFill!.value = effects ? CINEMATIC_FILL : 0;
      un.uTime!.value = state.clock.elapsedTime;
      un.uSimDays!.value = frame.jdTdb - J2000_JD;
      if (un.uClip) {
        if (shell.clip) un.uClip.value.set(shell.clip[0], shell.clip[1], shell.clip[2], shell.clip[3]);
        else un.uClip.value.w = NO_CLIP;
      }
      if (un.uDim) un.uDim.value = shell.dim;
      if (un.uSpot) un.uSpot.value.set(sp.dir[0], sp.dir[1], sp.dir[2], sp.strength);
    }
  }, -0.4);
}
