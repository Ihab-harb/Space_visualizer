import { describe, expect, it } from 'vitest';
import { makeEllipseMoon, makeEllipseTable } from '../../test/fixtures';
import { distance } from '../math/vec3';
import { evaluateEllipseSegments } from './ellipseSegments';
import { satelliteOrbitPathKm } from './system';

describe('satellite paths with an ellipse table', () => {
  const moon = makeEllipseMoon();
  const start = moon.orbit.table.validFromJdTdb;
  const file = { ...makeEllipseTable(), startJdTdb: start };
  const tables = new Map([[moon.id, file]]);

  it('starts at the moon and returns to it after one revolution', () => {
    const jd = start + 4;
    const path = satelliteOrbitPathKm(moon.orbit, tables, moon.id, jd, 120);
    expect(path).toHaveLength(120);
    expect(distance(path[0], evaluateEllipseSegments(file, jd)!)).toBeLessThan(1e-6);
    expect(distance(path[119], path[0])).toBeLessThan(1e-6);
  });

  it('has no path outside the table when the moon has no fallback', () => {
    expect(satelliteOrbitPathKm(moon.orbit, tables, moon.id, start - 1, 120)).toEqual([]);
  });

  it('draws the satellite position and the full orbit in a tilted plane', () => {
    const rotated = { ...file, fitPole: [1, 0, 0] as const };
    const jd = start + 4;
    const path = satelliteOrbitPathKm(moon.orbit, new Map([[moon.id, rotated]]), moon.id, jd, 120);
    const local = satelliteOrbitPathKm(moon.orbit, tables, moon.id, jd, 120);
    expect(distance(path[0], evaluateEllipseSegments(rotated, jd)!)).toBeLessThan(1e-6);
    for (const [i, [x, y, z]] of local.entries()) {
      expect(distance(path[i], [z, x, y])).toBeLessThan(1e-6);
    }
  });
});
