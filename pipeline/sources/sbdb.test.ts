import { describe, expect, it } from 'vitest';
import { horizonsSolutionId, parseSbdb } from './sbdb';

const header = 'Target body name: 136199 Eris (2003 UB313)        {source: JPL#103}';
const ceres = {
  object: { des: '1', orbit_id: '48' },
  orbit: { source: 'JPL', orbit_id: '48', first_obs: '1995-01-05', last_obs: '2021-01-28', data_arc: '9520', condition_code: '0' },
};

describe('small-body orbit provenance', () => {
  it('reads the target solution and rejects a different body or a mixed fit', () => {
    expect(horizonsSolutionId(header, '136199;')).toBe('103');
    expect(() => horizonsSolutionId(header, '1;')).toThrow(/target/);
    expect(() => horizonsSolutionId(header, '136199;', '102')).toThrow(/solution/);
    expect(() => horizonsSolutionId('Center body name: Sun (10) {source: DE441}', '136199;')).toThrow(/target/);
  });

  it('preserves a zero condition code and the observation arc as reported', () => {
    expect(parseSbdb(ceres, '1;', '48')).toEqual({
      solutionId: '48', conditionCode: 0, firstObservation: '1995-01-05', lastObservation: '2021-01-28', arcDays: 9520,
      sourceId: 'jpl-sbdb-1',
    });
  });

  it('rejects a swapped designation, a newer solution and incomplete or malformed records', () => {
    expect(() => parseSbdb(ceres, '4;', '48')).toThrow();
    expect(() => parseSbdb(ceres, '1;', '47')).toThrow();
    for (const change of [
      { source: 'MPC' }, { orbit_id: '49' }, { condition_code: null }, { condition_code: '' },
      { condition_code: '10' }, { data_arc: '-1' }, { first_obs: '2025-01-01' }, { last_obs: '2021-02-31' },
    ]) {
      expect(() => parseSbdb({ ...ceres, orbit: { ...ceres.orbit, ...change } }, '1;', '48')).toThrow();
    }
  });
});
