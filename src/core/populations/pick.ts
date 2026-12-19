import { dot, length, scale, type Vec3 } from '../math/vec3';
import { eccentricAt, ellipsePointAu, FLOATS_PER_OBJECT, populationPositionAu } from './orbit';
import { groupAt, recordAt, type PopulationId, type PopulationIndex } from './schema';

/** Heliocentric ecliptic J2000 position of one object in AU, on its ellipse nearest the date. */
export function objectPositionAu(index: PopulationIndex, orbits: ArrayLike<number>, object: number, jdTdb: number): Vec3 {
  const { record, days } = recordAt(index, object, jdTdb);
  return populationPositionAu(orbits, record, days);
}

/** A sphere that hides what is behind it, relative to the camera, in AU. */
export interface Screen { centreAu: Vec3; radiusAu: number }

/** Whether a sphere covers the point, both given relative to the camera. */
export function coveredBy(pointAu: Vec3, { centreAu, radiusAu }: Screen): boolean {
  const d = length(pointAu);
  if (d === 0) return false;
  const ray = scale(pointAu, 1 / d);
  const along = dot(centreAu, ray);
  const off2 = dot(centreAu, centreAu) - along * along;
  if (along <= 0 || off2 >= radiusAu * radiusAu) return false;
  return along - Math.sqrt(radiusAu * radiusAu - off2) < d;
}

export interface PickView {
  cameraAu: Vec3;
  /** Projection times view for points relative to the camera, column-major as in three.js. Depth is not used. */
  matrix: ArrayLike<number>;
  widthPx: number;
  heightPx: number;
  screens: readonly Screen[];
}

/** Where a point relative to the camera appears, in CSS pixels from the top left, or null behind the camera. */
export function projectPx([x, y, z]: Vec3, { matrix: m, widthPx, heightPx }: Pick<PickView, 'matrix' | 'widthPx' | 'heightPx'>): { x: number; y: number } | null {
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  if (w <= 0) return null;
  return {
    x: ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w + 1) / 2 * widthPx,
    y: (1 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w) / 2 * heightPx,
  };
}

/** The visible object nearest to a point on the screen, or null when none lies within `reachPx`. */
export function nearestObject(
  index: PopulationIndex, orbits: ArrayLike<number>, shown: ReadonlySet<PopulationId>, jdTdb: number,
  at: { x: number; y: number }, view: PickView, reachPx: number,
): number | null {
  const [cx, cy, cz] = view.cameraAu;
  let best: number | null = null;
  let bestPx2 = reachPx * reachPx;
  for (const group of index.groups) {
    if (!shown.has(group.id)) continue;
    const { first, epochJdTdb } = groupAt(index, group, jdTdb);
    for (let k = 0; k < group.count; k++) {
      const p = populationPositionAu(orbits, first + k, jdTdb - epochJdTdb);
      const rel: Vec3 = [p[0] - cx, p[1] - cy, p[2] - cz];
      const px = projectPx(rel, view);
      if (!px) continue;
      const d2 = (px.x - at.x) ** 2 + (px.y - at.y) ** 2;
      if (d2 >= bestPx2 || view.screens.some(s => coveredBy(rel, s))) continue;
      best = group.first + k;
      bestPx2 = d2;
    }
  }
  return best;
}

const ORBIT_STEPS = 720;
export const ORBIT_POINTS = ORBIT_STEPS + 2;

/** The ellipse of one object as ORBIT_POINTS points in AU. It starts and ends at the object, so the line always passes through its dot. */
export function objectOrbitAu(index: PopulationIndex, orbits: ArrayLike<number>, object: number, jdTdb: number): Float64Array {
  const { record, days } = recordAt(index, object, jdTdb);
  const at = record * FLOATS_PER_OBJECT;
  const w = orbits[at + 1]! / orbits[at]!; // 1 - e
  const start = eccentricAt(orbits, record, days);
  // Even steps in eccentric anomaly are too coarse near the Sun on a long orbit, and even steps in true anomaly too coarse far away.
  const angles: number[] = [];
  const half = ORBIT_STEPS / 2;
  for (let k = 1; k <= half; k++) {
    const t = -Math.PI + (2 * Math.PI * k) / half;
    angles.push(t);
    angles.push(2 * Math.atan2(Math.sqrt(w) * Math.sin(t / 2), Math.sqrt(2 - w) * Math.cos(t / 2)));
  }
  const ahead = angles.map(E => {
    const d = (E - start) % (2 * Math.PI);
    return d < 0 ? d + 2 * Math.PI : d;
  }).sort((a, b) => a - b);
  const out = new Float64Array(ORBIT_POINTS * 3);
  [0, ...ahead, 0].forEach((d, k) => out.set(ellipsePointAu(orbits, record, start + d), k * 3));
  return out;
}
