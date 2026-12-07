import { describe, expect, it } from 'vitest';
import { fitTable } from '../../../pipeline/lib/chebyshevFit';
import { makeMoonTable, makeTableBody } from '../../test/fixtures';
import { DEG, normalizeRadPi } from '../math/angles';
import { distance } from '../math/vec3';
import { perifocalToEcliptic, positionAtEccentricAnomaly } from './conic';
import { SECONDS_PER_DAY } from '../units';
import { solveKeplerElliptic } from './kepler';
import { stateToConic, tableOrbitConic } from './osculating';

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

describe('tableOrbitConic', () => {
  const el = { aKm: 4.14e8, e: 0.0785, iRad: 10.59 * DEG, nodeRad: 80.3 * DEG, argPeriRad: 73.6 * DEG };
  const body = makeTableBody();
  const jd0 = body.orbit.table.validFromJdTdb;
  const n = Math.sqrt(gm / el.aKm ** 3) * SECONDS_PER_DAY;
  const samples = Array.from({ length: 257 }, (_, i) => ({
    jdTdb: jd0 + i * 0.5,
    positionKm: positionAtEccentricAnomaly(el, solveKeplerElliptic(n * i * 0.5 - 1, el.e)),
  }));
  const segments = fitTable(samples, { startJdTdb: jd0, segmentDays: 64, degree: 12, roundKm: 0 });
  const file = { ...makeMoonTable(), bodyId: body.id, centreId: 'sun', segmentDays: 64, degree: 12, segments };
  const tables = new Map([[body.id, file]]);
  const orbit = { ...body.orbit, table: { ...body.orbit.table, validToJdTdb: jd0 + 128 } };
  it.each([0, 0.1, 32, 64, 127.9, 128])('recovers the orbit at day %f', dt => {
    const result = tableOrbitConic(orbit, tables, body.id, jd0 + dt)!;
    expect(Math.abs(result.conic.aKm / el.aKm - 1)).toBeLessThan(1e-6);
    expect(distance(positionAtEccentricAnomaly(result.conic, result.eccentricAnomalyRad),
      positionAtEccentricAnomaly(el, solveKeplerElliptic(n * dt - 1, el.e)))).toBeLessThan(1e-3);
  });
  it('returns null outside the orbit range and for a missing table', () => {
    expect(tableOrbitConic(body.orbit, tables, body.id, body.orbit.table.validToJdTdb + 1)).toBeNull();
    expect(tableOrbitConic(orbit, tables, body.id, jd0 + 129)).toBeNull();
    expect(tableOrbitConic(orbit, new Map(), body.id, jd0)).toBeNull();
  });
});
