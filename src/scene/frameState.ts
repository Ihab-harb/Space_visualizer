import type { Body, EphemerisTable } from '../core/catalog/schema';
import { systemState } from '../core/ephemeris/system';
import { NO_MODEL, type BodyState } from '../core/ephemeris/types';
import { bodyFixedToEcliptic } from '../core/frames/rotation';
import { DEG } from '../core/math/angles';
import type { Mat3 } from '../core/math/mat3';
import { angleBetween, distance, length, sub, type Vec3 } from '../core/math/vec3';
import type { ScaleMode } from '../state/viewStore';
import { minPixelsFor, pixelsPerRadian, renderRadiusKm } from './scaleMode';
import { isInflated, satelliteHidden, systemShown } from './satelliteVisibility';
import { J2000_JD } from '../core/units';
import type { ExploreFrame } from './interior/exploreFrame';

/** Mutable per-frame cache shared by scene components (never stored in React state). */
export interface FrameState {
  jdTdb: number;
  cameraPositionKm: Vec3;
  bodyPositionsKm: Map<string, Vec3>;
  bodyInValidRange: Map<string, boolean>;
  bodyOrientation: Map<string, Mat3>;
  bodyRenderRadiusKm: Map<string, number>;
  /** Bodies hidden by missing positions, staging or readable scale. Orbit lines use the same decision. */
  bodyHidden: Set<string>;
  /** Bodies without a position model at the frame date. */
  bodyUnknown: Set<string>;
  viewportHeightPx: number;
  fovRad: number;
  /** Post-processing inputs written by the Sun effects (Task 6). */
  fx: { exposure: number; skyDim: number };
  /** The Explore interior on show this frame (shape documented in interior/exploreFrame.ts); null outside Explore. */
  explore: ExploreFrame | null;
  /**
   * Written by CameraSystem while Explore is framed: the explode axis captured at entry and the direction from the body to
   * where the camera is going (the orbit state, not the in-flight pose), so a Half-section faces the settled view.
   */
  exploreCamera: { upWorld: Vec3; toCameraWorld: Vec3 } | null;
}

export function createFrameState(): FrameState {
  return {
    jdTdb: J2000_JD,
    cameraPositionKm: [0, 0, 1e9],
    bodyPositionsKm: new Map(),
    bodyInValidRange: new Map(),
    bodyOrientation: new Map(),
    bodyRenderRadiusKm: new Map(),
    bodyHidden: new Set(),
    bodyUnknown: new Set(),
    viewportHeightPx: 800,
    fovRad: 50 * DEG,
    fx: { exposure: 1, skyDim: 1 },
    explore: null,
    exploreCamera: null,
  };
}

const states = new Map<string, BodyState>();

export function updateBodies(
  frame: FrameState,
  bodies: readonly Body[],
  tables: ReadonlyMap<string, EphemerisTable>,
  jdTdb: number,
): void {
  frame.jdTdb = jdTdb;
  systemState(bodies, tables, jdTdb, states);
  frame.bodyUnknown.clear();
  for (const body of bodies) {
    const state = states.get(body.id)!;
    frame.bodyPositionsKm.set(body.id, state.positionKm);
    frame.bodyInValidRange.set(body.id, state.inValidRange);
    if (state.tableId === NO_MODEL) frame.bodyUnknown.add(body.id);
    if (body.rotation) frame.bodyOrientation.set(body.id, bodyFixedToEcliptic(body.rotation, jdTdb));
  }
}

/** Called after camera movement, before orbit lines and labels. Parent meshes can run in either order. */
export function updateBodyDisplay(
  frame: FrameState, body: Body, parent: Body | undefined, relative: Vec3,
  mode: ScaleMode, selected: boolean, stagedHidden: boolean,
): number {
  const pxPerRad = pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
  const distanceKm = Math.max(length(relative), 1e-9);
  const radius = renderRadiusKm(body.shape.equatorialRadiusKm, distanceKm, mode, minPixelsFor(body.category), pxPerRad);
  frame.bodyRenderRadiusKm.set(body.id, radius);
  let hidden = stagedHidden || frame.bodyUnknown.has(body.id);
  if (!hidden && parent && !selected && mode === 'readable') {
    const parentPosition = frame.bodyPositionsKm.get(parent.id)!;
    const parentRel = sub(parentPosition, frame.cameraPositionKm);
    const parentDistance = Math.max(length(parentRel), 1e-9);
    const orbitRadiusPx = distance(frame.bodyPositionsKm.get(body.id)!, parentPosition) / parentDistance * pxPerRad;
    hidden = !systemShown({ orbitRadiusPx });
    if (!hidden) {
      const parentRadius = renderRadiusKm(parent.shape.equatorialRadiusKm, parentDistance, mode, minPixelsFor(parent.category), pxPerRad);
      hidden = satelliteHidden({
        separationPx: angleBetween(relative, parentRel) * pxPerRad,
        parentRadiusPx: parentRadius / parentDistance * pxPerRad,
        selfRadiusPx: radius / distanceKm * pxPerRad,
        selfInflated: isInflated(radius, body.shape.equatorialRadiusKm),
        parentInflated: isInflated(parentRadius, parent.shape.equatorialRadiusKm),
      });
    }
  }
  if (hidden) frame.bodyHidden.add(body.id);
  else frame.bodyHidden.delete(body.id);
  return radius;
}
