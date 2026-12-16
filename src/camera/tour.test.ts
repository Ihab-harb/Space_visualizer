import { describe, expect, it } from 'vitest';
import { length, sub, type Vec3 } from '../core/math/vec3';
import { makeEarth, makeJupiter, makeMoon, makeSun } from '../test/fixtures';
import { buildTour, litAzimuth, stopPose, TOUR, tourDwellOffsetRad, tourExitStopIndex, tourPhase } from './tour';
import type { ControllerContext } from './types';

const bodies = [makeJupiter(), makeSun(), makeEarth()];

describe('tour', () => {
  it('rotates during a dwell only when motion is enabled', () => {
    const dwell = { phase: 'dwell', t: 0.5 } as const;
    expect(tourDwellOffsetRad(dwell, false)).toBe(0.5 * TOUR.dwellS * TOUR.orbitRadPerS);
    expect(tourDwellOffsetRad(dwell, true)).toBe(0);
    expect(tourDwellOffsetRad({ phase: 'flight', t: 0.5 }, false)).toBe(0);
  });
  it('pivots around the nearer stop when a flight is interrupted', () => {
    expect(tourExitStopIndex(3, { phase: 'flight', t: 0.2 })).toBe(2);
    expect(tourExitStopIndex(3, { phase: 'flight', t: 0.5 })).toBe(3);
    expect(tourExitStopIndex(3, { phase: 'flight', t: 0.8 })).toBe(3);
    expect(tourExitStopIndex(0, { phase: 'flight', t: 0.2 })).toBe(0);
    expect(tourExitStopIndex(3, { phase: 'dwell', t: 0.2 })).toBe(3);
    expect(tourExitStopIndex(3, null)).toBe(3);
    expect(tourExitStopIndex(-1, null)).toBe(0);
  });
  it('visits the Sun, the planets outward, then the overview', () => {
    const stops = buildTour(bodies);
    expect(stops.map((s) => s.selectId)).toEqual(['sun', 'earth', 'jupiter', null]);
    expect(stops.at(-1)!.distanceKm).toBe(TOUR.overviewDistanceKm);
    expect(stops[1]!.distanceKm).toBeCloseTo(makeEarth().shape.equatorialRadiusKm * TOUR.distanceRadii, 6);
  });
  it('puts the Moon right after Earth, at 6 radii', () => {
    const moon = makeMoon();
    moon.facts = { meanDistanceFromParentKm: { value: 384400, sourceId: 'x' } } as never;
    const stops = buildTour([moon, ...bodies]);
    expect(stops.map((s) => s.selectId)).toEqual(['sun', 'earth', 'moon', 'jupiter', null]);
    expect(stops[2]!.distanceKm).toBeCloseTo(1737.4 * TOUR.distanceRadii, 6);
  });
  it('can tour a filtered selection with its parent and the Sun hidden', () => {
    expect(buildTour([makeMoon()]).map(s => s.selectId)).toEqual(['moon']);
    expect(buildTour([])).toEqual([]);
  });
  it('alternates flight and dwell for each stop, then ends', () => {
    const per = TOUR.flightS + TOUR.dwellS;
    expect(tourPhase(4, 0)).toEqual({ index: 0, phase: 'flight', t: 0 });
    expect(tourPhase(4, TOUR.flightS + TOUR.dwellS / 2)).toEqual({ index: 0, phase: 'dwell', t: 0.5 });
    expect(tourPhase(4, per * 2 + 1)!.index).toBe(2);
    expect(tourPhase(4, per * 4)).toBeNull();
  });
  it('places the camera at the stop distance on the sunlit side', () => {
    const body: Vec3 = [1.5e8, 0, 0];
    const sun: Vec3 = [0, 0, 0];
    const ctx: ControllerContext = { bodyPosition: (id) => (id === 'earth' ? body : sun), bodyRadiusKm: () => 6378, bodyOrientation: () => undefined };
    const stop = buildTour(bodies)[1]!;
    const pose = stopPose(stop, ctx, litAzimuth(body, sun))!;
    expect(length(sub(pose.positionKm, body))).toBeCloseTo(stop.distanceKm, 3);
    expect(pose.positionKm[0]).toBeLessThan(body[0]); // camera between the body and the Sun: lit side
  });
});
