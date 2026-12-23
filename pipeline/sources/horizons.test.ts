import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { acceptHorizons, horizonsChunkUrl, horizonsError, horizonsListUrl, horizonsVectorUrl, moonChunkUrl, moonListUrl, parseHorizonsStateTable, parseHorizonsVector, parseHorizonsVectorTable, REFERENCE_BODIES } from './horizons';

describe('REFERENCE_BODIES', () => {
  it('holds the body centres of Earth, Mars, Jupiter, Saturn and Neptune for the centre checks', () => {
    const centres = Object.fromEntries(REFERENCE_BODIES.filter((b) => b.body.endsWith('-centre')).map((b) => [b.body, b.command]));
    expect(centres).toEqual({ 'earth-centre': '399', 'mars-centre': '499', 'jupiter-centre': '599', 'saturn-centre': '699', 'neptune-centre': '899' });
  });
});

// Trimmed from a real response (Jupiter body centre, 2000-01-01 12:00 TDB, ecliptic J2000, Sun centre).
const RESULT = [
  '*******************************************************************************',
  '            JDTDB,            Calendar Date (TDB),                      X,                      Y,                      Z,',
  '$$SOE',
  '2451545.000000000, A.D. 2000-Jan-01 12:00:00.0000,  5.985676246570644E+08,  4.396046799481729E+08, -1.522686167298746E+07,',
  '$$EOE',
].join('\n');

describe('Horizons helpers', () => {
  it('parses the vector line', () => {
    expect(parseHorizonsVector(RESULT)).toEqual([5.985676246570644e8, 4.396046799481729e8, -1.522686167298746e7]);
  });
  it('throws when there is no ephemeris block', () => {
    expect(() => parseHorizonsVector('No ephemeris for target "Mars" prior to A.D. 1600')).toThrow(/\$\$SOE/);
  });
  it('builds a quoted-parameter URL', () => {
    const url = new URL(horizonsVectorUrl('5', 2451545));
    expect(url.searchParams.get('COMMAND')).toBe("'5'");
    expect(url.searchParams.get('CENTER')).toBe("'500@10'");
    expect(url.searchParams.get('TLIST')).toBe("'2451545'");
  });
  it('parses every row of a vector table', () => {
    const rows = parseHorizonsVectorTable(readFileSync('pipeline/fixtures/horizons-moon-vectors.txt', 'utf8'));
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual({ jdTdb: 2451545.125, positionKm: [-2.845529015106648e5, -2.827751439206651e5, 3.613377054107668e4] });
  });
  it('throws on a non-numeric row', () => {
    expect(() => parseHorizonsVectorTable(['$$SOE', '2451545.0, A.D., abc, 1, 2,', '$$EOE'].join('\n'))).toThrow(/not numeric/);
  });
  it('throws on an empty field', () => {
    expect(() => parseHorizonsVectorTable(['$$SOE', '2451545.0, A.D., , 1, 2,', '$$EOE'].join('\n'))).toThrow(/not numeric/);
  });
  it('reads positions and velocities from each state row', () => {
    const rows = [
      '2451545.000, A.D. 2000-Jan-01 12:00:00.0000, 10, 20, 30, 1.0E-2, -2, 3,',
      '2451545.125, A.D. 2000-Jan-01 15:00:00.0000, 11, 21, 31, 1, -1, 2,',
      '2451545.250, A.D. 2000-Jan-01 18:00:00.0000, 12, 22, 32, 2, 0, 1,',
    ];
    expect(parseHorizonsStateTable(['$$SOE', ...rows, '$$EOE'].join('\n'))).toEqual([
      { jdTdb: 2451545, positionKm: [10, 20, 30], velocityKmS: [0.01, -2, 3] },
      { jdTdb: 2451545.125, positionKm: [11, 21, 31], velocityKmS: [1, -1, 2] },
      { jdTdb: 2451545.25, positionKm: [12, 22, 32], velocityKmS: [2, 0, 1] },
    ]);
    expect(() => parseHorizonsStateTable(RESULT)).toThrow(/not numeric/);
  });
  it('checks the Horizons error line and the number of complete table rows before caching', () => {
    const error = 'No ephemeris for target "Charon" prior to A.D. 1800-JAN-03 00:00:00.0000 TDB';
    const result = 'Header\n  ' + error + '\nTrailer';
    expect(horizonsError(result)).toBe(error);
    expect(horizonsError(RESULT)).toBeNull();
    const accept = acceptHorizons(3);
    expect(accept(JSON.stringify({ result }))).toBe(error);
    expect(accept(JSON.stringify({ result: RESULT, error }))).toBe(error);
    const fixture = readFileSync('pipeline/fixtures/horizons-moon-vectors.txt', 'utf8');
    expect(accept(JSON.stringify({ result: fixture }))).toBeNull();
    expect(accept(JSON.stringify({ result: fixture.replace(/^2451545\.125.*$/m, '') }))).toMatch(/2.*3/);
    expect(accept(JSON.stringify({ result: fixture.split('$$EOE')[0] }))).toBeTruthy();
    expect(accept('<html>service unavailable</html>')).toBeTruthy();
  });
  it('constructs interval and list queries for any body and centre', () => {
    const query = { command: '501', centre: '599', startJdTdb: 2451545, stopJdTdb: 2451555, stepMinutes: 180, vectors: 'position' } as const;
    const params = new URL(horizonsChunkUrl(query)).searchParams;
    expect(params.get('COMMAND')).toBe("'501'");
    expect(params.get('CENTER')).toBe("'500@599'");
    expect(params.get('VEC_TABLE')).toBe("'1'");
    const list = new URL(horizonsListUrl({ command: '9', centre: 'sun', jdsTdb: [0, 1], vectors: 'state' })).searchParams;
    expect(list.get('TLIST')).toBe("'0 1'");
    expect(list.get('CENTER')).toBe("'500@10'");
    expect(list.get('VEC_TABLE')).toBe("'2'");
  });
  it('preserves both Moon query URLs used by existing caches', () => {
    const head = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27301%27&OBJ_DATA=%27NO%27&MAKE_EPHEM=%27YES%27&';
    const tail = '&CENTER=%27500%40399%27&REF_PLANE=%27ECLIPTIC%27&REF_SYSTEM=%27ICRF%27&EPHEM_TYPE=%27VECTORS%27&VEC_TABLE=%271%27&OUT_UNITS=%27KM-S%27&TIME_TYPE=%27TDB%27&CSV_FORMAT=%27YES%27';
    expect(moonChunkUrl(2378496.5, 2380322.5, 180)).toBe(head + 'START_TIME=%27JD+2378496.5%27&STOP_TIME=%27JD+2380322.5%27&STEP_SIZE=%27180+m%27' + tail);
    expect(moonListUrl([1, 2])).toBe(head + 'TLIST=%271+2%27&TLIST_TYPE=%27JD%27' + tail);
  });
  it('moonChunkUrl has CENTER 500@399 and COMMAND 301', () => {
    const url = new URL(moonChunkUrl(2451545, 2451555, 180));
    expect(url.searchParams.get('COMMAND')).toBe("'301'");
    expect(url.searchParams.get('CENTER')).toBe("'500@399'");
    expect(url.searchParams.get('START_TIME')).toBe("'JD 2451545'");
    expect(url.searchParams.get('STOP_TIME')).toBe("'JD 2451555'");
    expect(url.searchParams.get('STEP_SIZE')).toBe("'180 m'");
    expect(url.searchParams.get('REF_PLANE')).toBe("'ECLIPTIC'");
  });
});
