import { describe, expect, it } from 'vitest';
import { type Vec3 } from '../math/vec3';
import { drawnShells, FIELD_SHELLS, insideMagnetopause, magnetopauseAngleAt, magnetopauseRadius } from './magnetopause';

describe('magnetopauseRadius', () => {
  it('starts at the standoff radius and flares into an open tail', () => {
    expect(magnetopauseRadius(10, 0)).toBe(10);
    expect(magnetopauseRadius(10, Math.PI / 2)).toBeCloseTo(10 * 2 ** 0.6, 9);
    expect(magnetopauseRadius(10, Math.PI)).toBe(Infinity);

    let previousRadius = 10;
    for (let i = 1; i < 16; i++) {
      const radius = magnetopauseRadius(10, i * Math.PI / 16);
      expect(radius).toBeGreaterThan(previousRadius);
      previousRadius = radius;
    }
  });

  it('is symmetric about the Sun line and open at both ends of the tail', () => {
    expect(magnetopauseRadius(10, -Math.PI / 2)).toBeCloseTo(magnetopauseRadius(10, Math.PI / 2), 9);
    expect(magnetopauseRadius(10, -Math.PI)).toBe(Infinity);
    expect(magnetopauseRadius(10, 4)).toBe(Infinity);
  });
});

describe('magnetopauseAngleAt', () => {
  it('inverts the radius so a tail can stop at a set length', () => {
    expect(magnetopauseAngleAt(10, 10)).toBe(0);
    expect(magnetopauseAngleAt(10, 10 * 2 ** 0.6)).toBeCloseTo(Math.PI / 2, 9);
    const angle = magnetopauseAngleAt(10, 200);
    expect(angle).toBeLessThan(Math.PI);
    expect(magnetopauseRadius(10, angle)).toBeCloseTo(200, 6);
  });

  it('returns 0 inside the nose and NaN for bad input', () => {
    expect(magnetopauseAngleAt(10, 5)).toBe(0);
    expect(magnetopauseAngleAt(0, 5)).toBeNaN();
    expect(magnetopauseAngleAt(10, Infinity)).toBeNaN();
  });
});

describe('insideMagnetopause', () => {
  const sunDir: Vec3 = [1, 0, 0];

  it('includes the centre, nose boundary and anti-solar tail', () => {
    expect(insideMagnetopause([0, 0, 0], sunDir, 10)).toBe(true);
    expect(insideMagnetopause([9, 0, 0], sunDir, 10)).toBe(true);
    expect(insideMagnetopause([10, 0, 0], sunDir, 10)).toBe(true);
    expect(insideMagnetopause([11, 0, 0], sunDir, 10)).toBe(false);
    expect(insideMagnetopause([-30, 0, 0], sunDir, 10)).toBe(true);
  });

  it('orients the nose towards the supplied Sun direction', () => {
    expect(insideMagnetopause([0, 11, 0], [0, 1, 0], 10)).toBe(false);
    expect(insideMagnetopause([11, 0, 0], [0, 1, 0], 10)).toBe(true);
  });
});

describe('drawnShells', () => {
  it('selects the illustrative shells strictly below the nose', () => {
    expect(FIELD_SHELLS).toEqual([1.5, 2, 3, 5, 8, 12, 20, 40, 80]);
    expect(drawnShells(10)).toEqual([1.5, 2, 3, 5, 8]);
    expect(drawnShells(8)).toEqual([1.5, 2, 3, 5]);
  });

  it('keeps the three innermost shells when the nose is small or unknown', () => {
    expect(drawnShells(1.8)).toEqual([1.5, 2, 3]);
    expect(drawnShells(null)).toEqual([1.5, 2, 3]);
  });
});
