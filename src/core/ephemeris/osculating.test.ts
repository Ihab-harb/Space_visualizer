import { describe, expect, it } from 'vitest';
import { DEG, normalizeRadPi } from '../math/angles';
import { distance } from '../math/vec3';
import { perifocalToEcliptic, positionAtEccentricAnomaly } from './conic';
import { stateToConic } from './osculating';

const gm = 1.32712440041e11;

describe('stateToConic', () => {
  it.each([
    [0.0785, 10.59], [0.0785, 157.3], [0, 157.3],
    [0.0785, 0], [0.0785, 180], [0, 180], [0, 0],
  ])('recovers the state of an ellipse at e=%f and i=%f degrees', (e, i) => {
    const el = { aKm: 4.14e8, e, iRad: i * DEG, nodeRad: 80.3 * DEG, argPeriRad: 73.6 * DEG };
    const E = -1.92;
    const r = positionAtEccentricAnomaly(el, E);
    const speed = Math.sqrt(gm / el.aKm) / (1 - e * Math.cos(E));
    const v = perifocalToEcliptic(el, -speed * Math.sin(E), speed * Math.sqrt(1 - e * e) * Math.cos(E));
    const { conic, eccentricAnomalyRad } = stateToConic(r, v, gm);
    expect(Math.abs(conic.aKm / el.aKm - 1)).toBeLessThan(1e-9);
    expect(Math.abs(conic.e - e)).toBeLessThan(e ? e * 1e-9 : 1e-12);
    expect(Math.abs(conic.iRad - el.iRad)).toBeLessThan(1e-9);
    if (i > 0 && i < 180) {
      expect(Math.abs(normalizeRadPi(conic.nodeRad - el.nodeRad))).toBeLessThan(1e-9);
      if (e > 0) expect(Math.abs(normalizeRadPi(conic.argPeriRad - el.argPeriRad))).toBeLessThan(1e-9);
    }
    expect(distance(positionAtEccentricAnomaly(conic, eccentricAnomalyRad), r)).toBeLessThan(1e-3);
  });

  it('rejects an unbound state', () => {
    expect(() => stateToConic([1, 0, 0], [0, 2, 0], 1)).toThrow('not an ellipse (e = 3)');
  });
});
