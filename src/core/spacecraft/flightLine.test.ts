import { describe, expect, it } from 'vitest';
import { createCatalog } from '../catalog/catalog';
import { makeCatalogFiles, makeProbe, PROBE_RANGE } from '../../test/fixtures';
import { distance, length, type Vec3 } from '../math/vec3';
import { systemState } from '../ephemeris/system';
import { craftPlace, lastBelow, loopWindow, planetLine, sunLine } from './flightLine';
import { momentView } from './view';

const probe = makeProbe();
const files = makeCatalogFiles();
const catalog = createCatalog(files.regions, files.sources, [files.bodies]);
const at = (p: Float64Array, i: number): Vec3 => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];

describe('flight lines', () => {
  const place = craftPlace(probe.orbit, catalog);
  const line = sunLine(probe.orbit, place)!;
  it('put the craft where the scene puts it', () => {
    for (const day of [5, 85, 100, 118, 199]) {
      const jd = PROBE_RANGE.from + day;
      const scene = systemState([...catalog.bodies, probe], catalog.ephemerisTables, jd).get('probe')!.positionKm;
      expect(distance(place(jd)!, scene)).toBeLessThan(1e-3);
    }
  });
  it('run through the whole mission in order, close to the curve', () => {
    expect(line.jdsTdb[0]).toBe(PROBE_RANGE.from);
    expect(line.jdsTdb.at(-1)).toBe(PROBE_RANGE.to);
    for (let i = 1; i < line.jdsTdb.length; i++) {
      expect(line.jdsTdb[i]!).toBeGreaterThan(line.jdsTdb[i - 1]!);
      expect(line.lengthsKm[i]!).toBeGreaterThanOrEqual(line.lengthsKm[i - 1]!);
      const middle = place((line.jdsTdb[i]! + line.jdsTdb[i - 1]!) / 2)!;
      const a = at(line.positionsKm, i - 1), b = at(line.positionsKm, i);
      const chord: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      expect(distance(middle, chord)).toBeLessThanOrEqual(1.01e-3 * length(middle) + 1);
    }
  });
  it('show one turn either side of now round a planet', () => {
    const loops = planetLine(probe.orbit, probe.orbit.arcs[1]!);
    expect(loops.anglesRad.at(-1)).toBeCloseTo(4 * Math.PI, 1); // 40 days at 20 days a turn
    const start = loopWindow(loops, PROBE_RANGE.from + 80);
    expect(start.from).toBe(0);
    expect(loops.jdsTdb[start.to]! - PROBE_RANGE.from).toBeCloseTo(100, 0);
    const middle = loopWindow(loops, PROBE_RANGE.from + 100);
    expect(middle.from).toBeLessThanOrEqual(1);
    expect(middle.to).toBe(loops.jdsTdb.length - 1);
  });
  it('finds the last value not above a limit', () => {
    const v = Float64Array.of(1, 2, 2, 5);
    expect([0, 1, 2, 4, 9].map(x => lastBelow(v, x))).toEqual([-1, 0, 2, 2, 3]);
  });
});

describe('the view of a moment', () => {
  const body: Vec3 = [1e8, 0, 0];
  const crafts: Vec3[] = [[1e8 - 4e5, 0, 0], [1e8, 4e5, 0], [1e8 + 4e5, 0, 0], [1e8, 3e5, Math.sqrt(7) * 1e5]];
  const look = (craft: Vec3, narrow: boolean) => {
    const v = momentView(craft, body, narrow), az = v.azDeg * Math.PI / 180, el = v.elDeg * Math.PI / 180;
    const u = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    const to = body.map((x, i) => x - craft[i]!) as [number, number, number];
    const depth = v.distanceKm - (u[0]! * to[0] + u[1]! * to[1] + u[2]! * to[2]);
    const up = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
    return { ...v, depth, x: (-Math.sin(az) * to[0] + Math.cos(az) * to[1]) / depth, y: (up[0]! * to[0] + up[1]! * to[1] + up[2]! * to[2]) / depth };
  };
  it('puts the body right of the craft and behind it, clear of the panels', () => {
    for (const craft of crafts) {
      const v = look(craft, false);
      expect(v.distanceKm).toBeCloseTo(6e5, 0);
      expect(v.depth).toBeGreaterThan(v.distanceKm);
      expect(v.x).toBeGreaterThan(0.14);
      expect(v.x).toBeLessThan(0.44);
      expect(Math.abs(v.y)).toBeLessThan(0.17);
    }
  });
  it('puts the body below the craft on a phone', () => {
    for (const craft of crafts) {
      const v = look(craft, true);
      expect(Math.abs(v.x)).toBeLessThan(0.11);
      expect(v.y).toBeLessThan(-0.07);
    }
  });
  it('keeps the body near the craft over a pole, where it can only be above or below', () => {
    for (const craft of [[1e8, 0, 4e5], [1e8, 0, -4e5]] as Vec3[]) for (const narrow of [false, true]) {
      const v = look(craft, narrow);
      expect(v.depth).toBeGreaterThan(v.distanceKm);
      expect(Math.abs(v.y)).toBeLessThan(0.25);
    }
  });
  it('has a view of the Sun too', () => {
    expect(momentView([7e6, 0, 0], [0, 0, 0]).distanceKm).toBeCloseTo(1.05e7, 0);
  });
});
