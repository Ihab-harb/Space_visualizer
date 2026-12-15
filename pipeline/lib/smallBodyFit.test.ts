import { describe, expect, it } from 'vitest';
import { smallBodyPosition } from '../../src/core/ephemeris/chebyshev';
import { add } from '../../src/core/math/vec3';
import comet from '../fixtures/sbdb-67P.json';
import { parseSmallBody, SMALL_BODIES } from '../sources/smallBodies';
import { fitSmallBody } from './smallBodyFit';

const body = parseSmallBody(SMALL_BODIES.find(b => b.des === '67P')!, comet);
const start = body.basis.epochJdTdb;
const rows = Array.from({ length: 129 }, (_, i) => ({
  jdTdb: start + i,
  positionKm: add(smallBodyPosition(body.basis, start + i), [i * 100, 3, 7]),
}));

describe('small body correction fits', () => {
  it('measures independent dates and keeps uncorrected drift separate', () => {
    const { check } = fitSmallBody(body, rows);
    expect(check.heldOut.sampleCount).toBe(64);
    expect(check.heldOut.maxDistanceErrorKm).toBeLessThan(0.001);
    expect(check.maxUncorrectedKm).toBeGreaterThan(12000);
    expect(check.maxJoinKm).toBeLessThan(0.001);
  });
  it('requires separate half-day checks for a daily fit', () => {
    expect(() => fitSmallBody(body, rows, rows)).toThrow(/off-grid/);
    const half = rows.slice(1).map((row, i) => ({
      jdTdb: row.jdTdb - .5,
      positionKm: add(smallBodyPosition(body.basis, row.jdTdb - .5), [(i + .5) * 100, 3, 7]),
    }));
    expect(fitSmallBody(body, rows, half).check.heldOut.sampleCount).toBe(128);
  });
  it('rejects a missing day and an error at a held-out date', () => {
    expect(() => fitSmallBody(body, rows.filter((_, i) => i !== 5))).toThrow();
    const bad = structuredClone(rows);
    bad[15]!.positionKm = [0, 0, 0];
    expect(() => fitSmallBody(body, bad)).toThrow(/target/);
  });
});
