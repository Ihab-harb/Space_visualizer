import { arcState, encodePath, views, type PathPoint } from '../../src/core/spacecraft/path';
import type { TrajectoryArc } from '../../src/core/catalog/schema';
import { add, distance, length, scale, type Vec3 } from '../../src/core/math/vec3';
import { calendarToJd } from '../../src/core/time/julian';
import { tdbToUtc, utcToTdb } from '../../src/core/time/timescales';
import { quoteHasDate, type CuratedSource } from '../sources/quotedReference';

export interface CuratedMoment {
  id: string; label: string; date: string; bodyId?: string; sourceId: string; quote: string;
  /** The time in UTC. Without it, a launch is where the path starts and any other moment is the closest approach to `bodyId` that day. */
  at?: string;
  /** The date in the quote, when the closest approach falls on another UTC day than the page says. */
  quoteDate?: string;
}
export interface CuratedMission {
  id: string; name: string; command: number; color: string; horizonsPage: string;
  description: { sourceId: string; quote: string };
  launchDate: string; endDate: string | null; until?: string; untilYear?: number;
  centres: { id: Centre; from?: string; near?: string }[];
  predicted: { from: string; quote: string } | null;
  notes: { text: string; sourceIds: string[]; quote: string }[];
  moments: CuratedMoment[];
}
export interface SpacecraftSpecs { sources: CuratedSource[]; missions: CuratedMission[] }

/** Horizons ids of the body centres a path or a moment is measured from. */
export const CENTRE_IDS = {
  sun: 10, venus: 299, earth: 399, jupiter: 599, saturn: 699, uranus: 799, neptune: 899, pluto: 999, io: 501, europa: 502, ganymede: 503,
} as const;
export type Centre = keyof typeof CENTRE_IDS;

/** Days either side of a flyby that belong to the planet, and the days the Sun's path takes to hand over. */
const PASS: Partial<Record<Centre, { core: number; fade: number }>> = {
  venus: { core: 5, fade: 10 }, earth: { core: 5, fade: 10 }, jupiter: { core: 30, fade: 60 }, saturn: { core: 30, fade: 90 },
  uranus: { core: 30, fade: 90 }, neptune: { core: 30, fade: 90 }, pluto: { core: 15, fade: 60 },
};
const LAUNCH = { core: 3, fade: 10 };

export type PlannedArc = Omit<TrajectoryArc, 'first' | 'count'> & { stepDays: number };

/** Dates are sent to Horizons with nine decimals, under a tenth of a millisecond. */
export const roundJd = (jd: number): number => Number(jd.toFixed(9));
export const utcJd = (iso: string): number => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(iso);
  if (!m) throw new Error(`Not a date: ${iso}`);
  const [year, month, day, hour, minute] = m.slice(1).map(x => Number(x ?? 0)) as [number, number, number, number, number];
  return utcToTdb(calendarToJd({ year, month, day, hour, minute, second: 0 }));
};
export const utcDay = (jdTdb: number): string => new Date((tdbToUtc(jdTdb) - 2440587.5) * 86_400_000).toISOString().slice(0, 10);

/** Which centre each stretch of the mission is measured from. The Sun's path runs until the craft has settled at its last planet. */
export function planArcs(mission: CuratedMission, fromJdTdb: number, toJdTdb: number): PlannedArc[] {
  let sunEnd: number | null = toJdTdb;
  const arcs = mission.centres.map(({ id, from, near }): PlannedArc => {
    const pass = PASS[id];
    if (!pass) throw new Error(`${mission.id}: no pass of ${id}`);
    if (from === 'always') {
      sunEnd = null;
      return { centreId: id, fromJdTdb, toJdTdb, fadeInDays: 0, fadeOutDays: 0, stepDays: 8 };
    }
    if (from === 'launch') {
      return { centreId: id, fromJdTdb, toJdTdb: roundJd(fromJdTdb + LAUNCH.core + LAUNCH.fade), fadeInDays: 0, fadeOutDays: LAUNCH.fade, stepDays: 0.5 };
    }
    if (from) {
      const settled = utcJd(from);
      sunEnd = roundJd(settled + 1);
      return { centreId: id, fromJdTdb: roundJd(settled - pass.fade), toJdTdb, fadeInDays: pass.fade, fadeOutDays: 0, stepDays: 2 };
    }
    const middle = utcJd(`${near!}T12:00`), reach = pass.core + pass.fade;
    return { centreId: id, fromJdTdb: roundJd(middle - reach), toJdTdb: roundJd(middle + reach), fadeInDays: pass.fade, fadeOutDays: pass.fade, stepDays: 0.5 };
  });
  if (sunEnd === null) return arcs;
  return [{ centreId: 'sun', fromJdTdb, toJdTdb: sunEnd, fadeInDays: 0, fadeOutDays: 0, stepDays: mission.id === 'parker-solar-probe' ? 8 : 64 }, ...arcs];
}

export const MAX_ERROR_KM = 1000, MIN_ERROR_KM = 1, MAX_ERROR_SHARE = 1e-4;
/** A stored path may be off by 0.01% of the distance from its centre, at most 1,000 km and at least 1 km. */
export const toleranceKm = (distanceKm: number): number => Math.max(MIN_ERROR_KM, Math.min(MAX_ERROR_KM, distanceKm * MAX_ERROR_SHARE));

/** Voyager's early path is pieced together and may step. No interval gets shorter than this. */
const SHORTEST_DAYS = 60 / 86400;
export type Sampler = (jdsTdb: readonly number[]) => Promise<PathPoint[]>;

/** Between two points, as the app will draw it. */
export function between(a: PathPoint, b: PathPoint, jdTdb: number): Vec3 {
  return arcState(views(encodePath([a, b]), 2), { first: 0, count: 2 }, jdTdb)!.positionKm;
}

/** Start coarse, compare the middle of every interval with Horizons, and split the ones that miss half the tolerance. */
export async function refine(arc: PlannedArc, sample: Sampler): Promise<PathPoint[]> {
  const steps = Math.max(1, Math.ceil((arc.toJdTdb - arc.fromJdTdb) / arc.stepDays));
  const grid = Array.from({ length: steps + 1 }, (_, i) => roundJd(arc.fromJdTdb + (arc.toJdTdb - arc.fromJdTdb) * i / steps));
  const points = await sample(grid);
  let open = points.slice(1).map((b, i) => [points[i]!, b] as const);
  while (open.length) {
    const middles = await sample(open.map(([a, b]) => roundJd((a.jdTdb + b.jdTdb) / 2)));
    const next: typeof open = [];
    open.forEach(([a, b], i) => {
      const m = middles[i]!;
      if (distance(between(a, b, m.jdTdb), m.positionKm) <= toleranceKm(length(m.positionKm)) / 2) return;
      points.push(m);
      if (b.jdTdb - a.jdTdb > 2 * SHORTEST_DAYS) next.push([a, m], [m, b]);
    });
    open = next;
  }
  return points.sort((a, b) => a.jdTdb - b.jdTdb);
}

/** Dates the builder never used: random places inside random intervals, so the dense parts are tested as hard as the sparse ones. */
export function heldOutDates(points: readonly PathPoint[], count: number, seed: number): number[] {
  let state = seed >>> 0;
  const random = () => { // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const jds = new Set<number>();
  // An interval at the shortest length spans a step in JPL's own path, where two of its solutions meet. No curve fits a step.
  const smooth = points.slice(1).map((b, i) => [points[i]!.jdTdb, b.jdTdb] as const).filter(([a, b]) => b - a > 2 * SHORTEST_DAYS);
  for (let k = 0; k < count; k++) {
    const [a, b] = smooth[Math.floor(random() * smooth.length)]!;
    jds.add(roundJd(a + (b - a) * (0.1 + 0.8 * random())));
  }
  return [...jds].sort((a, b) => a - b);
}

/** Where JPL's own path steps from one solution to the next: the intervals that never became smooth. */
export function steps(points: readonly PathPoint[]): { jdTdb: number; km: number }[] {
  return points.slice(1).flatMap((b, i) => {
    const a = points[i]!, days = b.jdTdb - a.jdTdb;
    if (days > 2 * SHORTEST_DAYS) return [];
    const moved = scale(add(a.velocityKmS, b.velocityKmS), days * 43200);
    const km = distance(add(a.positionKm, moved), b.positionKm);
    return km > 1 ? [{ jdTdb: a.jdTdb, km }] : [];
  });
}

/** The closest point of a densely sampled pass, to the second. */
export function closestApproach(points: readonly PathPoint[]): { jdTdb: number; distanceKm: number } {
  const i = points.reduce((best, p, k) => (length(p.positionKm) < length(points[best]!.positionKm) ? k : best), 0);
  if (i === 0 || i === points.length - 1) throw new Error('The closest approach is outside the search');
  let best = { jdTdb: points[i]!.jdTdb, distanceKm: length(points[i]!.positionKm) };
  for (const [a, b] of [[points[i - 1]!, points[i]!], [points[i]!, points[i + 1]!]] as const) {
    for (let jdTdb = a.jdTdb; jdTdb <= b.jdTdb; jdTdb += 1 / 86400) {
      const distanceKm = length(between(a, b, jdTdb));
      if (distanceKm < best.distanceKm) best = { jdTdb, distanceKm };
    }
  }
  return { ...best, jdTdb: roundJd(best.jdTdb) };
}

const SHORT_MONTH = /\b(\d{4})-([A-Z][a-z]{2})-(\d{1,2})\b/g;
/** Whether the quote states the date. Horizons pages write 2018-Oct-03. */
export const quoteStates = (quote: string, isoDate: string): boolean => quoteHasDate([quote.replace(SHORT_MONTH, '$2 $3, $1')], isoDate);

/** Shape of pipeline/reference/spacecraft-check.json: Horizons positions the builder did not use, [jd, x, y, z] from each arc's centre. */
export interface SpacecraftCheck {
  retrievedAt: string;
  missions: Record<string, {
    sha256: string;
    arcs: { centreId: string; samples: [number, number, number, number][] }[];
    closest: { momentId: string; bodyId: string; jdTdb: number; distanceKm: number }[];
  }>;
}
