import type { Catalog } from '../core/catalog/catalog';
import { orbitPolylineInto } from '../core/ephemeris/conic';
import { hasSolarOrbit, solarOrbitAt, SOLAR_ORBIT_SEGMENTS } from '../core/ephemeris/solarOrbit';
import { satelliteOrbitPathKm } from '../core/ephemeris/system';
import { add, distance as separation, length, type Vec3 } from '../core/math/vec3';
import { MAX_DISTANCE_KM, ZOOM_PER_UNIT } from './orbitController';
import type { CameraPose, InputDeltas } from './types';

const FIT_MARGIN = 1.12;

export function topSystemFit(
  catalog: Catalog, id: string, jd: number, orbits: boolean, moons: boolean,
  fov: number, viewport: { width: number; height: number }, free: ScreenRect, distance?: number,
  positions?: ReadonlyMap<string, Vec3>,
): TopState {
  if (distance !== undefined) return topFit(1, fov, viewport, free, distance);
  const unit = topFit(1, fov, viewport, free, 1);
  const focal = Math.max(1, viewport.height) / (2 * Math.tan(fov / 2));
  let pathDistance = 0;
  let vertices: Float64Array | undefined;
  const target = catalog.bodyById.get(id);
  let radius = target?.shape.equatorialRadiusKm ?? 1;
  // Charon's file has a longer final segment than Pluto's. No parent position means no moon line.
  if (target && hasSolarOrbit(target) && !solarOrbitAt(target, catalog.ephemerisTables, jd)) return topFit(radius, fov, viewport, free);
  for (const b of catalog.bodies) {
    // With a filter, visible moons may be the only evidence of a hidden system.
    if (positions && b.parentId && (b.parentId === id || id === 'sun') && !catalog.bodyById.has(b.parentId)) {
      const point = positions.get(b.id), centre = positions.get(id);
      if (point && centre) radius = Math.max(radius, separation(point, centre) + b.shape.equatorialRadiusKm);
    }
    if (b.parentId !== id) continue;
    if (orbits && hasSolarOrbit(b)) {
      const at = solarOrbitAt(b, catalog.ephemerisTables, jd);
      if (!at) continue;
      if (b.orbit.type === 'planet-approx') {
        radius = Math.max(radius, at.conic.aKm * (1 + at.conic.e));
        continue;
      }
      // An inclined orbit can project far inside its aphelion radius. For camera distance d,
      // the pixel offset from the free centre is focal * (x - unit.x * z) / (d - z), likewise y.
      // Solve for d at the actual line vertices, leaving the same margin as the planet fit.
      vertices ??= new Float64Array((SOLAR_ORBIT_SEGMENTS + 1) * 3);
      orbitPolylineInto(at.conic, at.eccentricAnomalyRad, SOLAR_ORBIT_SEGMENTS, vertices, [0, 0, 0]);
      for (let i = 0; i < vertices.length; i += 3) {
        const z = vertices[i + 2]!;
        const x = Math.abs(vertices[i]! - unit.x * z) / Math.max(1, free.width);
        const y = Math.abs(vertices[i + 1]! - unit.y * z) / Math.max(1, free.height);
        pathDistance = Math.max(pathDistance, z + 2 * FIT_MARGIN * focal * Math.max(x, y));
      }
    } else if (moons && b.orbit.type === 'satellite') {
      const period = b.facts.orbitalPeriodDays?.value;
      const path = satelliteOrbitPathKm(b.orbit, catalog.ephemerisTables, b.id, jd, 256, typeof period === 'number' ? period : undefined);
      for (const point of path) radius = Math.max(radius, length(point));
    }
  }
  const fit = topFit(radius, fov, viewport, free);
  return pathDistance > fit.distance ? topFit(radius, fov, viewport, free, Math.min(MAX_DISTANCE_KM, pathDistance)) : fit;
}

export function topDistance(extent: number, fov: number, aspect: number): number {
  return Math.min(MAX_DISTANCE_KM, FIT_MARGIN * extent / (Math.tan(fov / 2) * Math.min(1, aspect)));
}

export interface ScreenRect { left: number; top: number; width: number; height: number }

/**
 * The largest square-ish area the panels leave free (CSS pixels): the free rectangle with the longest shorter side, then the
 * largest area. Below a quarter of the viewport's shorter side it falls back to the whole viewport.
 */
export function largestFreeRect(width: number, height: number, panels: readonly ScreenRect[]): ScreenRect {
  const whole = { left: 0, top: 0, width, height };
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  const xs = [...new Set([0, width, ...panels.flatMap(p => [clamp(p.left, width), clamp(p.left + p.width, width)])])].sort((a, b) => a - b);
  const ys = [...new Set([0, height, ...panels.flatMap(p => [clamp(p.top, height), clamp(p.top + p.height, height)])])].sort((a, b) => a - b);
  let best = whole, bestSide = -1, bestArea = -1;
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
    const left = xs[i]!, right = xs[j]!;
    for (let k = 0; k < ys.length; k++) for (let l = k + 1; l < ys.length; l++) {
      const top = ys[k]!, bottom = ys[l]!;
      const side = Math.min(right - left, bottom - top), area = (right - left) * (bottom - top);
      if (side < bestSide || (side === bestSide && area <= bestArea)) continue;
      if (panels.some(p => left < p.left + p.width && p.left < right && top < p.top + p.height && p.top < bottom)) continue;
      best = { left, top, width: right - left, height: bottom - top };
      bestSide = side;
      bestArea = area;
    }
  }
  return bestSide < Math.min(width, height) / 4 ? whole : best;
}

/**
 * Room for the labels around the framed system: a label hangs about 30 px below its body and is up to about 130 px wide,
 * centred on it, so a body on the edge of the fit keeps its whole label in the free area.
 */
export const TOP_LABEL_MARGIN = { side: 64, top: 8, bottom: 36 } as const;

export function labelSafeRect(free: ScreenRect): ScreenRect {
  const m = TOP_LABEL_MARGIN;
  if (free.width <= 2 * m.side + 40 || free.height <= m.top + m.bottom + 40) return free;
  return { left: free.left + m.side, top: free.top + m.top, width: free.width - 2 * m.side, height: free.height - m.top - m.bottom };
}

/** The visible interface panels over the canvas, relative to it (the header, the controls, an open drawer, the bottom bar). */
export function panelRects(canvas: HTMLElement): ScreenRect[] {
  const origin = canvas.getBoundingClientRect();
  return [...document.querySelectorAll<HTMLElement>('.app-chrome .glass:not([aria-hidden="true"])')]
    .map(el => el.getBoundingClientRect())
    .filter(r => r.width > 0 && r.height > 0)
    .map(r => ({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height }));
}

/**
 * Fit frames the system in the free area: the distance fits the extent in its shorter side, and the look-at point moves so
 * the target sits at its centre. `distance` replaces the fitted distance (a dist= link) and the offset follows it.
 */
export function topFit(extent: number, fov: number, viewport: { width: number; height: number }, free: ScreenRect, distance?: number): { distance: number; x: number; y: number } {
  const height = Math.max(1, viewport.height);
  const side = Math.max(1, Math.min(free.width, free.height));
  const d = distance ?? Math.min(MAX_DISTANCE_KM, FIT_MARGIN * extent * height / (Math.tan(fov / 2) * side));
  const kmPerPixel = 2 * d * Math.tan(fov / 2) / height;
  return {
    distance: d,
    x: -(free.left + free.width / 2 - viewport.width / 2) * kmPerPixel,
    y: (free.top + free.height / 2 - height / 2) * kmPerPixel,
  };
}

export interface TopState { distance: number; x: number; y: number }

export function topPose(state: TopState, target: Vec3, input: InputDeltas, fov: number, height: number, minimum: number): CameraPose {
  state.distance = Math.max(minimum, Math.min(MAX_DISTANCE_KM, state.distance * Math.exp(input.zoom * ZOOM_PER_UNIT)));
  const kmPerPixel = 2 * state.distance * Math.tan(fov / 2) / Math.max(1, height);
  state.x -= (input.rotateX + input.panX) * kmPerPixel;
  state.y += (input.rotateY + input.panY) * kmPerPixel;
  const lookAtKm = add(target, [state.x, state.y, 0]);
  return { positionKm: add(lookAtKm, [0, 0, state.distance]), lookAtKm, up: [0, 1, 0] };
}
