import { describe, expect, it } from 'vitest';
import { makeProbe, makeProbeFile, PROBE_RANGE } from '../../test/fixtures';
import { distance, length, type Vec3 } from '../math/vec3';
import { arcState, centreWeights, decodePath, nearCentre, trajectoryPositionKm } from './path';

const DAY = 86400;
const START = PROBE_RANGE.from;
const orbit = makeProbe().orbit;
const { arcs } = orbit;
const buffer = makeProbeFile();
/** Deliberately not where the cruise path would have it, like the app's approximate planets. */
const jupiter: Vec3 = [1e8, 1.2e8, 0];
const position = (jd: number) => trajectoryPositionKm(orbit, jd, id => (id === 'jupiter' ? jupiter : undefined));

describe('spacecraft paths', () => {
  it('rejects a file of the wrong length', () => {
    expect(() => decodePath(buffer, 301)).toThrow(/13288 bytes/);
  });
  it('follows a curve between its points, with the speed along it', () => {
    const at = arcState(orbit.path!, arcs[0]!, START + 33.3)!;
    const a = 2 * Math.PI * 33.3 / 365.25;
    expect(distance(at.positionKm, [1.5e8 * Math.cos(a), 1.5e8 * Math.sin(a), 0])).toBeLessThan(50);
    expect(length(at.velocityKmS)).toBeCloseTo(1.5e8 * 2 * Math.PI / 365.25 / DAY, 3);
  });
  it('gives both ends and nothing outside', () => {
    expect(arcState(orbit.path!, arcs[0]!, START)!.positionKm[0]).toBeCloseTo(1.5e8, -2);
    expect(arcState(orbit.path!, arcs[0]!, START + 200)).not.toBeNull();
    expect(arcState(orbit.path!, arcs[0]!, START + 200.001)).toBeNull();
    expect(position(START - 0.001)).toBeNull();
  });
  it('shares the position between the Sun and the planet, always adding up to one', () => {
    for (let d = 0; d <= 200; d += 0.7) {
      const weights = centreWeights(orbit, START + d);
      expect(weights.reduce((s, w) => s + w.weight, 0)).toBeCloseTo(1, 12);
    }
    expect(centreWeights(orbit, START + 100).map(w => w.arc.centreId)).toEqual(['jupiter']);
    expect(centreWeights(orbit, START + 40).map(w => w.arc.centreId)).toEqual(['sun']);
  });
  it('keeps the true distance from the planet as the app draws it', () => {
    expect(distance(position(START + 100)!, jupiter)).toBeCloseTo(4e5, -1);
    expect(nearCentre(orbit, START + 100)?.centreId).toBe('jupiter');
    expect(nearCentre(orbit, START + 60)).toBeNull();
  });
  it('never jumps, in either direction of time', () => {
    const step = 1 / 1440;
    for (const join of [80, 90, 110, 120]) {
      const [a, b, c] = [-step, 0, step].map(d => position(START + join + d)!);
      // The fastest real motion here is 30 km/s; the overlap adds the planet's 1.6e8 km error over ten days.
      expect(distance(a!, b!)).toBeLessThan(60 * 400);
      expect(distance(b!, c!)).toBeLessThan(60 * 400);
    }
  });
  it('has no position when the planet has none', () => {
    expect(trajectoryPositionKm(orbit, START + 100, () => undefined)).toBeNull();
  });
});
