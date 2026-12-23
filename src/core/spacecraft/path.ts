import type { TrajectoryArc, TrajectoryOrbit } from '../catalog/schema';
import { add, scale, type Vec3 } from '../math/vec3';

const SECONDS_PER_DAY = 86400;
/** Time and position in 64 bits, velocity in 32. In 32 bits Voyager 1 would be rounded by 2,000 km in 2051. */
export const BYTES_PER_POINT = 4 * 8 + 3 * 4;

export interface PathPoint { jdTdb: number; positionKm: Vec3; velocityKmS: Vec3 }

/** One mission's file: the points of all its arcs, arc after arc. */
export interface FlightPath {
  jdsTdb: Float64Array;
  /** Three numbers a point, ecliptic J2000, from the arc's centre. */
  positionsKm: Float64Array;
  velocitiesKmS: Float32Array;
}

/** The three columns of a path file. */
export function views(buffer: ArrayBuffer, points: number): FlightPath {
  return {
    jdsTdb: new Float64Array(buffer, 0, points),
    positionsKm: new Float64Array(buffer, points * 8, points * 3),
    velocitiesKmS: new Float32Array(buffer, points * 32, points * 3),
  };
}

export function encodePath(points: readonly PathPoint[]): ArrayBuffer {
  const buffer = new ArrayBuffer(points.length * BYTES_PER_POINT);
  const { jdsTdb, positionsKm, velocitiesKmS } = views(buffer, points.length);
  points.forEach((p, i) => {
    jdsTdb[i] = p.jdTdb;
    positionsKm.set(p.positionKm, i * 3);
    velocitiesKmS.set(p.velocityKmS, i * 3);
  });
  return buffer;
}

export function decodePath(buffer: ArrayBuffer, points: number): FlightPath {
  if (buffer.byteLength !== points * BYTES_PER_POINT) throw new Error(`Expected ${points} points, got ${buffer.byteLength} bytes`);
  return views(buffer, points);
}

/** Position and velocity from the arc's centre: a cubic curve through the two nearest points. Null outside the arc. */
export function arcState(path: FlightPath, arc: Pick<TrajectoryArc, 'first' | 'count'>, jdTdb: number): { positionKm: Vec3; velocityKmS: Vec3 } | null {
  const { jdsTdb, positionsKm, velocitiesKmS } = path;
  let lo = arc.first, hi = arc.first + arc.count - 1;
  if (!(jdTdb >= jdsTdb[lo]! && jdTdb <= jdsTdb[hi]!)) return null;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (jdsTdb[mid]! <= jdTdb) lo = mid;
    else hi = mid;
  }
  const h = (jdsTdb[hi]! - jdsTdb[lo]!) * SECONDS_PER_DAY;
  const t = (jdTdb - jdsTdb[lo]!) * SECONDS_PER_DAY / h;
  const t2 = t * t, t3 = t2 * t;
  const positionKm: [number, number, number] = [0, 0, 0], velocityKmS: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const p0 = positionsKm[lo * 3 + k]!, v0 = velocitiesKmS[lo * 3 + k]!, p1 = positionsKm[hi * 3 + k]!, v1 = velocitiesKmS[hi * 3 + k]!;
    positionKm[k] = p0 + (3 * t2 - 2 * t3) * (p1 - p0) + (t3 - 2 * t2 + t) * h * v0 + (t3 - t2) * h * v1;
    velocityKmS[k] = 6 * (t - t2) * (p1 - p0) / h + (3 * t2 - 4 * t + 1) * v0 + (3 * t2 - 2 * t) * v1;
  }
  return { positionKm, velocityKmS };
}

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/**
 * How much each centre counts at a date. The app's planets are up to millions of km from their true places, so a flyby is
 * measured from the planet. The Sun-centred path takes over gradually at either end, across the arc's fade.
 */
export function centreWeights(orbit: Pick<TrajectoryOrbit, 'arcs'>, jdTdb: number): { arc: TrajectoryArc; weight: number }[] {
  const out: { arc: TrajectoryArc; weight: number }[] = [];
  let rest = 1;
  let sun: TrajectoryArc | undefined;
  for (const arc of orbit.arcs) {
    if (jdTdb < arc.fromJdTdb || jdTdb > arc.toJdTdb) continue;
    if (arc.centreId === 'sun') { sun = arc; continue; }
    const weight = Math.min(
      arc.fadeInDays ? smooth((jdTdb - arc.fromJdTdb) / arc.fadeInDays) : 1,
      arc.fadeOutDays ? smooth((arc.toJdTdb - jdTdb) / arc.fadeOutDays) : 1,
    );
    if (weight > 0) out.push({ arc, weight });
    rest -= weight;
  }
  if (sun && rest > 1e-12) out.push({ arc: sun, weight: rest });
  return out;
}

/** The planet the spacecraft is at: the one its whole position is measured from. */
export function nearCentre(orbit: Pick<TrajectoryOrbit, 'arcs'>, jdTdb: number): TrajectoryArc | null {
  const [only, ...others] = centreWeights(orbit, jdTdb);
  return only && !others.length && only.arc.centreId !== 'sun' ? only.arc : null;
}

/** Position from the Sun, km. Null outside the mission, before its path has loaded, and while its planet has no position. */
export function trajectoryPositionKm(orbit: TrajectoryOrbit, jdTdb: number, centreKm: (id: string) => Vec3 | undefined): Vec3 | null {
  const { path, table } = orbit;
  if (!path || jdTdb < table.validFromJdTdb || jdTdb > table.validToJdTdb) return null;
  let sum: Vec3 = [0, 0, 0];
  const weights = centreWeights(orbit, jdTdb);
  for (const { arc, weight } of weights) {
    const state = arcState(path, arc, jdTdb);
    const centre = arc.centreId === 'sun' ? [0, 0, 0] as Vec3 : centreKm(arc.centreId);
    if (!state || !centre) return null;
    sum = add(sum, scale(add(centre, state.positionKm), weight));
  }
  return weights.length ? sum : null;
}
