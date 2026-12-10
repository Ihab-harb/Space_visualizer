import type { Catalog } from '../core/catalog/catalog';
import { elementsAt, selectTable } from '../core/ephemeris/planetApprox';
import { satelliteOrbitPathKm } from '../core/ephemeris/system';
import { add, length, type Vec3 } from '../core/math/vec3';
import { MAX_DISTANCE_KM, ZOOM_PER_UNIT } from './orbitController';
import type { CameraPose, InputDeltas } from './types';

export function systemExtentKm(catalog: Catalog, id: string, jd: number, orbits: boolean, moons: boolean): number {
  let radius = catalog.bodyById.get(id)?.shape.equatorialRadiusKm ?? 1;
  for (const b of catalog.bodies) {
    if (b.parentId !== id) continue;
    if (orbits && b.orbit.type === 'planet-approx') {
      const el = elementsAt(selectTable(b.orbit.tables, jd).table, jd);
      radius = Math.max(radius, el.aKm * (1 + el.e));
    } else if (moons && b.orbit.type === 'satellite') {
      const period = b.facts.orbitalPeriodDays?.value;
      const path = satelliteOrbitPathKm(b.orbit, catalog.ephemerisTables, b.id, jd, 256, typeof period === 'number' ? period : undefined);
      for (const point of path) radius = Math.max(radius, length(point));
    }
  }
  return radius;
}

export function topDistance(extent: number, fov: number, aspect: number): number {
  return Math.min(MAX_DISTANCE_KM, 1.12 * extent / (Math.tan(fov / 2) * Math.min(1, aspect)));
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
