/** Query centres, periods and mean semimajor axes from the JPL rows in the M3 design, §3 and §5.2. */
export const EPHEMERIS_SPAN = { startJdTdb: 2378499.5, endJdTdb: 2470172.5 } as const;
export const DENSE_WINDOW_STARTS = [2385000.5, 2433282.5, 2461317.5] as const;
export const MIN_FIT_SAMPLES = { ellipse: 6 } as const;

export interface EphemerisTrial {
  segmentDays: number;
  degree?: number;
  stepMinutes?: number;
}

export interface EphemerisBodySpec {
  id: string;
  command: string;
  centre: string;
  centreId: string;
  kind: 'ellipse-segments' | 'chebyshev' | 'orbital-harmonics';
  harmonicPeriods?: number;
  periodDays: number | null;
  meanAKm: number | null;
  targetKm: number;
  stepMinutes: number;
  trials: readonly EphemerisTrial[];
  ladder: readonly EphemerisTrial[];
  fitPlane?: 'mean-orbit';
  gm?: { centre: number; body: number };
}

export const SUN_TRIALS: readonly EphemerisTrial[] = [
  { segmentDays: 64, degree: 10 }, { segmentDays: 128, degree: 12 },
  { segmentDays: 256, degree: 12 }, { segmentDays: 512, degree: 14 },
];

export function moonStepMinutes(periodDays: number): number {
  return Math.max(120, Math.floor(periodDays * 1440 / 6));
}

export function moonTargetKm(meanAKm: number): number {
  return Number(Math.max(5, meanAKm * 2.908882e-4).toFixed(1));
}

function periodSegment(period: number, multiple: number): EphemerisTrial {
  return { segmentDays: Number((period * multiple).toFixed(4)) };
}

export function moonTrials(periodDays: number): EphemerisTrial[] {
  return [8, 16, 32, 64].map(multiple => periodSegment(periodDays, multiple));
}

function moon(id: string, body: number, centre: number, centreId: string, periodDays: number, meanAKm: number, chebyshev = false): EphemerisBodySpec {
  const stepMinutes = moonStepMinutes(periodDays);
  const ladder = [4, 2].map(multiple => periodSegment(periodDays, multiple))
    .filter(trial => Math.floor(trial.segmentDays * 1440 / (2 * stepMinutes)) >= MIN_FIT_SAMPLES.ellipse);
  if (chebyshev) {
    const fineStep = Math.floor(periodDays * 1440 / 64);
    for (const multiple of [0.5, 1]) {
      for (const degree of [10, 12]) {
        ladder.push({ ...periodSegment(periodDays, multiple), degree, stepMinutes: fineStep });
      }
    }
  }
  return {
    id, command: String(body), centre: String(centre), centreId, kind: 'ellipse-segments', periodDays, meanAKm,
    targetKm: moonTargetKm(meanAKm), stepMinutes, trials: moonTrials(periodDays), ladder, gm: { centre, body },
  };
}

function sunBody(id: string, command: string): EphemerisBodySpec {
  return { id, command, centre: 'sun', centreId: 'sun', kind: 'chebyshev', periodDays: null, meanAKm: null,
    targetKm: 1, stepMinutes: 2880, trials: SUN_TRIALS, ladder: [] };
}

export const EPHEMERIS_BODIES: readonly EphemerisBodySpec[] = [
  moon('phobos', 401, 499, 'mars', 0.31891, 9375),
  { ...moon('deimos', 402, 499, 'mars', 1.26244, 23457), kind: 'orbital-harmonics', harmonicPeriods: 32 },
  moon('io', 501, 599, 'jupiter', 1.769138, 421800),
  { ...moon('europa', 502, 599, 'jupiter', 3.551181, 671100), kind: 'orbital-harmonics', harmonicPeriods: 16 },
  { ...moon('ganymede', 503, 599, 'jupiter', 7.154553, 1070400, true), kind: 'orbital-harmonics', harmonicPeriods: 32 },
  moon('callisto', 504, 599, 'jupiter', 16.689017, 1882700, true),
  { ...moon('mimas', 601, 699, 'saturn', 0.942422, 186000), fitPlane: 'mean-orbit' },
  moon('enceladus', 602, 699, 'saturn', 1.370218, 238400),
  moon('titan', 606, 699, 'saturn', 15.945448, 1221900, true),
  moon('iapetus', 608, 699, 'saturn', 79.331002, 3561700, true),
  moon('triton', 801, 899, 'neptune', 5.876854, 354800, true),
  moon('charon', 901, 999, 'pluto', 6.38723, 19600, true),
  sunBody('pluto', '9'), sunBody('ceres', '1;'), sunBody('vesta', '4;'),
  sunBody('eris', '136199;'), sunBody('makemake', '136472;'), sunBody('haumea', '136108;'),
];

export function fetchEndJd(body: EphemerisBodySpec, trial?: EphemerisTrial): number {
  if (!trial) return Math.max(...[...body.trials, ...body.ladder].map(setting => fetchEndJd(body, setting)));
  const { startJdTdb, endJdTdb } = EPHEMERIS_SPAN;
  return startJdTdb + Math.ceil((endJdTdb - startJdTdb) / trial.segmentDays) * trial.segmentDays;
}

/** Phobos has a body-specific allocation within the shared 8 MB budget. */
export function ephemerisByteLimit(id: string): number {
  return id === 'phobos' ? 2_438_099 : 1_500_000;
}
