import { expect, it } from 'vitest';
import { ZERO, type Vec3 } from '../../core/math/vec3';
import { ECLIPSE } from './chunks';
import { eclipseLight, occluderVisibility } from './eclipseMath';
import { ECLIPSE_TINT } from './illustrative';

const sun: Vec3 = [1000, 0, 0];
const moon = (y: number, atmosphere = false) => ({ posTrue: [10, y, 0] as Vec3, radiusTrue: 1, atmosphere });

it('covers the solar disc on axis and recovers monotonically through the penumbra', () => {
  expect(occluderVisibility(ZERO, sun, 1000, 20, moon(0))).toEqual({ visible: 0, umbra: 1 });
  let previous = 0;
  for (let i = 0; i <= 200; i++) {
    const { visible } = occluderVisibility(ZERO, sun, 1000, 20, moon(i / 100));
    expect(visible).toBeGreaterThanOrEqual(previous);
    expect(visible).toBeLessThanOrEqual(1);
    previous = visible;
  }
  expect(previous).toBe(1);
  expect(occluderVisibility(ZERO, sun, 1000, 20, { ...moon(0), posTrue: [1100, 0, 0] }).visible).toBe(1);
});

it('applies a copper floor in atmospheric totality without adding light to partial coverage', () => {
  const dim = eclipseLight(ZERO, sun, 20, [moon(0, true)]);
  expect(dim[0]).toBeCloseTo(ECLIPSE_TINT.floor * (1 - ECLIPSE_TINT.centreDarkening));
  expect(dim[0]).toBeGreaterThan(dim[1]);
  expect(dim[1]).toBeGreaterThan(dim[2]);
  const partial = moon(1, true);
  const { visible } = occluderVisibility(ZERO, sun, 1000, 20, partial);
  expect(visible).toBeGreaterThan(ECLIPSE_TINT.floor);
  expect(eclipseLight(ZERO, sun, 20, [partial])[0]).toBeCloseTo(visible, 12);
  expect(eclipseLight(ZERO, sun, 20, [partial, moon(0)])).toEqual([0, 0, 0]);
  expect(ECLIPSE).toContain('max(visAir, floorLight)');
});
