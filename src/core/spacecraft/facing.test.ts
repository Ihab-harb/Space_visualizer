import { describe, expect, it } from 'vitest';
import { apply, mul, transpose } from '../math/mat3';
import { length, normalize, sub, type Vec3 } from '../math/vec3';
import { facingMatrix } from './facing';

describe('how a model is turned', () => {
  const craft: Vec3 = [5e8, -2e8, 3e7];
  it.each<[string, Vec3]>([['a planet', [1e8, 4e7, 0]], ['straight above', [5e8, -2e8, 9e8]], ['straight below', [5e8, -2e8, -9e8]], ['the same place', craft]])('points +Z at %s, as a turn without stretching', (_, target) => {
    const m = facingMatrix(craft, target);
    const product = mul(m, transpose(m));
    [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => expect(product[i]).toBeCloseTo(v, 12));
    // A mirror image would have -1.
    expect(m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6])).toBeCloseTo(1, 12);
    if (target !== craft) expect(length(sub(apply(m, [0, 0, 1]), normalize(sub(target, craft))))).toBeLessThan(1e-12);
  });
  it('keeps +Y to the north', () => {
    expect(apply(facingMatrix(craft, [0, 0, 0]), [0, 1, 0])[2]).toBeGreaterThan(0.99);
  });
});
