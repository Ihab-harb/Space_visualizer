import { add, cross, length, normalize, scale, sub, type Vec3 } from '../core/math/vec3';
import { largestFreeRect, panelRects, type ScreenRect } from './topDown';
import type { CameraPose } from './types';

export interface Viewport { width: number; height: number }

/** Pixels for one unit of distance off the axis, at a distance of one. */
const focal = (viewport: Viewport, fovRad: number) => Math.max(1, viewport.height) / (2 * Math.tan(fovRad / 2));

/** The distance at which something of this reach fills the free area. Thin booms may pass over its upper and lower edges. */
export function closeDistanceKm(radiusKm: number, free: ScreenRect, viewport: Viewport, fovRad: number): number {
  return radiusKm * focal(viewport, fovRad) / Math.max(40, Math.min(0.48 * free.width, 0.68 * free.height));
}

/** How far the middle of the free area lies from the middle of the view: right and down, in pixels. */
export function freeCentre(free: ScreenRect, viewport: Viewport): [number, number] {
  return [free.left + free.width / 2 - viewport.width / 2, free.top + free.height / 2 - viewport.height / 2];
}

/** Moves the camera and what it looks at sideways, so that `targetKm` appears that many pixels from the middle. It still turns about the target. */
export function shiftPose(pose: CameraPose, targetKm: Vec3, [rightPx, downPx]: readonly [number, number], viewport: Viewport, fovRad: number): CameraPose {
  const view = sub(targetKm, pose.positionKm), kmPerPx = length(view) / focal(viewport, fovRad);
  const right = normalize(cross(view, pose.up)), up = normalize(cross(right, view));
  const offset = add(scale(right, -rightPx * kmPerPx), scale(up, downPx * kmPerPx));
  return { ...pose, positionKm: add(pose.positionKm, offset), lookAtKm: add(pose.lookAtKm, offset) };
}

/** The part of the canvas that no panel covers. Reads the page, so not for every frame. */
export function freeArea(canvas: HTMLElement): { free: ScreenRect; viewport: Viewport } {
  const viewport = { width: canvas.clientWidth, height: canvas.clientHeight };
  return { free: largestFreeRect(viewport.width, viewport.height, panelRects(canvas)), viewport };
}
