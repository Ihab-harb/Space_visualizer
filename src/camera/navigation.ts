import type { Body } from '../core/catalog/schema';
import { equatorialRatio, surfaceDirection, surfaceNormal, surfacePoint } from '../core/frames/surfacePoint';
import { apply, type Mat3 } from '../core/math/mat3';
import { DEG } from '../core/math/angles';
import { add, cross, dot, length, normalize, scale, sub, type Vec3 } from '../core/math/vec3';
import type { CameraPose, InputDeltas } from './types';
import type { ViewId } from '../state/viewStore';
import { isTypingTarget, ownsNavigationKeys } from '../ui/keyTargets';

export function hasGround(body: Body | undefined) {
  return !!body?.rotation && (body.render.shader === 'earth' || body.render.shader === 'rocky');
}
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const FLY_KEYS = ['w', 'a', 's', 'd', 'r', 'v', 'Shift'];

/**
 * The key a From-body or Fly keydown holds, or null when it is not a movement key or not the camera's: in Explore, with a
 * browser modifier, or when a focused control uses the key itself (inputs, selects, sliders, tab lists and the like).
 */
export function heldKey(e: { key: string; target: EventTarget | null; altKey: boolean; ctrlKey: boolean; metaKey: boolean }, view: ViewId, exploring: boolean): string | null {
  if ((view !== 'fly' && view !== 'ground') || exploring || e.altKey || e.ctrlKey || e.metaKey) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  // Arrows stay with any control that uses them (sliders, selects, tab lists); letters and Shift only with text entry, so a
  // clicked checkbox or the time slider does not stop the flight.
  if (ARROWS.includes(key)) return ownsNavigationKeys(e.target) ? null : key;
  return view === 'fly' && FLY_KEYS.includes(key) && !isTypingTarget(e.target) ? key : null;
}

export interface LookAngles { yaw: number; pitch: number }
export function turn(angles: LookAngles, input: InputDeltas, keys: ReadonlySet<string>, dt: number) {
  angles.yaw += input.rotateX * .004 + (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))) * dt;
  angles.pitch = Math.max(-1.55, Math.min(1.55, angles.pitch - input.rotateY * .004 + (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))) * dt));
}

function gaze(forward: Vec3, right: Vec3, up: Vec3, angles: LookAngles): Vec3 {
  const horizontal = add(scale(forward, Math.cos(angles.yaw)), scale(right, Math.sin(angles.yaw)));
  return add(scale(horizontal, Math.cos(angles.pitch)), scale(up, Math.sin(angles.pitch)));
}

export function groundPose(body: Body, centre: Vec3, rotation: Mat3, lat: number, lon: number, angles: LookAngles): CameraPose {
  const a = body.shape.equatorialRadiusKm;
  const ratio = body.shape.polarRadiusKm / a;
  const d = surfaceDirection(lat, lon);
  const yRatio = equatorialRatio(body.shape);
  const up = surfaceNormal(d, ratio, yRatio);
  const east = normalize([-Math.sin(lon * DEG), yRatio * Math.cos(lon * DEG), 0]);
  const north = cross(up, east);
  const location = add(scale(surfacePoint(lat, lon, ratio, yRatio), a), scale(up, .002));
  const positionKm = add(centre, apply(rotation, location));
  return { positionKm, lookAtKm: add(positionKm, apply(rotation, gaze(north, east, up, angles))), up: apply(rotation, up) };
}

export interface FlyState extends LookAngles { position: Vec3 }
export function enterFly(pose: CameraPose): FlyState {
  const dir = normalize(sub(pose.lookAtKm, pose.positionKm));
  return { position: pose.positionKm, yaw: Math.atan2(dir[1], dir[0]), pitch: Math.asin(Math.max(-1, Math.min(1, dir[2]))) };
}
export interface Obstacle { centre: Vec3; radius: number }

export function flyPose(state: FlyState, input: InputDeltas, keys: ReadonlySet<string>, delta: number, obstacles: readonly Obstacle[], throttle: number): CameraPose {
  const dt = Math.min(delta, .1);
  // Positive yaw turns toward screen right. In ecliptic space that decreases azimuth.
  const angles = { yaw: -state.yaw, pitch: state.pitch };
  turn(angles, input, keys, dt);
  state.yaw = -angles.yaw;
  state.pitch = angles.pitch;
  const forward = surfaceDirection(state.pitch / DEG, state.yaw / DEG);
  const right: Vec3 = [Math.sin(state.yaw), -Math.cos(state.yaw), 0];
  const up = cross(right, forward);
  let altitude = Infinity;
  for (const body of obstacles) {
    const offset = sub(state.position, body.centre);
    let distance = length(offset);
    if (distance < body.radius * 1.2) {
      state.position = add(body.centre, scale(distance ? normalize(offset) : [1, 0, 0], body.radius * 1.2));
      distance = body.radius * 1.2;
    }
    // The altitude after the push sets the speed, so entering from the ground or a close orbit does not crawl and then jump.
    altitude = Math.min(altitude, Math.max(0, distance - body.radius));
  }
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b));
  const movement = add(add(scale(forward, axis('w', 's') + throttle), scale(right, axis('d', 'a'))), scale(up, axis('r', 'v')));
  const direction = normalize(movement);
  let step = ((Number.isFinite(altitude) ? altitude : 1e6) + 1) * dt * (keys.has('Shift') ? 8 : 1);
  // Clip the full swept segment, including steps that would emerge on the far side.
  for (const body of obstacles) {
    const origin = sub(state.position, body.centre);
    const toward = -dot(origin, direction);
    if (toward <= 0) continue;
    const across = cross(origin, direction);
    const discriminant = (1.2 * body.radius) ** 2 - dot(across, across);
    if (discriminant >= 0) step = Math.min(step, Math.max(0, toward - Math.sqrt(discriminant)));
  }
  state.position = add(state.position, scale(direction, step));
  return { positionKm: state.position, lookAtKm: add(state.position, forward), up };
}
