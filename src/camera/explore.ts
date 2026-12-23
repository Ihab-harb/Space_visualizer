import type { BodyDetails } from '../core/details/schema';
import { magneticAxis } from '../core/fields/dipole';
import { drawnShells } from '../core/fields/magnetopause';
import { DEG } from '../core/math/angles';
import { add, cross, dot, length, normalize, scale, sub, type Vec3 } from '../core/math/vec3';
import type { ExploreView } from '../state/exploreStore';
import { MIN_SURFACE_FACTOR, offsetDirection } from './orbitController';
import type { InputDeltas } from './types';
import { litAzimuth } from './tour';

/**
 * Explore framing (spec §3.3, Task 6). On entry the camera keeps its direction, moves to FRAME_RADII body radii (the whole
 * body, exploded caps included, with room for labels) and drops TILT below the view it had, so the bases of the lifted caps
 * show (mockup B). Distance limits: the core is reachable at the closest (orbit's 1.2 radii floor), the whole body stays in
 * view at the widest.
 */
export const EXPLORE_CAMERA = {
  frameRadii: 3.4,
  maxRadii: 9,
  tiltRad: -22 * DEG,
} as const;

/** Screen-up of an orbit view at (azimuth, elevation) about ecliptic north: the explode axis captured at entry. */
export function orbitUp(azimuthRad: number, elevationRad: number): Vec3 {
  const se = Math.sin(elevationRad);
  return [-se * Math.cos(azimuthRad), -se * Math.sin(azimuthRad), Math.cos(elevationRad)];
}

/**
 * Half-height (body radii) of a drawn model that still fits at the entry framing with room for the top switch and the bottom
 * strip. The whole body (1) fits with room to spare; a taller Exploded stack makes the camera step back (Task 8).
 */
export const EXPLORE_FIT_HALF_HEIGHT = 1.05;

/**
 * How far to step the camera back (a factor on its distance from the look-at point) so a model of `halfHeightRadii` fits as
 * well as the whole body does. 1 when it already fits; a portrait phone, framed from further back, needs less.
 */
export function exploreFitScale(halfHeightRadii: number, fovRad: number, aspect: number, insetFrac = 0): number {
  if (!(halfHeightRadii > 0)) return 1;
  const entry = exploreFrameRadii(fovRad, aspect);
  const inset = Number.isFinite(insetFrac) ? Math.min(0.9, Math.max(0, insetFrac)) : 0;
  return Math.max(1, ((halfHeightRadii / EXPLORE_FIT_HALF_HEIGHT) * EXPLORE_CAMERA.frameRadii) / (entry * (1 - inset)));
}

/**
 * At the entry zoom, fit a closed exhibit from every orbit angle. The sphere enclosing its rim (or its outermost
 * ring) touches the limiting perspective plane at distance radius / sin(half field of view).
 */
export function closedExhibitFitScale(radiusFromAim: number, fovRad: number, aspect: number, inset: number): number {
  const entry = exploreFrameRadii(fovRad, aspect);
  const halfFov = fovRad / 2;
  const sideClearance = Math.sin(Math.atan(aspect * Math.tan(halfFov)));
  // The chapter inset translates the target up; the top plane keeps the camera's original slope.
  const topClearance = (1 - inset) * Math.sin(halfFov);
  const clearance = Math.min(sideClearance, topClearance);
  return clearance > 0 ? Math.max(1, radiusFromAim / (entry * clearance)) : 1;
}

/** Room around the magnetosphere in the Fields framing (spec §4). */
export const FIELDS_FRAME_MARGIN = 1.15;

/**
 * The most the Fields entry framing fits, in body radii before the margin. Earth (a 10-radii nose) fits whole; Jupiter's
 * 98-radii nose would leave its globe a dot, so it opens on its inner shells (to L = 12) with the globe clearly visible, and
 * the zoom-out reaches the whole magnetosphere (`fieldsMaxOrbitRadii`).
 */
export const FIELDS_FRAME_CAP_RADII = 12;

/**
 * What the Fields view fits (body radii, half-size): `full` is the larger of the outermost drawn field line and the
 * magnetopause nose, with the margin; `frame` is the same capped at FIELDS_FRAME_CAP_RADII, the entry framing. Both are 1
 * for a body with nothing drawn (no dipole, or a dipole whose axis is not drawn, as in FieldsModel).
 */
export function fieldsFrame(details: BodyDetails | null): { frame: number; full: number } {
  if (!details || !magneticAxis(details.bodyId, details.magnetosphere)) return { frame: 1, full: 1 };
  const nose = details.fields?.magnetopause?.noseRadii ?? null;
  const shells = drawnShells(nose);
  const extent = Math.max(shells[shells.length - 1] ?? 0, nose ?? 0);
  return { frame: FIELDS_FRAME_MARGIN * Math.min(extent, FIELDS_FRAME_CAP_RADII), full: FIELDS_FRAME_MARGIN * extent };
}

/**
 * How far to step the camera back on Fields (a factor on the entry distance) so a frame of `frameRadii` fits both ways: the
 * height on a landscape screen, the width on a portrait one, and on a phone only the free area above the card's sheet
 * (`insetFrac`, the sheet's share of the screen height). Never closer than the entry framing.
 */
export function fieldsFitScale(frameRadii: number, fovRad: number, aspect: number, insetFrac: number): number {
  const inset = Number.isFinite(insetFrac) ? Math.max(0, insetFrac) : 0;
  if (!(frameRadii > 0) || !(fovRad > 0) || !(aspect > 0) || inset >= 1) return 1;
  // The free area's half-width and half-height, in units of tan(fov / 2) x distance: aspect and 1 - inset. The smaller binds.
  const distance = frameRadii / (Math.tan(fovRad / 2) * Math.min(aspect, 1 - inset));
  return Math.max(1, distance / exploreFrameRadii(fovRad, aspect));
}

/**
 * The Fields step-back at an orbit distance (body radii): the full fit at the entry distance and beyond, falling to 1 at the
 * orbit's 1.2-radii floor, so the zoom-in reaches near the surface (spec §4: rotation and zoom stay). Continuous; the camera
 * distance (orbit times this) grows steadily with the orbit.
 */
export function fieldsZoomFit(fit: number, orbitRadii: number, entryRadii: number): number {
  const span = entryRadii - MIN_SURFACE_FACTOR;
  const u = span > 0 ? Math.min(1, Math.max(0, (orbitRadii - MIN_SURFACE_FACTOR) / span)) : 1;
  return 1 + (fit - 1) * u;
}

/** The orbit's outer limit on Fields (body radii): raised where the frame is capped, so the zoom-out shows it all. */
export function fieldsMaxOrbitRadii(f: { frame: number; full: number }): number {
  return EXPLORE_CAMERA.maxRadii * Math.max(1, f.full / f.frame);
}

/**
 * The Fields view's azimuth: across the Sun line, so the magnetosphere is seen side-on with the tail to one side. Of the
 * two sides, the one nearer the current azimuth.
 */
export function fieldsAzimuth(bodyKm: Vec3, sunKm: Vec3, currentAzimuthRad: number): number {
  const sunAz = Math.atan2(sunKm[1] - bodyKm[1], sunKm[0] - bodyKm[0]);
  const gap = (a: number) => Math.abs(Math.atan2(Math.sin(a - currentAzimuthRad), Math.cos(a - currentAzimuthRad)));
  const a = sunAz + Math.PI / 2;
  const b = sunAz - Math.PI / 2;
  return gap(a) <= gap(b) ? a : b;
}

/**
 * The shift (km) for both the camera and its look-at that puts the look-at point at the middle of the free area above a
 * bottom sheet covering `insetFrac` of the screen: toward the camera's screen-down by insetFrac * tan(fov / 2) * distance.
 */
export function fieldsInsetOffset(positionKm: Vec3, lookAtKm: Vec3, up: Vec3, insetFrac: number, fovRad: number): Vec3 {
  if (!(insetFrac > 0)) return [0, 0, 0];
  const view = sub(lookAtKm, positionKm);
  const d = length(view);
  if (!(d > 0)) return [0, 0, 0];
  const fwd = scale(view, 1 / d);
  const screenUp = sub(up, scale(fwd, dot(up, fwd)));
  const n = length(screenUp);
  if (!(n > 1e-9)) return [0, 0, 0];
  return scale(screenUp, -(insetFrac * Math.tan(fovRad / 2) * d) / n);
}

/** Only the Fields sheet moves into frame with the field. A visible chapter bar spans the transition. */
export function exploreBottomInset(chapterInset: number, sheetInset: number, fieldsProgress: number): number {
  return Math.max(chapterInset, sheetInset * fieldsProgress);
}

/** Per second: how fast the camera follows a change in a bottom panel's height (about 0.4 s to settle). */
const INSET_RATE = 8;

/** One frame of the camera following the sheet's height; reduced motion cuts to it. */
export function approachInset(current: number, target: number, dtSeconds: number, reducedMotion: boolean): number {
  if (reducedMotion) return target;
  if (!(dtSeconds >= 0)) return current;
  return current + (target - current) * (1 - Math.exp(-dtSeconds * INSET_RATE));
}

/** Half the body's width the framing keeps in view, in body radii (the body plus a little room either side). */
const FIT_HALF_WIDTH_RADII = 1.2;

/**
 * Entry distance in body radii for a vertical field of view and a screen aspect (width / height). Landscape screens keep
 * FRAME_RADII; a portrait phone moves back until the body's whole width fits (spec §3.3: the whole body in view).
 */
export function exploreFrameRadii(fovRad: number, aspect: number): number {
  if (!(aspect > 0) || !(fovRad > 0)) return EXPLORE_CAMERA.frameRadii;
  const fit = FIT_HALF_WIDTH_RADII / (Math.tan(fovRad / 2) * aspect);
  return Math.min(EXPLORE_CAMERA.maxRadii, Math.max(EXPLORE_CAMERA.frameRadii, fit));
}

/** Explore's camera input: orbit and zoom only. Pan is dropped, so the body stays centre stage (spec §3.3). */
export function exploreInput(d: InputDeltas): InputDeltas {
  return { ...d, panX: 0, panY: 0 };
}

/**
 * The orbit distance after the screen's aspect changes in Explore (a phone turned). When the new shape needs more room than the
 * old one (landscape to portrait), its entry framing becomes a floor, so the whole body fits again; a user who zoomed out
 * further keeps their distance. A change that needs no more room keeps the user's zoom.
 */
export function reframeDistanceKm(distanceKm: number, radiusKm: number, fovRad: number, prevAspect: number, aspect: number): number {
  const need = exploreFrameRadii(fovRad, aspect);
  if (need <= exploreFrameRadii(fovRad, prevAspect) + 1e-9) return distanceKm;
  return Math.max(distanceKm, radiusKm * need);
}

/** Seconds the view takes to turn to a selected surface feature. */
export const FEATURE_TURN_SECONDS = 0.8;
/** A polar feature is viewed from 70 degrees, not from straight above (the orbit's up is ecliptic north). */
export const FEATURE_MAX_ELEVATION_RAD = (70 * Math.PI) / 180;

interface OrbitAngles {
  azimuthRad: number;
  elevationRad: number;
}

/** Entry azimuth: the sunlit side (the tour's lit azimuth), or the current one for the Sun itself or with no Sun. */
export function exploreEntryAzimuth(bodyId: string, sunId: string | null, bodyKm: Vec3, sunKm: Vec3, currentAzimuthRad: number): number {
  if (sunId === null || bodyId === sunId) return currentAzimuthRad;
  return litAzimuth(bodyKm, sunKm);
}

/** The camera angles that look straight at a point on the body, given its unit direction in world axes. */
export function featureView(directionWorld: Vec3): OrbitAngles {
  const elevation = Math.asin(Math.min(1, Math.max(-1, directionWorld[2])));
  return {
    azimuthRad: Math.atan2(directionWorld[1], directionWorld[0]),
    elevationRad: Math.min(FEATURE_MAX_ELEVATION_RAD, Math.max(-FEATURE_MAX_ELEVATION_RAD, elevation)),
  };
}

/** The view at eased progress t (0..1); the azimuth takes the short way round. Exactly `to` at t >= 1. */
export function turnStep(from: OrbitAngles, to: OrbitAngles, t: number): OrbitAngles {
  if (t >= 1) return { azimuthRad: to.azimuthRad, elevationRad: to.elevationRad };
  const u = Math.max(0, t);
  const e = u * u * (3 - 2 * u);
  const TAU = 2 * Math.PI;
  let d = (to.azimuthRad - from.azimuthRad) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return { azimuthRad: from.azimuthRad + d * e, elevationRad: from.elevationRad + (to.elevationRad - from.elevationRad) * e };
}

export interface FeatureTurn {
  from: OrbitAngles;
  to: OrbitAngles;
  startedAt: number;
  seq: number;
}

/**
 * What the camera does about the turn this frame: 'cancel' on an interior view (a turn in progress ends), 'request' to
 * start one for a selection not yet turned to, else 'keep' (an unfinished turn runs on, none is started). Fields keeps its
 * own turn to the side-on view running.
 */
export function featureTurnPlan(view: ExploreView, selectedFeatureId: string | null, featureSeq: number, lastFeatureSeq: number): 'cancel' | 'request' | 'keep' {
  if (view === 'exploded' || view === 'section') return 'cancel';
  return selectedFeatureId !== null && featureSeq !== lastFeatureSeq ? 'request' : 'keep';
}

export function fieldsTurnKept(view: ExploreView, turnSeq: number): boolean {
  return turnSeq !== -1 || view === 'fields';
}

/**
 * One frame of the turn: the next turn (null when done or cancelled) and the view to apply (null for no change).
 * Input cancels the turn and leaves the view to the user; reduced motion cuts to the target.
 */
export function advanceTurn(turn: FeatureTurn | null, nowSeconds: number, hasInput: boolean, reducedMotion: boolean): { turn: FeatureTurn | null; view: OrbitAngles | null } {
  if (!turn || hasInput) return { turn: null, view: null };
  if (reducedMotion) return { turn: null, view: turnStep(turn.from, turn.to, 1) };
  const t = (nowSeconds - turn.startedAt) / FEATURE_TURN_SECONDS;
  if (t >= 1) return { turn: null, view: turnStep(turn.from, turn.to, 1) };
  return { turn, view: turnStep(turn.from, turn.to, t) };
}

/** How fast the view drifts round the body while a chapter plays: 1.5 degrees a second. */
export const CHAPTER_DRIFT_RAD_PER_S = 1.5 * DEG;

/** The azimuth to add this frame. None unless a chapter plays with no turn, no input and no reduced motion. */
export function chapterDriftRad(deltaS: number, o: { playing: boolean; turning: boolean; input: boolean; reducedMotion: boolean }): number {
  return driftRad(CHAPTER_DRIFT_RAD_PER_S, deltaS, o.playing, o);
}

export const STUDIO_CAMERA = { azimuthOffsetRad: 35 * DEG, elevationRad: 18 * DEG, distanceFactor: 1.15 } as const;
export const STUDIO_TURN_RAD_PER_S = 6 * DEG;

/** Turn about Explore's captured up. Keep the height above the floor during a drift, including after user input. */
export function studioOrbitView(current: OrbitAngles, up: Vec3, yaw: number, elevation?: number): OrbitAngles {
  const direction = offsetDirection(current.azimuthRad, current.elevationRad);
  const height = Math.min(1, Math.max(-1, dot(direction, up)));
  let right = cross(up, direction);
  if (length(right) < 1e-8) right = cross(up, Math.abs(up[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
  right = normalize(right);
  const forward = cross(right, up);
  const pitch = elevation ?? Math.asin(height);
  const horizontal = add(scale(forward, Math.cos(yaw)), scale(right, Math.sin(yaw)));
  const target = add(scale(horizontal, Math.cos(pitch)), scale(up, Math.sin(pitch)));
  const difference = Math.atan2(target[1], target[0]) - current.azimuthRad;
  return {
    azimuthRad: current.azimuthRad + Math.atan2(Math.sin(difference), Math.cos(difference)),
    elevationRad: Math.atan2(target[2], Math.hypot(target[0], target[1])),
  };
}

export function studioEntryView(current: OrbitAngles, up: Vec3 = [0, 0, 1]): OrbitAngles {
  return studioOrbitView(current, up, STUDIO_CAMERA.azimuthOffsetRad, STUDIO_CAMERA.elevationRad);
}

function driftRad(rate: number, deltaS: number, enabled: boolean, o: { turning: boolean; input: boolean; reducedMotion: boolean }): number {
  if (!enabled || o.turning || o.input || o.reducedMotion || !Number.isFinite(deltaS)) return 0;
  return rate * Math.min(Math.max(deltaS, 0), 0.1);
}

export function studioTurnRad(deltaS: number, o: { studio: boolean; turning: boolean; input: boolean; reducedMotion: boolean }): number {
  return driftRad(STUDIO_TURN_RAD_PER_S, deltaS, o.studio, o);
}

export function stagedDriftRad(chapterDrift: number, studioTurn: number): number {
  return Math.max(chapterDrift, studioTurn);
}
