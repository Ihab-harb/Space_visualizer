import type { Catalog } from '../core/catalog/catalog';
import { systemState } from '../core/ephemeris/system';
import { NO_MODEL } from '../core/ephemeris/types';
import { distance, length } from '../core/math/vec3';
import { arcState, nearCentre } from '../core/spacecraft/path';
import { formatDay } from '../core/time/format';
import { tdbToUtc } from '../core/time/timescales';
import { AU_KM } from '../core/units';
import type { Craft } from '../state/spacecraftStore';
import { formatAu, formatKm, formatNumber } from './format';

/** AU for the long distances, km for those near a planet. */
export const formatFar = (km: number) => (km >= 0.1 * AU_KM ? formatAu(km) : formatKm(km));

export interface CraftFacts {
  chips: [label: string, value: string][];
  /** Why there is no position, when there is none and the path has loaded. */
  away: string | null;
  predicted: boolean;
}

export const missionDates = ({ mission: { launchDate, endDate } }: Craft): string => {
  const day = (iso: string) => formatDay(Date.parse(iso) / 86_400_000 + 2440587.5);
  return endDate ? `Launched ${day(launchDate)} · ended ${day(endDate)}` : `Launched ${day(launchDate)}`;
};

export function craftFacts(catalog: Catalog, craft: Craft, jdTdb: number): CraftFacts {
  const { orbit } = craft;
  const { validFromJdTdb: from, validToJdTdb: to } = orbit.table;
  const none = { chips: [], predicted: false };
  if (jdTdb < from) return { ...none, away: `Not launched yet. Its path starts on ${formatDay(tdbToUtc(from))}.` };
  if (jdTdb > to) {
    const last = formatDay(tdbToUtc(to));
    return { ...none, away: craft.mission.endDate ? `The mission ended on ${last}.` : `The path here ends on ${last}.` };
  }
  if (!orbit.path) return { ...none, away: null };
  const states = systemState(catalog.bodies, catalog.ephemerisTables, jdTdb);
  const place = (id: string) => { const s = states.get(id); return s && s.tableId !== NO_MODEL ? s.positionKm : undefined; };
  const at = place(craft.id);
  if (!at) return { ...none, away: 'Position not known at this date.' };
  const near = nearCentre(orbit, jdTdb);
  const chips: CraftFacts['chips'] = [];
  const earth = place('earth');
  if (earth) chips.push(['From Earth', formatFar(distance(at, earth))]);
  chips.push(['From the Sun', formatFar(length(at))]);
  const nearKm = near && place(near.centreId);
  const planet = near && catalog.bodyById.get(near.centreId)?.name;
  if (nearKm && near.centreId !== 'earth') chips.push([`From ${planet}`, formatFar(distance(at, nearKm))]);
  // Between the two the speed is the one round the Sun, which every path but Webb's has there.
  const arc = near ?? orbit.arcs.find(a => a.centreId === 'sun');
  const moving = arc && arcState(orbit.path, arc, jdTdb);
  if (moving) chips.push([`Speed relative to ${near ? planet : 'the Sun'}`, `${formatNumber(Number(length(moving.velocityKmS).toPrecision(3)))} km/s`]);
  return { chips, away: null, predicted: orbit.predictedFromJdTdb !== null && jdTdb >= orbit.predictedFromJdTdb };
}

/** What is real and what is not about the model. */
function modelNotes({ mission: { model } }: Craft): string[] {
  if (!model) return ['The marker is a symbol. The spacecraft is far too small to see.'];
  const front = model.facing === 'earth' ? 'its antenna is pointed at Earth' : 'its Sun shield is pointed at the Sun';
  return [
    'From afar the marker is a symbol. Close-up shows NASA’s 3D model at real size.',
    `Its direction is illustrative: ${front}.${model.coloursIllustrative ? ' So are its colours, because NASA’s model has none.' : ''}`,
    ...(model.released ? [`It carries ${model.released.name} until ${formatDay(tdbToUtc(model.released.jdTdb))}, when it was released.`] : []),
  ];
}

/** What the reader should know about how true the path is. */
export function craftAccuracy(craft: Craft): string[] {
  const { check: { maxDistanceErrorKm: sun, maxPlanetErrorKm: planet } } = craft.orbit.table;
  const hasSun = craft.orbit.arcs.some(a => a.centreId === 'sun');
  const up = (km: number) => `${Math.ceil(km).toLocaleString('en-US')} km`;
  return [
    hasSun ? `In a test, the path lay within ${up(sun)} of JPL Horizons between planets, and within ${up(planet)} near them.` : `In a test, the path lay within ${up(planet)} of JPL Horizons.`,
    ...(hasSun ? ['Near a planet, the path is measured from the planet as drawn here. On the way in and out it is off by up to the planet’s own error.'] : []),
    ...modelNotes(craft),
  ];
}
