import { enterFly, flyPose, groundPose, hasGround, heldKey, turn, type FlyState, type LookAngles, type Obstacle } from './navigation';
import { labelSafeRect, largestFreeRect, panelRects, topSystemFit, topPose, type TopState } from './topDown';
import { freeArea, freeCentre, shiftPose } from './closeUp';
import { useLayers } from '../state/layers';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Matrix4 } from 'three';
import type { Catalog } from '../core/catalog/catalog';
import { DEG } from '../core/math/angles';
import { useFrameState } from '../scene/FrameStateContext';
import type { FrameState } from '../scene/frameState';
import { writeMatrix4 } from '../scene/threeMath';
import { chapterPlayingFor, useChapterStore } from '../state/chapterStore';
import { useExploreStore } from '../state/exploreStore';
import { useSelectionStore } from '../state/selectionStore';
import { add, length, scale, sub, type Vec3 } from '../core/math/vec3';
import { objectPositionAu } from '../core/populations/pick';
import { groupOf } from '../core/populations/schema';
import { AU_KM } from '../core/units';
import { CRAFT_VIEW_FACTOR } from '../core/spacecraft/view';
import { nearCentre } from '../core/spacecraft/path';
import { subsetCatalog } from '../core/catalog/smallBodyFilter';
import { isCraft, pathPending, useSpacecraft } from '../state/spacecraftStore';
import { inShownDates, objectPivot, pivotObject, usePopulations } from '../state/populationStore';
import { advanceTurn, approachInset, chapterDriftRad, closedExhibitFitScale, EXPLORE_CAMERA, exploreBottomInset, exploreEntryAzimuth, exploreFitScale, exploreFrameRadii, exploreInput, featureTurnPlan, featureView, fieldsAzimuth, fieldsFitScale, fieldsFrame, fieldsInsetOffset, fieldsMaxOrbitRadii, fieldsTurnKept, fieldsZoomFit, orbitUp, reframeDistanceKm, stagedDriftRad, studioEntryView, studioOrbitView, studioTurnRad, STUDIO_CAMERA, type FeatureTurn } from './explore';
import { apply } from '../core/math/mat3';
import { ringRadii } from '../scene/materials/rings';
import { STAGE_SIZES } from '../scene/exhibit/staging';
import { surfaceDirection } from '../core/frames/surfacePoint';
import { useDetailsStore } from '../state/detailsStore';
import { featureEntry } from '../ui/explore/featureModel';
import { isDialogOpen } from '../ui/keyTargets';
import { NO_INPUT } from './types';
import { offsetDirection, type OrbitState } from './orbitController';
import { useTourStore } from '../state/tourStore';
import { useViewStore, type ViewId } from '../state/viewStore';
import { createFollowController, followFromLink, type FollowState } from './followController';
import { createPointerInput } from './input';
import { createOrbitController } from './orbitController';
import { lookRotation } from './rig';
import { interpolatePose, TRANSITION_SECONDS } from './transition';
import { buildTour, litAzimuth, stopPose, tourDwellOffsetRad, tourExitStopIndex, tourPhase, type TourStop } from './tour';
import type { CameraPose, ControllerContext } from './types';
import { prefersReducedMotion } from '../state/reducedMotion';

const INITIAL_DISTANCE_KM = 2.2e9; // ~14.7 AU: the inner system and Jupiter comfortably in view

/**
 * A dot has no drawn size. The graphics card places it in 32-bit numbers, good to about 3 millionths of its distance from the Sun,
 * so the camera stays this share of that distance away. Closer up the dot would leave its ring.
 */
const OBJECT_CLEARANCE = 1e-3;
/** A view of one object opens this many times its distance from the Sun away, so that the Sun and its orbit are in sight. */
const OBJECT_VIEW_FACTOR = 2.4;

/** Where a picked object is. Undefined for a body id, outside the dates of the dots, and while its group is switched off. */
function objectPositionKm(id: string, jdTdb: number): Vec3 | undefined {
  const object = pivotObject(id);
  const { data, shown } = usePopulations.getState();
  if (object === null || !data || !inShownDates(data.index, jdTdb) || !shown.has(groupOf(data.index, object).id)) return undefined;
  return scale(objectPositionAu(data.index, data.orbits, object, jdTdb), AU_KM);
}

function makeContext(frame: FrameState, catalog: Catalog): ControllerContext {
  return {
    bodyPosition: (id) => frame.bodyPositionsKm.get(id) ?? objectPositionKm(id, frame.jdTdb),
    bodyRadiusKm: (id) => {
      const object = objectPositionKm(id, frame.jdTdb);
      return object ? OBJECT_CLEARANCE * length(object) : catalog.bodyById.get(id)?.shape.equatorialRadiusKm ?? 1;
    },
    viewDistanceKm: (id) => {
      const object = objectPositionKm(id, frame.jdTdb);
      if (object) return OBJECT_VIEW_FACTOR * length(object);
      const body = catalog.bodyById.get(id), position = frame.bodyPositionsKm.get(id);
      if (!isCraft(body) || !position || frame.bodyUnknown.has(id)) return undefined;
      const centre = nearCentre(body.orbit, frame.jdTdb)?.centreId;
      return CRAFT_VIEW_FACTOR * length(sub(position, (centre && frame.bodyPositionsKm.get(centre)) || [0, 0, 0]));
    },
    bodyOrientation: (id) => frame.bodyOrientation.get(id),
  };
}

interface Rig {
  orbit: ReturnType<typeof createOrbitController>;
  follow: ReturnType<typeof createFollowController>;
  activeView: ViewId;
  lastPose: CameraPose | null;
  transition: { from: CameraPose; startedAt: number } | null;
  fly: FlyState;
  ground: LookAngles;
  /** `moved` is true once the reader has panned or zoomed since the last fit; `visible` is the set that fit framed. */
  top: TopState & { target: string; fitSeq: number; moved: boolean; visible: Catalog | null };
  lastFocusSeq: number;
  lastSelectedId: string | null;
  lastCoRotate: boolean;
  lastOverrideSeq: number;
  /** How far a spacecraft in close-up stands from the middle of the view, in pixels right and down, and where it should be. */
  closeUp: { px: [number, number]; goal: [number, number]; readAt: number };
  tour: { seq: number; startedAt: number; stops: TourStop[]; lastPhase: ReturnType<typeof tourPhase>; flightFrom: CameraPose | null } | null;
  /**
   * Explore: the pose found on entry (restored on leave) and the explode axis captured then. `fieldsTurned` is true once
   * this visit to Fields has started its turn to the side-on view; the insets follow the bar and sheet; `maxKm` is
   * the last outer zoom limit (a lower one flies the camera in rather than jumping).
   */
  explore: { bodyId: string; up: [number, number, number]; aspect: number; turn: FeatureTurn | null; lastFeatureSeq: number; fieldsTurned: boolean; studio: boolean; closedRadius: number; chapterInset: number; sheetInset: number; maxKm: number; saved: { view: ViewId; orbit: OrbitState; follow: FollowState } } | null;
}

/**
 * The selected feature's position (a landmark or a Gazetteer feature). `pending` is true while the body's details have not
 * loaded; once they are ready an unknown id is a settled answer (`latLon` null, not pending), so it is not looked up again.
 */
function featureLatLon(bodyId: string, featureId: string): { latLon: { latDeg: number; lonDegE: number } | null; pending: boolean } {
  const entry = useDetailsStore.getState().entries[bodyId];
  if (entry?.status !== 'ready') return { latLon: null, pending: true };
  return { latLon: featureEntry(entry.details, featureId), pending: false };
}

export function CameraSystem({ catalog, visible = catalog }: { catalog: Catalog; visible?: Catalog }) {
  const frame = useFrameState();
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const input = useMemo(() => createPointerInput(() => useViewStore.getState().view === 'fly' && !useExploreStore.getState().active), []);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const held = keys.current;
    const down = (e: KeyboardEvent) => {
      const key = heldKey(e, useViewStore.getState().view, useExploreStore.getState().active);
      if (!key || isDialogOpen()) return;
      e.preventDefault();
      held.add(key);
    };
    const up = (e: KeyboardEvent) => held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const clear = () => { held.clear(); useViewStore.getState().setThrottle(0); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      held.clear();
    };
  }, []);
  const matrix = useMemo(() => new Matrix4(), []);
  /** Spacecraft are no obstacle in Fly, no stop of the tour, and nothing Top-down should fit. */
  const natural = useMemo(() => subsetCatalog(visible, visible.bodies.filter(b => !isCraft(b))), [visible]);
  const flyObstacles = useMemo(() => ({ pool: natural.bodies.map((): Obstacle => ({ centre: [0, 0, 0], radius: 0 })), list: [] as Obstacle[] }), [natural]);
  useEffect(() => input.attach(gl.domElement, gl.domElement.closest<HTMLElement>('.scene') ?? gl.domElement), [gl, input]);

  const rig = useRef<Rig | null>(null);
  if (!rig.current) {
    const home = catalog.bodies.find((b) => b.category === 'star')?.id ?? catalog.bodies[0]!.id;
    rig.current = {
      orbit: createOrbitController({ targetId: home, distanceKm: INITIAL_DISTANCE_KM, azimuthRad: -90 * DEG, elevationRad: 30 * DEG, panOffsetKm: [0, 0, 0] }),
      follow: createFollowController({ targetId: home, distanceKm: 1, azimuthRad: 0, elevationRad: 0.3, coRotate: false }),
      activeView: 'orbit',
      lastPose: null,
      transition: null,
      fly: { position: [0, 0, INITIAL_DISTANCE_KM], yaw: 0, pitch: 0 },
      ground: { yaw: 0, pitch: 0 },
      top: { target: '', fitSeq: -1, x: 0, y: 0, distance: INITIAL_DISTANCE_KM, moved: false, visible: null },
      lastFocusSeq: 0,
      lastSelectedId: null,
      lastCoRotate: false,
      lastOverrideSeq: 0,
      tour: null,
      explore: null,
      closeUp: { px: [0, 0], goal: [0, 0], readAt: -Infinity },
    };
  }

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__svCamera = () => {
      const r = rig.current!;
      if (r.activeView === 'top') return { view: 'top', targetId: r.top.target, distanceKm: r.top.distance };
      const { targetId, distanceKm } = (r.activeView === 'follow' ? r.follow : r.orbit).getState();
      return { view: r.activeView, targetId, distanceKm };
    };
    return () => { delete window.__svCamera; };
  }, []);

  useFrame((state, delta) => {
    const r = rig.current!;
    const ctx = makeContext(frame, catalog);
    const pending = (id: string) => pathPending(catalog.bodyById.get(id));
    const { cameraOverride } = useViewStore.getState();
    // A spacecraft whose path is still loading has no place yet. The camera turns to it when it does.
    const override = cameraOverride && !pending(cameraOverride.targetId) ? cameraOverride : null;
    let overrideNow = false;
    if (override && override.seq !== r.lastOverrideSeq) {
      overrideNow = true;
      r.lastOverrideSeq = override.seq;
      r.orbit.focus(override.targetId, ctx);
      let azimuthRad = override.azDeg !== undefined ? override.azDeg * DEG : undefined;
      if (override.azFromSunDeg !== undefined) {
        const body = ctx.bodyPosition(override.targetId) ?? [0, 0, 0];
        const sunId = catalog.bodies.find((b) => b.category === 'star')?.id;
        const sun = (sunId && ctx.bodyPosition(sunId)) || [0, 0, 0];
        azimuthRad = Math.atan2(sun[1] - body[1], sun[0] - body[0]) + override.azFromSunDeg * DEG;
      }
      r.orbit.setView({ distanceKm: override.distanceKm, azimuthRad, elevationRad: override.elDeg !== undefined ? override.elDeg * DEG : undefined });
      r.transition = null;
      // cam=follow keeps dist=, az=, azSun= and el=: Follow opens on the target at the pose the link asks for.
      const wanted = useViewStore.getState().view;
      // Orbit is already where the override asks. Entering it again below would take the pivot back to the last view's body.
      if (wanted === 'orbit') r.activeView = 'orbit';
      else if (wanted === 'follow') {
        const o = r.orbit.getState();
        r.follow.restore(followFromLink(r.follow.getState(), override, o, ctx));
        r.activeView = 'follow';
      }
    }
    const now = state.clock.elapsedTime;
    const tourState = useTourStore.getState();
    if (tourState.active) {
      if (!r.tour || r.tour.seq !== tourState.seq) {
        r.tour = { seq: tourState.seq, startedAt: now, stops: buildTour(natural.bodies.filter(b => !frame.bodyUnknown.has(b.id))), lastPhase: null, flightFrom: r.lastPose };
        useViewStore.getState().setView('orbit');
        r.activeView = 'orbit';
        r.transition = null;
      }
      const deltas = input.consume();
      const moved = deltas.rotateX || deltas.rotateY || deltas.panX || deltas.panY || deltas.zoom;
      const phase = tourPhase(r.tour.stops.length, now - r.tour.startedAt);
      if (moved || !phase) {
        useTourStore.getState().stop();
      } else {
        if (phase.index !== r.tour.lastPhase?.index) {
          r.tour.flightFrom = r.lastPose;
          useSelectionStore.getState().select(r.tour.stops[phase.index]!.selectId);
        }
        const stop = r.tour.stops[phase.index]!;
        const sunId = catalog.bodies.find((b) => b.category === 'star')?.id;
        const bodyKm = ctx.bodyPosition(stop.targetId) ?? [0, 0, 0];
        const sunKm = (sunId && ctx.bodyPosition(sunId)) || [0, 0, 0];
        const reducedMotion = prefersReducedMotion();
        const az = (stop.targetId === sunId ? -90 * DEG : litAzimuth(bodyKm, sunKm)) + tourDwellOffsetRad(phase, reducedMotion);
        const target = stopPose(stop, ctx, az);
        if (target) {
          const from = phase.phase === 'flight' && !reducedMotion ? r.tour.flightFrom : null;
          const pose = from ? interpolatePose(from, target, phase.t) : target;
          // A flight cut directly to its target has already reached that stop.
          if (phase.phase === 'flight' && !from) phase.t = 1;
          r.tour.lastPhase = phase;
          r.lastPose = pose;
          frame.cameraPositionKm = pose.positionKm;
          camera.position.set(0, 0, 0);
          camera.quaternion.setFromRotationMatrix(writeMatrix4(lookRotation(pose.positionKm, pose.lookAtKm, pose.up), matrix));
          return;
        }
      }
    }
    if (r.tour) {
      // Hand Orbit the nearer stop of the last rendered flight.
      const last = r.tour.lastPhase;
      const current = r.tour.stops[tourExitStopIndex(last?.index ?? 0, last)];
      if (!overrideNow) r.orbit.enter(r.lastPose, ctx, current?.targetId);
      // The view store is left alone: a key 2 that ended the tour has already asked for Follow, and the normal path below enters it from this pose.
      r.activeView = 'orbit';
      r.tour = null;
      r.transition = null;
    }
    const { view, style, coRotate, focusRequest } = useViewStore.getState();
    const { selectedId: chosenId, objectId } = useSelectionStore.getState();
    const selectedId = chosenId && pending(chosenId) ? null : chosenId;
    /** What Orbit and Follow centre on: the selected body or the picked object. */
    const subjectId = selectedId ?? (objectId !== null ? objectPivot(objectId) : null);
    const startTransition = () => {
      if (r.lastPose) r.transition = { from: r.lastPose, startedAt: now };
    };
    const exploreState = useExploreStore.getState();
    const exploreBody = exploreState.active ? exploreState.bodyId : null;
    if (exploreBody && (!r.explore || r.explore.bodyId !== exploreBody)) {
      // Entering Explore (or another body while in it): save the pose once, then frame the body from the current direction.
      const saved = r.explore?.saved ?? { view: r.activeView, orbit: r.orbit.getState(), follow: r.follow.getState() };
      if (r.orbit.getState().targetId !== exploreBody || r.activeView !== 'orbit') r.orbit.enter(r.lastPose, ctx, exploreBody);
      const st = r.orbit.getState();
      r.orbit.restore({ ...st, panOffsetKm: [0, 0, 0] });
      // A portrait phone frames from further back, so the body's whole width fits.
      const aspect = gl.domElement.clientWidth / Math.max(gl.domElement.clientHeight, 1);
      // Open on the sunlit side (the Sun itself keeps its direction).
      const sunId = catalog.bodies.find((b) => b.category === 'star')?.id ?? null;
      const azimuthRad = exploreEntryAzimuth(exploreBody, sunId, ctx.bodyPosition(exploreBody) ?? [0, 0, 0], (sunId && ctx.bodyPosition(sunId)) || [0, 0, 0], st.azimuthRad);
      r.orbit.setView({ distanceKm: ctx.bodyRadiusKm(exploreBody) * exploreFrameRadii(frame.fovRad, aspect), azimuthRad, elevationRad: st.elevationRad + EXPLORE_CAMERA.tiltRad });
      const body = catalog.bodyById.get(exploreBody);
      const outerRing = body ? ringRadii(body)?.outer : undefined;
      // lastFeatureSeq starts at 0: a selection always belongs to this session (enter clears it), even one made before the first frame.
      r.explore = { bodyId: exploreBody, up: orbitUp(azimuthRad, st.elevationRad) as [number, number, number], aspect, turn: null, lastFeatureSeq: 0, fieldsTurned: false, studio: false, closedRadius: Math.max(STAGE_SIZES.globeRadius, outerRing ?? 0), chapterInset: 0, sheetInset: 0, maxKm: Infinity, saved };
      r.activeView = 'orbit';
      // A URL that opens Explore starts there; any other entry flies.
      if (!overrideNow) startTransition();
    }
    if (r.explore) {
      if (!exploreBody && frame.explore === null) {
        // The interior has closed: put the camera back where it was before Explore.
        const { saved } = r.explore;
        r.orbit.restore(saved.orbit);
        r.follow.restore(saved.follow);
        r.activeView = saved.view;
        r.explore = null;
        frame.exploreCamera = null;
        startTransition();
      } else {
        const id = r.explore.bodyId;
        const radius = ctx.bodyRadiusKm(id);
        const aspectNow = gl.domElement.clientWidth / Math.max(gl.domElement.clientHeight, 1);
        if (Math.abs(aspectNow - r.explore.aspect) > 1e-3) {
          // The screen turned (or the window was resized): the framing for the new shape is a floor on the distance.
          r.orbit.setView({ distanceKm: reframeDistanceKm(r.orbit.getState().distanceKm, radius, frame.fovRad, r.explore.aspect, aspectNow) });
          r.explore.aspect = aspectNow;
        }
        // Orbit and zoom only: a pan would move the body off centre stage.
        const deltas = exploreInput(input.consume());
        r.orbit.update(deltas, ctx);
        const studio = exploreState.active && exploreState.view === 'studio';
        if (studio !== r.explore.studio) {
          r.explore.studio = studio;
          const { azimuthRad, elevationRad } = r.orbit.getState();
          const from = { azimuthRad, elevationRad };
          // Each Studio visit replaces any previous feature or Fields turn. Leaving cancels its entry move.
          r.explore.turn = studio ? { from, to: studioEntryView(from, r.explore.up), startedAt: now, seq: 0 } : null;
        }
        // The turn to a selected feature (Surface tab only). Rotate or zoom input cancels it; that frame the user's input stands.
        const plan = featureTurnPlan(exploreState.view, exploreState.selectedFeatureId, exploreState.featureSeq, r.explore.lastFeatureSeq);
        if (plan === 'cancel' || (r.explore.turn && !fieldsTurnKept(exploreState.view, r.explore.turn.seq))) r.explore.turn = null;
        if (plan === 'request') {
          const { latLon, pending } = featureLatLon(id, exploreState.selectedFeatureId!);
          const orientation = frame.bodyOrientation.get(id);
          // An id the ready details do not know is dropped by the overlay; nothing is retried for it.
          if (!pending && !latLon) r.explore.lastFeatureSeq = exploreState.featureSeq;
          if (latLon && orientation) {
            const cur = r.orbit.getState();
            r.explore.turn = {
              from: { azimuthRad: cur.azimuthRad, elevationRad: cur.elevationRad },
              to: featureView(apply(orientation, surfaceDirection(latLon.latDeg, latLon.lonDegE))),
              startedAt: now,
              seq: exploreState.featureSeq,
            };
            r.explore.lastFeatureSeq = exploreState.featureSeq;
          }
        }
        // Fields: once its details are known, a body with a drawn field turns so the Sun is to the side (the magnetosphere
        // side-on, the tail to one side). Once per visit to the tab; input cancels it, as any turn.
        const detailsEntry = useDetailsStore.getState().entries[id];
        const details = detailsEntry?.status === 'ready' ? detailsEntry.details : null;
        const fields = fieldsFrame(details);
        if (exploreState.view !== 'fields') r.explore.fieldsTurned = false;
        else if (!r.explore.fieldsTurned && detailsEntry && detailsEntry.status !== 'loading') {
          r.explore.fieldsTurned = true;
          const sunId = catalog.bodies.find((b) => b.category === 'star')?.id;
          const sunKm = sunId && sunId !== id ? ctx.bodyPosition(sunId) : undefined;
          const bodyKm = ctx.bodyPosition(id);
          if (fields.frame > 1 && sunKm && bodyKm) {
            const cur = r.orbit.getState();
            const from = { azimuthRad: cur.azimuthRad, elevationRad: cur.elevationRad };
            r.explore.turn = { from, to: { azimuthRad: fieldsAzimuth(bodyKm, sunKm, cur.azimuthRad), elevationRad: cur.elevationRad }, startedAt: now, seq: -1 };
          }
        }
        const hasInput = deltas.rotateX !== 0 || deltas.rotateY !== 0 || deltas.zoom !== 0 || (studio && input.pointerDown());
        const reducedMotion = prefersReducedMotion();
        const step = advanceTurn(r.explore.turn, now, hasInput, reducedMotion);
        r.explore.turn = step.turn;
        if (step.view) r.orbit.setView(step.view);
        const movement = { turning: step.view !== null || r.transition !== null, input: hasInput, reducedMotion };
        const drift = stagedDriftRad(chapterDriftRad(delta, { ...movement, playing: chapterPlayingFor(id) }), studioTurnRad(delta, { ...movement, studio }));
        if (drift !== 0) {
          const current = r.orbit.getState();
          r.orbit.setView(studio ? studioOrbitView(current, r.explore.up, drift) : { azimuthRad: current.azimuthRad + drift });
        }
        const st = r.orbit.getState();
        // The scene's view (it lags the store's while one view closes before the next opens).
        const shown = frame.explore?.bodyId === id ? frame.explore : null;
        const onFields = shown?.view === 'fields';
        // The outer zoom limit; on Fields it is raised where the frame is capped, so the zoom-out shows the whole field.
        const maxKm = radius * (onFields ? fieldsMaxOrbitRadii(fields) : EXPLORE_CAMERA.maxRadii);
        if (maxKm < r.explore.maxKm - 1e-6 && st.distanceKm > maxKm) startTransition();
        r.explore.maxKm = maxKm;
        r.orbit.setView({ distanceKm: Math.min(st.distanceKm, maxKm) });
        let pose = r.orbit.update(NO_INPUT, ctx);
        if (studio) pose = { ...pose, up: r.explore.up };
        // Follow the two panels separately; the chapter bar can stay visible across a view switch.
        const chapterInset = useChapterStore.getState().bodyId === id ? exploreState.chapterInsetBottom : 0;
        r.explore.chapterInset = approachInset(r.explore.chapterInset, chapterInset, delta, reducedMotion);
        r.explore.sheetInset = approachInset(r.explore.sheetInset, onFields ? exploreState.insetBottom : 0, delta, reducedMotion);
        // Look at the middle of what is drawn (the exploded caps rise above the centre), and step back while the stack is
        // taller than the body, so the whole stack stays in frame with room for the labels. Fields fits its frame both
        // ways, above the phone sheet, and the step-back falls away as the user zooms in.
        if (shown) {
          const shift = scale(shown.upWorld, shown.shiftRadii * (frame.bodyRenderRadiusKm.get(id) ?? radius));
          const aspect = gl.domElement.clientWidth / Math.max(gl.domElement.clientHeight, 1);
          const inset = exploreBottomInset(r.explore.chapterInset, r.explore.sheetInset, onFields ? shown.progress : 0);
          let fit = onFields
            ? fieldsZoomFit(fieldsFitScale(shown.halfHeightRadii, frame.fovRad, aspect, inset), r.orbit.getState().distanceKm / radius, exploreFrameRadii(frame.fovRad, aspect))
            : exploreFitScale(shown.halfHeightRadii, frame.fovRad, aspect, inset);
          if (style === 'exhibit' && exploreState.active && shown.view === 'whole' && (studio || exploreState.view === 'whole')) {
            // A ringed model extends beyond the glass. Keep its entire silhouette in the free viewport at entry zoom.
            const radiusFromAim = r.explore.closedRadius + Math.abs(shown.shiftRadii);
            fit = Math.max(fit, closedExhibitFitScale(radiusFromAim, frame.fovRad, aspect, inset));
          }
          // Scale the rendered orbit only. Switching tabs or quitting Studio restores the underlying zoom exactly.
          const distanceFactor = studio ? STUDIO_CAMERA.distanceFactor : 1;
          const back = scale(sub(pose.positionKm, pose.lookAtKm), fit * distanceFactor - 1);
          pose = { ...pose, positionKm: add(add(pose.positionKm, shift), back), lookAtKm: add(pose.lookAtKm, shift) };
          if (inset > 0) {
            const off = fieldsInsetOffset(pose.positionKm, pose.lookAtKm, pose.up, inset, frame.fovRad);
            pose = { ...pose, positionKm: add(pose.positionKm, off), lookAtKm: add(pose.lookAtKm, off) };
          }
        }
        frame.exploreCamera = { upWorld: r.explore.up, toCameraWorld: offsetDirection(st.azimuthRad, st.elevationRad) };
        if (r.transition) {
          const s = prefersReducedMotion() ? 1 : (now - r.transition.startedAt) / TRANSITION_SECONDS;
          pose = interpolatePose(r.transition.from, pose, s);
          if (s >= 1) r.transition = null;
        }
        r.lastPose = pose;
        r.lastSelectedId = subjectId;
        frame.cameraPositionKm = pose.positionKm;
        camera.position.set(0, 0, 0);
        camera.quaternion.setFromRotationMatrix(writeMatrix4(lookRotation(pose.positionKm, pose.lookAtKm, pose.up), matrix));
        return;
      }
    }

    const entered = view !== r.activeView;
    if (entered) {
      keys.current.clear();
      if (view === 'fly') r.fly = enterFly((overrideNow ? null : r.lastPose) ?? r.orbit.update(NO_INPUT, ctx));
      if (view === 'ground') r.ground = { yaw: 0, pitch: 0 };
      if (view === 'follow') r.follow.enter(r.lastPose, ctx, subjectId ?? r.orbit.getState().targetId);
      else if (view === 'orbit') r.orbit.enter(r.lastPose, ctx, r.activeView === 'follow' ? r.follow.getState().targetId : subjectId ?? 'sun');
      r.activeView = view;
      startTransition();
    }
    if (view === 'follow' && subjectId && subjectId !== r.lastSelectedId && subjectId !== r.follow.getState().targetId) {
      r.follow.setTarget(subjectId, ctx);
      startTransition();
    }
    r.lastSelectedId = subjectId;
    if (focusRequest && focusRequest.seq !== r.lastFocusSeq && !pending(focusRequest.bodyId)) {
      r.lastFocusSeq = focusRequest.seq;
      if (view === 'orbit') {
        r.orbit.focus(focusRequest.bodyId, ctx);
        startTransition();
      } else {
        const object = pivotObject(focusRequest.bodyId);
        if (object !== null) useSelectionStore.getState().selectObject(object);
        else useSelectionStore.getState().select(focusRequest.bodyId);
      }
    }
    if (coRotate !== r.lastCoRotate) {
      r.follow.setCoRotate(coRotate, ctx);
      r.lastCoRotate = coRotate;
    }

    // A body with no position at this date is placed at its parent's centre, or the Sun's. Look at that parent instead.
    const sunId = catalog.bodies.find((b) => b.category === 'star')?.id ?? catalog.bodies[0]!.id;
    const placed = (id: string): string => (frame.bodyUnknown.has(id) ? placed(catalog.bodyById.get(id)?.parentId ?? sunId) : id);
    if (view === 'orbit' || view === 'follow') {
      // The pivot is separate from the selection: it stays after Deselect, so a filter can hide it with nothing selected.
      const pivot = (view === 'follow' ? r.follow : r.orbit).getState().targetId;
      const drawn = (id: string | null) => id !== null && (pivotObject(id) !== null ? ctx.bodyPosition(id) !== undefined
        : visible.bodyById.has(id) && !frame.bodyUnknown.has(id));
      if (pivot !== sunId && !drawn(pivot)) {
        const next = [subjectId, placed(pivot)].find(drawn) ?? sunId;
        r.orbit.focus(next, ctx);
        if (next === sunId) r.orbit.setView({ distanceKm: INITIAL_DISTANCE_KM });
        r.activeView = 'orbit';
        if (view === 'follow') useViewStore.getState().setView('orbit');
        startTransition();
        // `view` can still say Follow in this frame, so the new pivot is drawn from the next one.
        return;
      }
    }

    const deltas = input.consume();
    let pose: CameraPose;
    if (view === 'ground') {
      const body = selectedId ? catalog.bodyById.get(selectedId) : undefined;
      const rotation = body && ctx.bodyOrientation(body.id);
      if (!body || !hasGround(body) || !rotation || frame.bodyUnknown.has(body.id)) {
        useViewStore.getState().setView('orbit');
        return;
      }
      const { latitude, longitude } = useViewStore.getState();
      turn(r.ground, deltas, keys.current, Math.min(.1, delta));
      pose = groundPose(body, ctx.bodyPosition(body.id)!, rotation, latitude, longitude, r.ground);
    } else if (view === 'fly') {
      // Refilled in place each frame: no allocation while flying.
      const obstacles = flyObstacles.list;
      obstacles.length = 0;
      natural.bodies.forEach((b, i) => {
        const centre = ctx.bodyPosition(b.id);
        if (!centre || frame.bodyUnknown.has(b.id)) return;
        const o = flyObstacles.pool[i]!;
        o.centre = centre;
        o.radius = b.shape.equatorialRadiusKm;
        obstacles.push(o);
      });
      const touch = Math.max(-1, Math.min(1, -deltas.zoom / 16));
      pose = flyPose(r.fly, deltas, keys.current, delta, obstacles, useViewStore.getState().throttle + touch);
    } else if (view === 'top') {
      const parent = natural.bodies[0]?.parentId;
      const singleSystem = parent && natural.bodies.every(b => b.parentId === parent);
      const fitSeq = useViewStore.getState().fitSeq;
      // A dot picked in Top-down leaves the view where it is, until a filter or Fit asks for a new one.
      const held = objectId !== null && !entered && r.top.fitSeq === fitSeq && r.top.visible === natural && r.top.target ? r.top.target : null;
      // A spacecraft is seen from above its planet, or the Sun.
      const chosen = selectedId ? catalog.bodyById.get(selectedId) : undefined;
      const over = isCraft(chosen) ? nearCentre(chosen.orbit, frame.jdTdb)?.centreId ?? sunId : selectedId;
      const id = placed(over ?? held ?? (singleSystem ? parent : 'sun'));
      // Time can change a distance filter's result. Frame the new set only while the reader has not moved the view.
      if (id !== r.top.target || r.top.fitSeq !== fitSeq || (natural !== r.top.visible && !r.top.moved)) {
        const hidden = useLayers.getState().hidden;
        // Frame the system, with room for its labels, in the area the header, controls, drawer and bottom bar leave free.
        const viewport = { width: gl.domElement.clientWidth, height: gl.domElement.clientHeight };
        const free = labelSafeRect(largestFreeRect(viewport.width, viewport.height, panelRects(gl.domElement)));
        const fit = topSystemFit(natural, id, frame.jdTdb, !hidden.has('orbits'), !hidden.has('moon-orbits'),
          frame.fovRad, viewport, free, overrideNow ? override?.distanceKm : undefined, frame.bodyPositionsKm);
        r.top = { target: id, fitSeq, moved: false, visible: natural, ...fit };
      }
      if (deltas.zoom || deltas.rotateX || deltas.rotateY || deltas.panX || deltas.panY) r.top.moved = true;
      pose = topPose(r.top, ctx.bodyPosition(id) ?? [0, 0, 0], deltas, frame.fovRad, gl.domElement.clientHeight, ctx.bodyRadiusKm(id) * 1.2);
    } else {
      pose = (view === 'follow' ? r.follow : r.orbit).update(deltas, ctx);
    }
    // In a close-up the spacecraft stands in the part of the screen that no panel covers.
    const closeId = (view === 'orbit' || view === 'follow') && useSpacecraft.getState().closeUpId;
    const c = r.closeUp;
    if (closeId && closeId === (view === 'follow' ? r.follow : r.orbit).getState().targetId) {
      if (now - c.readAt > 0.25) {
        const { free, viewport } = freeArea(gl.domElement);
        c.goal = freeCentre(free, viewport);
        c.readAt = now;
      }
    } else c.goal = [0, 0];
    const step = prefersReducedMotion() || overrideNow ? 1 : 1 - Math.exp(-delta * 6);
    c.px = [c.px[0] + (c.goal[0] - c.px[0]) * step, c.px[1] + (c.goal[1] - c.px[1]) * step];
    const centreKm = (view === 'orbit' || view === 'follow') && ctx.bodyPosition((view === 'follow' ? r.follow : r.orbit).getState().targetId);
    if (centreKm && Math.hypot(...c.px) > 0.5) {
      pose = shiftPose(pose, centreKm, c.px, { width: gl.domElement.clientWidth, height: gl.domElement.clientHeight }, frame.fovRad);
    }
    if (view === 'ground' || view === 'fly') r.transition = null;
    if (r.transition) {
      const s = prefersReducedMotion() ? 1 : (now - r.transition.startedAt) / TRANSITION_SECONDS;
      pose = interpolatePose(r.transition.from, pose, s);
      if (s >= 1) r.transition = null;
    }
    r.lastPose = pose;
    frame.cameraPositionKm = pose.positionKm;
    camera.position.set(0, 0, 0);
    camera.quaternion.setFromRotationMatrix(writeMatrix4(lookRotation(pose.positionKm, pose.lookAtKm, pose.up), matrix));
  }, -1);

  return null;
}
