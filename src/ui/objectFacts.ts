import { distance, length, type Vec3 } from '../core/math/vec3';
import type { ObjectDetails } from '../core/populations/details';
import { FLOATS_PER_OBJECT, GAUSS_K } from '../core/populations/orbit';
import { objectPositionAu } from '../core/populations/pick';
import { groupOf, recordAt, type PopulationGroup } from '../core/populations/schema';
import { inShownDates, type PopulationData } from '../state/populationStore';

const whole = (n: number) => n.toLocaleString('en-US');

/** Decimals that the measured error of a group allows at this distance from the Sun. */
export function distanceDecimals(sunAu: number, errorDeg: number): number {
  const errorAu = Math.max(sunAu * errorDeg * (Math.PI / 180), 1e-9);
  return Math.max(0, Math.min(3, Math.floor(-Math.log10(errorAu))));
}

/** "3.1 AU", or "under 0.1 AU" where the last digit could not tell the distance from zero. */
export function approximateAu(au: number, decimals: number): string {
  const step = 10 ** -decimals;
  return au < step ? `under ${step.toFixed(decimals)} AU` : `${au.toFixed(decimals)} AU`;
}

/** An orbital period in days or in years. An ellipse that lasts a few years does not carry more than three figures. */
export function approximatePeriod(days: number, figures = 3): string {
  const [value, unit] = days < 730 ? [days, 'days'] : [days / 365.25, 'years'];
  return `${Number(value.toPrecision(figures)).toLocaleString('en-US')} ${unit}`;
}

const periodDays = (aAu: number) => (2 * Math.PI) / (GAUSS_K * aAu ** -1.5);
/** Beyond this semi-major axis the Sun's own motion round the solar system's centre of mass distorts an ellipse drawn about it. */
const LONG_ORBIT_AU = 50;

/**
 * How far an orbit's size can be trusted: the figures to show for the period and the far end, or 0 for neither. The ellipses of a
 * long-period comet place it well, yet can disagree hundreds of times over on how long it takes to come back.
 */
function sizeFigures(orbits: ArrayLike<number>, group: PopulationGroup, object: number, aAu: number): 0 | 2 | 3 {
  if (!group.epochsJdTdb || aAu < LONG_ORBIT_AU) return 3;
  const periods = group.epochsJdTdb.map((_, k) => periodDays(orbits[(object + k * group.count) * FLOATS_PER_OBJECT]!));
  return Math.max(...periods) / Math.min(...periods) < 1.1 ? 2 : 0;
}

export interface ObjectFacts {
  /** Null outside the dates the object is shown for. */
  fromSun: string | null;
  fromEarth: string | null;
  orbit: string;
  certainty: string;
  error: string;
}

/** Everything the card works out from the orbit. `earthAu` is Earth's heliocentric position, when it is known. */
export function objectFacts({ index, orbits }: PopulationData, object: number, details: ObjectDetails | null, jdTdb: number, earthAu: Vec3 | null): ObjectFacts {
  const group = groupOf(index, object);
  const at = recordAt(index, object, jdTdb).record * FLOATS_PER_OBJECT;
  const a = orbits[at]!, q = orbits[at + 1]!, tiltDeg = (orbits[at + 3]! * 180) / Math.PI;
  const position = inShownDates(index, jdTdb) ? objectPositionAu(index, orbits, object, jdTdb) : null;
  const decimals = distanceDecimals(position ? length(position) : a, group.check.p90AngleDeg);
  const reach = (au: number) => au.toFixed(au < 10 ? 2 : 1);
  const figures = sizeFigures(orbits, group, object, a);
  const tilt = `on an orbit tilted ${tiltDeg.toFixed(1)}° from Earth’s`;
  const years = details?.arcDays ? details.arcDays / 365.25 : null;
  const watched = years === null ? '' : ` Its observations span ${years < 1 ? `${whole(details!.arcDays!)} ${details!.arcDays === 1 ? 'day' : 'days'}` : `${Math.round(years)} ${Math.round(years) === 1 ? 'year' : 'years'}`}.`;
  return {
    fromSun: position && approximateAu(length(position), decimals),
    fromEarth: position && earthAu && approximateAu(distance(position, earthAu), decimals),
    orbit: figures
      ? `One trip round the Sun takes about ${approximatePeriod(periodDays(a), figures)}. It comes as near as ${reach(q)} AU and goes as far as ${figures === 3 ? reach(2 * a - q) : Number((2 * a - q).toPrecision(2))} AU, ${tilt}.`
      : `It comes as near as ${reach(q)} AU to the Sun, ${tilt}. The orbit is so long that its period cannot be given here.`,
    certainty: details === null ? ''
      : (details.conditionCode === null ? 'JPL gives this orbit no uncertainty rating.' : `JPL rates the orbit’s uncertainty ${details.conditionCode} on a scale from 0 (best) to 9.`) + watched,
    error: `Its place here is approximate. Of ${group.check.objects === group.count ? `all ${whole(group.count)} objects` : `${group.check.objects} objects tested`} in this group, 90% lay within ${(Math.ceil(group.check.p90AngleDeg * 100) / 100).toFixed(2)}° of JPL Horizons, seen from the Sun.`,
  };
}
