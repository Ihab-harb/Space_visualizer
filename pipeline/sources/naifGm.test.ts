import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseGmKernel, systemMassRatio } from './naifGm';

const text = readFileSync('pipeline/fixtures/gm_de440.tpc', 'utf8');

describe('parseGmKernel', () => {
  it('reads BODY399_GM and BODY301_GM (km^3/s^2), handling D and E exponents', () => {
    const gm = parseGmKernel(text);
    expect(gm.get(399)).toBeCloseTo(398600.435507, 5);
    expect(gm.get(301)).toBeCloseTo(4902.800118, 5);
    expect(gm.get(3)).toBeCloseTo(403503.23562548, 5);
    expect(gm.get(10)).toBeCloseTo(1.3271244004127942e11, -3);
  });

  it('ignores variables that are not a body GM', () => {
    expect([...parseGmKernel(text).keys()].sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 8, 9, 10, 301, 399, 401, 402, 501, 502, 503, 504, 601, 602, 606, 608, 801, 901, 20136108, 20136199]);
  });
});

it('takes the satellite share of the entire system GM and identifies missing kernel entries', () => {
  const gm = new Map([[901, 105.8799888601881], [9, 975.5]]);
  expect(systemMassRatio(gm, 901, 9)).toBeCloseTo(105.8799888601881 / 975.5, 12);
  expect(() => systemMassRatio(gm, 902, 9)).toThrow('GM kernel: BODY902_GM missing');
  expect(() => systemMassRatio(gm, 901, 8)).toThrow('GM kernel: BODY8_GM missing');
});
