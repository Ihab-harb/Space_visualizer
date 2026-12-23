import { expect, it } from 'vitest';
import { DENSE_WINDOW_STARTS, EPHEMERIS_BODIES, EPHEMERIS_SPAN, fetchEndJd, moonStepMinutes, moonTargetKm } from './ephemerisBodies';

it('covers all eighteen targets with enough fitted samples in every proposed segment', () => {
  expect(new Set(EPHEMERIS_BODIES.map(body => body.id)).size).toBe(18);
  expect(DENSE_WINDOW_STARTS).toHaveLength(3);
  for (const body of EPHEMERIS_BODIES) {
    for (const trial of [...body.trials, ...body.ladder]) {
      const step = (trial.stepMinutes ?? body.stepMinutes) / 1440;
      expect(Math.floor(trial.segmentDays / (2 * step)), body.id).toBeGreaterThanOrEqual(trial.degree === undefined ? 6 : trial.degree + 1);
      expect(fetchEndJd(body, trial)).toBeGreaterThanOrEqual(EPHEMERIS_SPAN.endJdTdb);
      expect(fetchEndJd(body)).toBeGreaterThanOrEqual(fetchEndJd(body, trial));
    }
  }
});

it('retains the pilot sampling and the documented Phobos, Pluto and Iapetus cases', () => {
  const find = (id: string) => EPHEMERIS_BODIES.find(body => body.id === id)!;
  expect(find('titan')).toMatchObject({ stepMinutes: 3826, targetKm: 355.4 });
  expect(find('mimas')).toMatchObject({ stepMinutes: 226, targetKm: 54.1 });
  expect(find('phobos').ladder).toHaveLength(1);
  expect(find('pluto')).toMatchObject({ command: '9', centre: 'sun', centreId: 'sun' });
  expect(fetchEndJd(find('iapetus'))).toBeCloseTo(2474965.9979, 4);
});

it('pins the Horizons commands, parent centres and independent error budgets', () => {
  expect(EPHEMERIS_BODIES.map(({ id, command, centre, targetKm }) => [id, command, centre, targetKm])).toEqual([
    ['phobos', '401', '499', 5], ['deimos', '402', '499', 6.8],
    ['io', '501', '599', 122.7], ['europa', '502', '599', 195.2],
    ['ganymede', '503', '599', 311.4], ['callisto', '504', '599', 547.7],
    ['mimas', '601', '699', 54.1], ['enceladus', '602', '699', 69.3],
    ['titan', '606', '699', 355.4], ['iapetus', '608', '699', 1036.1],
    ['triton', '801', '899', 103.2], ['charon', '901', '999', 5.7],
    ['pluto', '9', 'sun', 1], ['ceres', '1;', 'sun', 1], ['vesta', '4;', 'sun', 1],
    ['eris', '136199;', 'sun', 1], ['makemake', '136472;', 'sun', 1], ['haumea', '136108;', 'sun', 1],
  ]);
  for (const body of EPHEMERIS_BODIES) {
    if (body.periodDays !== null) expect(body.stepMinutes).toBe(moonStepMinutes(body.periodDays));
    if (body.meanAKm !== null) expect(body.targetKm).toBe(moonTargetKm(body.meanAKm));
  }
});
