import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { length } from '../math/vec3';
import { FLOATS_PER_OBJECT } from './orbit';
import { coveredBy, nearestObject, objectOrbitAu, objectPositionAu, projectPx, type PickView } from './pick';
import type { PopulationId, PopulationIndex } from './schema';

const EPOCH = 2461200.5;
const group = (id: PopulationId, first: number, count: number, epochsJdTdb?: number[]) =>
  ({ id, first, count, listed: count, magnitudeLimit: null, check: { objects: 1, p90AngleDeg: 0, maxAngleDeg: 0 }, ...(epochsJdTdb ? { epochsJdTdb } : {}) });
/** Two belt objects a quarter turn apart, and one comet with an ellipse at each of two dates. */
const index = {
  epochJdTdb: EPOCH, count: 3, groups: [group('belt', 0, 2), group('comets', 2, 1, [EPOCH - 365, EPOCH + 365])],
} as unknown as PopulationIndex;
const orbits = Float32Array.from([
  2, 2, 0, 0, 0, 0,
  2, 2, Math.PI / 2, 0, 0, 0,
  1000, 1, 0, 0.3, 0.2, 0.1,
  1000, 1, 0.001, 0.3, 0.2, 0.1,
]);

/** Looking straight down from 10 AU above the Sun, with x to the right. */
function above(extra: Partial<PickView> = {}): PickView {
  const camera = new PerspectiveCamera(50, 1000 / 800, 0.1, 100);
  camera.updateMatrixWorld();
  return { cameraAu: [0, 0, 10], matrix: camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements, widthPx: 1000, heightPx: 800, screens: [], ...extra };
}
const pixel = (object: number, view = above()) => {
  const p = objectPositionAu(index, orbits, object, EPOCH);
  return projectPx([p[0] - view.cameraAu[0], p[1] - view.cameraAu[1], p[2] - view.cameraAu[2]], view)!;
};
const belt = new Set<PopulationId>(['belt']);

describe('picking a dot', () => {
  it('projects to the pixel the camera draws', () => {
    const p = pixel(0);
    expect(p.y).toBeCloseTo(400, 6);
    expect(p.x).toBeCloseTo(500 + (0.2 / Math.tan((25 * Math.PI) / 180)) * 400, 3);
    expect(projectPx([0, 0, 1], above())).toBeNull(); // behind the camera
  });

  it('takes the nearest dot within reach, and nothing further away', () => {
    const a = pixel(0), b = pixel(1);
    const pick = (x: number, y: number, view = above(), shown: ReadonlySet<PopulationId> = belt) => nearestObject(index, orbits, shown, EPOCH, { x, y }, view, 8);
    expect(pick(a.x + 5, a.y - 5)).toBe(0);
    expect(pick(b.x - 7, b.y)).toBe(1);
    expect(pick(a.x + 9, a.y)).toBeNull();
    expect(pick(a.x, a.y, above(), new Set(['comets']))).toBeNull();
  });

  it('ignores a dot behind a planet but not one in front of it', () => {
    const a = pixel(0);
    const at = (z: number) => above({ screens: [{ centreAu: [2 * z, 0, -10 * z], radiusAu: 0.3 }] });
    expect(nearestObject(index, orbits, belt, EPOCH, a, at(0.5), 8)).toBeNull();
    expect(nearestObject(index, orbits, belt, EPOCH, a, at(1.5), 8)).toBe(0);
    expect(coveredBy([0, 0, -5], { centreAu: [0, 0, 5], radiusAu: 1 })).toBe(false);
  });

  it('places a comet with the ellipse nearest the date', () => {
    const at = (jd: number) => length(objectPositionAu(index, orbits, 2, jd));
    expect(at(EPOCH - 365)).toBeCloseTo(1, 3);
    expect(at(EPOCH + 365)).toBeGreaterThan(5);
  });

  it('draws the orbit through the dot and smoothly past the Sun, even when it reaches 2,000 AU', () => {
    const line = objectOrbitAu(index, orbits, 2, EPOCH + 365);
    const point = (k: number) => [line[k * 3]!, line[k * 3 + 1]!, line[k * 3 + 2]!] as const;
    const n = line.length / 3;
    const dot = objectPositionAu(index, orbits, 2, EPOCH + 365);
    for (const k of [0, n - 1]) point(k).forEach((x, i) => expect(x).toBeCloseTo(dot[i]!, 9));
    let widest = 0;
    for (let k = 1; k < n; k++) {
      const a = point(k - 1), b = point(k);
      const near = Math.min(length(a), length(b));
      if (near < 10) widest = Math.max(widest, length([a[0] - b[0], a[1] - b[1], a[2] - b[2]]) / near);
    }
    expect(widest).toBeLessThan(0.15);
    expect(orbits).toHaveLength(4 * FLOATS_PER_OBJECT);
  });
});
