import type { Catalog } from '../catalog/catalog';
import type { TrajectoryArc, TrajectoryOrbit } from '../catalog/schema';
import { NO_MODEL } from '../ephemeris/types';
import { systemState } from '../ephemeris/system';
import { distance, dot, length, scale, add, type Vec3 } from '../math/vec3';
import { arcState, trajectoryPositionKm } from './path';

/** A drawn path: dates, places (three numbers each) and the length so far, which spaces the dashes. */
export interface FlightLine { jdsTdb: Float64Array; positionsKm: Float64Array; lengthsKm: Float64Array }
export type PlaceAt = (jdTdb: number) => Vec3 | null;

/** Straight pieces may leave the curve by this share of the distance from the centre: under a pixel at any normal zoom. */
const CHORD_SHARE = 1e-3;
const SHORTEST_DAYS = 1e-3;

/** Straight pieces through `dates`, with more dates added wherever the path bends. */
export function traceLine(dates: readonly number[], place: PlaceAt): FlightLine {
  const jds: number[] = [], points: Vec3[] = [];
  const push = (jd: number, p: Vec3) => { jds.push(jd); points.push(p); };
  const split = (t0: number, a: Vec3, t1: number, b: Vec3): void => {
    const middle = (t0 + t1) / 2, m = place(middle);
    if (!m || t1 - t0 < SHORTEST_DAYS || distance(m, scale(add(a, b), 0.5)) <= CHORD_SHARE * length(m)) return;
    split(t0, a, middle, m);
    push(middle, m);
    split(middle, m, t1, b);
  };
  let last: { jd: number; p: Vec3 } | null = null;
  for (const jd of dates) {
    const p = place(jd);
    if (!p) continue;
    if (last) split(last.jd, last.p, jd, p);
    push(jd, p);
    last = { jd, p };
  }
  const lengthsKm = new Float64Array(jds.length);
  for (let i = 1; i < jds.length; i++) lengthsKm[i] = lengthsKm[i - 1]! + distance(points[i - 1]!, points[i]!);
  return { jdsTdb: Float64Array.from(jds), positionsKm: Float64Array.from(points.flat()), lengthsKm };
}

/** The spacecraft's place from the Sun at any date, with its planets where the app draws them. */
export function craftPlace(orbit: TrajectoryOrbit, catalog: Catalog): PlaceAt {
  // A planet is moved off its system's centre by its moons, so those come along. Nothing else is needed.
  const centres = new Set(orbit.arcs.map(a => a.centreId));
  const needed = catalog.bodies.filter(b => b.orbit.type !== 'trajectory' && (centres.has(b.id) || (b.parentId !== null && b.parentId !== 'sun' && centres.has(b.parentId))));
  const states = new Map();
  return jd => {
    let ready = false;
    return trajectoryPositionKm(orbit, jd, id => {
      if (!ready) systemState(needed, catalog.ephemerisTables, jd, states);
      ready = true;
      const state = states.get(id);
      return state && state.tableId !== NO_MODEL ? state.positionKm : undefined;
    });
  };
}

const datesOf = (orbit: TrajectoryOrbit, arc: TrajectoryArc) => Array.from(orbit.path!.jdsTdb.subarray(arc.first, arc.first + arc.count));

/** The whole journey round the Sun. Null for a craft that never leaves its planet. A stay at the last planet is left out. */
export function sunLine(orbit: TrajectoryOrbit, place: PlaceAt): FlightLine | null {
  const sun = orbit.arcs.find(a => a.centreId === 'sun');
  if (!sun || !orbit.path) return null;
  // The joins bend the path too.
  const joins = orbit.arcs.filter(a => a !== sun).flatMap(a => [a.fromJdTdb, a.fromJdTdb + a.fadeInDays, a.toJdTdb - a.fadeOutDays, a.toJdTdb]);
  const dates = [...new Set([...datesOf(orbit, sun), ...joins.filter(jd => jd > sun.fromJdTdb && jd < sun.toJdTdb)])].sort((a, b) => a - b);
  return traceLine(dates, place);
}

/** The path round one planet, from its centre, and the angle travelled so far, which picks out single loops. */
export function planetLine(orbit: TrajectoryOrbit, arc: TrajectoryArc): FlightLine & { anglesRad: Float64Array } {
  const line = traceLine(datesOf(orbit, arc), jd => arcState(orbit.path!, arc, jd)?.positionKm ?? null);
  const at = (i: number): Vec3 => [line.positionsKm[i * 3]!, line.positionsKm[i * 3 + 1]!, line.positionsKm[i * 3 + 2]!];
  const anglesRad = new Float64Array(line.jdsTdb.length);
  for (let i = 1; i < anglesRad.length; i++) {
    const a = at(i - 1), b = at(i);
    anglesRad[i] = anglesRad[i - 1]! + Math.acos(Math.min(1, Math.max(-1, dot(a, b) / (length(a) * length(b)))));
  }
  return { ...line, anglesRad };
}

/** The last index whose value is not above `x`, in a rising list; -1 when all are. */
export function lastBelow(values: Float64Array, x: number): number {
  let lo = -1, hi = values.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (values[mid]! <= x) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** The stretch of a planet line from one turn before the date to one turn after. A single pass is shown whole. */
export function loopWindow(line: { jdsTdb: Float64Array; anglesRad: Float64Array }, jdTdb: number): { from: number; to: number } {
  const now = Math.max(0, lastBelow(line.jdsTdb, jdTdb)), angle = line.anglesRad[now]!;
  return { from: Math.max(0, lastBelow(line.anglesRad, angle - 2 * Math.PI)), to: Math.min(line.jdsTdb.length - 1, lastBelow(line.anglesRad, angle + 2 * Math.PI) + 1) };
}
