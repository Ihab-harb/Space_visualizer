import type { Vec3 } from '../../src/core/math/vec3';
import type { CalendarDate } from '../../src/core/time/julian';

export const HORIZONS_API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
export const HORIZONS_RETRY_DELAYS_MS = [5000, 10000, 20000, 40000, 80000, 160000] as const;
export const HORIZONS_GAP_MS = 400;

/** System barycentres; JPL's approximate elements are compared against these. '3' = Earth-Moon barycentre. */
export const REFERENCE_BODIES = [
  { body: 'mercury', command: '1' },
  { body: 'venus', command: '2' },
  { body: 'earth', command: '3' },
  { body: 'mars', command: '4' },
  { body: 'jupiter', command: '5' },
  { body: 'saturn', command: '6' },
  { body: 'uranus', command: '7' },
  { body: 'neptune', command: '8' },
  // Earth's body centre (not the barycentre): the Moon table's centre is Earth's centre.
  { body: 'earth-centre', command: '399' },
  // The planet centres of the four planets drawn off their system barycentres (M3.2).
  { body: 'mars-centre', command: '499' },
  { body: 'jupiter-centre', command: '599' },
  { body: 'saturn-centre', command: '699' },
  { body: 'neptune-centre', command: '899' },
] as const;

/** Six dates inside Table 1 (1800-2050) and three outside it but inside Table 2 (3000 BC - AD 3000). */
export const REFERENCE_JDS = [1355795.0, 1721423.5, 2385000.5, 2415020.0, 2433282.5, 2451545.0, 2461317.5, 2469807.5, 2816795.0];

export interface HorizonsReference {
  retrievedAt: string;
  query: Record<string, string>;
  samples: Array<{ body: string; command: string; jdTdb: number; positionKm: [number, number, number] }>;
}

export const REFERENCE_QUERY: Record<string, string> = {
  CENTER: "'500@10'",
  REF_PLANE: "'ECLIPTIC'",
  REF_SYSTEM: "'ICRF'",
  EPHEM_TYPE: "'VECTORS'",
  VEC_TABLE: "'1'",
  OUT_UNITS: "'KM-S'",
  TIME_TYPE: "'TDB'",
  CSV_FORMAT: "'YES'",
};

export function horizonsVectorUrl(command: string, jdTdb: number): string {
  return horizonsListUrl({ command, centre: 'sun', jdsTdb: [jdTdb], vectors: 'position' });
}

/** Extract X, Y, Z (km) from the first line between $$SOE and $$EOE of a CSV vector table. */
export function parseHorizonsVector(result: string): Vec3 {
  const first = tableLines(result)[0];
  if (!first) throw new Error('Horizons result contains no vector rows');
  return vectorAt(first.split(','), 2);
}

interface VectorQuery {
  command: string;
  centre: string;
  vectors: 'position' | 'state';
}

function vectorQueryUrl(q: VectorQuery, times: Record<string, string>): string {
  const params = new URLSearchParams({
    format: 'json',
    COMMAND: `'${q.command}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    ...times,
    ...REFERENCE_QUERY,
    CENTER: `'500@${q.centre === 'sun' ? '10' : q.centre}'`,
    VEC_TABLE: q.vectors === 'state' ? "'2'" : "'1'",
  });
  return `${HORIZONS_API}?${params.toString()}`;
}

export function horizonsChunkUrl(q: VectorQuery & { startJdTdb: number; stopJdTdb: number; stepMinutes: number }): string {
  return vectorQueryUrl(q, {
    START_TIME: `'JD ${q.startJdTdb}'`,
    STOP_TIME: `'JD ${q.stopJdTdb}'`,
    STEP_SIZE: `'${q.stepMinutes} m'`,
  });
}

export function horizonsListUrl(q: VectorQuery & { jdsTdb: readonly number[] }): string {
  return vectorQueryUrl(q, { TLIST: `'${q.jdsTdb.join(' ')}'`, TLIST_TYPE: "'JD'" });
}

const MOON_QUERY = { command: '301', centre: '399', vectors: 'position' } as const;

/** Geocentric Moon vectors (ecliptic J2000, TDB) for [start, stop] at a fixed step. */
export function moonChunkUrl(startJdTdb: number, stopJdTdb: number, stepMinutes: number): string {
  return horizonsChunkUrl({ ...MOON_QUERY, startJdTdb, stopJdTdb, stepMinutes });
}

/** Geocentric Moon vectors at a list of Julian dates (TDB). */
export function moonListUrl(jdsTdb: readonly number[]): string {
  return horizonsListUrl({ ...MOON_QUERY, jdsTdb });
}

function tableLines(result: string): string[] {
  const start = result.indexOf('$$SOE');
  const end = result.indexOf('$$EOE', start + 5);
  if (start < 0 || end < 0) throw new Error('Horizons result has no complete $$SOE/$$EOE block');
  return result.slice(start + 5, end).split('\n').filter(line => line.trim() !== '');
}

function numberAt(parts: string[], column: number): number {
  const field = parts[column]?.trim();
  const value = field ? Number(field) : NaN;
  if (!Number.isFinite(value)) throw new Error(`Horizons vector line not numeric: ${parts.join(',')}`);
  return value;
}

function vectorAt(parts: string[], column: number): Vec3 {
  return [numberAt(parts, column), numberAt(parts, column + 1), numberAt(parts, column + 2)];
}

/** Every row between $$SOE and $$EOE of a CSV vector table: JD (TDB) and X, Y, Z in km. */
export function parseHorizonsVectorTable(result: string): Array<{ jdTdb: number; positionKm: Vec3 }> {
  return tableLines(result).map(line => {
    const parts = line.split(',');
    return { jdTdb: numberAt(parts, 0), positionKm: vectorAt(parts, 2) };
  });
}

export function parseHorizonsStateTable(result: string): Array<{ jdTdb: number; positionKm: Vec3; velocityKmS: Vec3 }> {
  return tableLines(result).map(line => {
    const parts = line.split(',');
    return { jdTdb: numberAt(parts, 0), positionKm: vectorAt(parts, 2), velocityKmS: vectorAt(parts, 5) };
  });
}

export function horizonsError(result: string): string | null {
  return result.match(/^[^\S\r\n]*No ephemeris for target[^\r\n]*/im)?.[0].trim() ?? null;
}

/** Validate the JSON envelope and the complete vector table before publishing a chunk. */
export function acceptHorizons(expectedRows: number): (text: string) => string | null {
  return text => {
    try {
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') return 'Missing Horizons response';
      if ('error' in data) return String(data.error) || 'Horizons reported an error';
      if (typeof data.result !== 'string') return 'Missing Horizons result';
      const error = horizonsError(data.result);
      if (error) return error;
      const rows = tableLines(data.result).length;
      return rows < expectedRows ? `Horizons returned ${rows} rows, expected ${expectedRows}` : null;
    } catch (error) {
      return String(error);
    }
  };
}

/** Shape of pipeline/reference/horizons-moon-check.json. `heldOut` is a 1-in-12 subset (one per 3 days) of the odd samples; `heldOutSummary` covers every odd sample inside the table. */
export interface HorizonsMoonCheck {
  retrievedAt: string;
  query: Record<string, string>;
  heldOutSummary: { sampleCount: number; maxDistanceErrorKm: number; maxAngularErrorArcsec: number };
  heldOut: Array<{ jdTdb: number; positionKm: Vec3 }>;
  referenceDates: Array<{ jdTdb: number; positionKm: Vec3 }>;
}

/** Takes a whole request as a file, so one request can hold thousands of dates. */
export const HORIZONS_FILE_API = 'https://ssd.jpl.nasa.gov/api/horizons_file.api';
/** Horizons answers about 215 dates a second, so this is a reply in about 15 seconds. */
export const HORIZONS_FILE_DATES = 3000;

/** The request file for states of `command` from the centre of body `centre`, ecliptic J2000, at the given dates (TDB). */
export function horizonsStateFile(command: number, centre: number, jdsTdb: readonly number[]): string {
  return [
    '!$$SOF', `COMMAND='${command}'`, "OBJ_DATA='NO'", "MAKE_EPHEM='YES'", "EPHEM_TYPE='VECTORS'", `CENTER='500@${centre}'`,
    "TLIST_TYPE='JD'", "TIME_TYPE='TDB'", "REF_PLANE='ECLIPTIC'", "REF_SYSTEM='ICRF'", "OUT_UNITS='KM-S'",
    "VEC_TABLE='2'", "VEC_LABELS='NO'", "CSV_FORMAT='YES'", 'TLIST=', ...jdsTdb.map(jd => `'${jd.toFixed(9)}'`), '!$$EOF', '',
  ].join('\n');
}

/** Checks a plain-text reply: every date answered, none missing. */
export function acceptHorizonsText(expectedRows: number): (text: string) => string | null {
  return text => {
    const error = horizonsError(text);
    if (error) return error;
    try {
      const rows = tableLines(text).length;
      return rows === expectedRows ? null : `Horizons returned ${rows} rows, expected ${expectedRows}`;
    } catch {
      return text.trim().slice(0, 300) || 'Missing Horizons result';
    }
  };
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The first or last date Horizons has, read from its reply to a date outside the range. */
export function parseHorizonsLimit(text: string): CalendarDate {
  const m = text.match(/No ephemeris for target "[^"]*" (?:prior to|after) A\.D\. (\d{4})-([A-Z]{3})-(\d{2}) (\d{2}):(\d{2}):([\d.]+) TDB/);
  if (!m) throw new Error(`Horizons gave no date limit: ${text.trim().slice(0, 200)}`);
  return { year: Number(m[1]), month: MONTHS.indexOf(m[2]!) + 1, day: Number(m[3]), hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6]) };
}
