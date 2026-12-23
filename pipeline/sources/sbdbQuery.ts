import { z } from 'zod';
import type { PopulationId } from '../../src/core/populations/schema';
import { SOURCE_SPECS } from './registry';

/**
 * JPL's orbit classes (https://ssd-api.jpl.nasa.gov/doc/sbdb_filter.html) behind each group, and the belt's brightness limit.
 * The comets are chosen by kind, since several classes also hold asteroids with comet-like orbits.
 */
export const POPULATION_QUERIES: Record<PopulationId, { classes: readonly string[]; kind?: 'c'; magnitudeLimit: number | null }> = {
  'near-earth': { classes: ['IEO', 'ATE', 'APO', 'AMO'], magnitudeLimit: null },
  belt: { classes: ['IMB', 'MBA', 'OMB', 'MCA'], magnitudeLimit: 15 },
  trojans: { classes: ['TJN'], magnitudeLimit: null },
  centaurs: { classes: ['CEN'], magnitudeLimit: null },
  kuiper: { classes: ['TNO'], magnitudeLimit: null },
  comets: { classes: ['ETc', 'JFc', 'JFC', 'CTc', 'HTC', 'COM', 'PAR', 'HYP'], kind: 'c', magnitudeLimit: null },
};

const FIELDS = [
  'spkid', 'epoch', 'e', 'a', 'i', 'om', 'w', 'ma', 'condition_code', 'class',
  'full_name', 'H', 'diameter', 'data_arc', 'pha', 'pdes', 'prefix', 'two_body',
] as const;

function selection(id: PopulationId): Record<string, string> {
  const { classes, kind } = POPULATION_QUERIES[id];
  return kind ? { 'sb-kind': kind } : { 'sb-class': classes.join(',') };
}

export function populationUrl(id: PopulationId): string {
  const { magnitudeLimit } = POPULATION_QUERIES[id];
  const p = new URLSearchParams({ fields: FIELDS.join(','), ...selection(id), 'full-prec': '1' });
  if (magnitudeLimit !== null) p.set('sb-cdata', JSON.stringify({ AND: [`H|LE|${magnitudeLimit}`] }));
  return `${SOURCE_SPECS.sbdbQuery.url}?${p}`;
}

/** One row is enough: the answer carries the total. */
export function listedUrl(id: PopulationId): string {
  return `${SOURCE_SPECS.sbdbQuery.url}?${new URLSearchParams({ fields: 'spkid', ...selection(id), limit: '1' })}`;
}

const signature = z.object({ source: z.literal('NASA/JPL SBDB (Small-Body DataBase) Query API'), version: z.literal('1.0') });
const numericText = z.string().regex(/^-?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?$/i);
const numeric = numericText.transform(Number).nullable();
const whole = z.union([z.int().nonnegative(), z.string().regex(/^\d+$/).transform(Number)]);
const row = z.tuple([
  whole,
  numeric, numeric, numeric, numeric, numeric, numeric, numeric,
  z.string().regex(/^\d$/).transform(Number).nullable(),
  z.string(),
  z.string().transform(s => s.trim()).pipe(z.string().min(1).regex(/^[^\t\r\n]+$/)),
  numericText.nullable(), numericText.nullable(), whole.nullable(), z.enum(['Y', 'N']).nullable(),
  z.string().min(1), z.string().nullable(), z.enum(['T', 'F']).nullable(),
]);

/** What JPL lists about one object. Numbers shown to the reader keep JPL's own digits. */
export interface ListedObject {
  spkid: number;
  fullName: string;
  /** Primary designation: "433", "2016 B1", "1P". */
  designation: string;
  orbitClass: string;
  absoluteMagnitude: string | null;
  diameterKm: string | null;
  /** JPL's orbit uncertainty, 0 (best) to 9; null when JPL gives none. */
  conditionCode: number | null;
  arcDays: number | null;
  hazardous: boolean;
}

export interface PopulationRow extends ListedObject {
  epochJdTdb: number;
  e: number;
  aAu: number;
  iDeg: number;
  nodeDeg: number;
  periDeg: number;
  meanAnomalyDeg: number;
}

export interface CometRow extends ListedObject {
  /** JPL's comet prefix: P periodic, C not periodic, D disappeared. */
  prefix: string | null;
  /** JPL fitted the orbit with a low-precision model that ignores the planets. */
  twoBody: boolean;
}

function rows(text: string, id: PopulationId) {
  const answer = z.object({
    signature, fields: z.array(z.string()), count: z.union([z.int(), z.string().transform(Number)]), data: z.array(z.unknown()),
  }).parse(JSON.parse(text));
  if (answer.fields.join() !== FIELDS.join()) throw new Error(`SBDB query ${id}: unexpected fields ${answer.fields.join()}`);
  if (answer.data.length !== answer.count) throw new Error(`SBDB query ${id}: ${answer.data.length} rows of ${answer.count}`);
  const classes = new Set(POPULATION_QUERIES[id].classes);
  const seen = new Set<number>();
  return answer.data.map((raw, n) => {
    const parsed = row.safeParse(raw);
    if (!parsed.success) throw new Error(`SBDB query ${id}: row ${n} ${JSON.stringify(raw)} is not an orbit record`);
    const [spkid, epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg, conditionCode, orbitClass,
      fullName, absoluteMagnitude, diameterKm, arcDays, pha, designation, prefix, twoBody] = parsed.data;
    if (!classes.has(orbitClass)) throw new Error(`SBDB query ${id}: ${spkid} has class ${orbitClass}`);
    if (seen.has(spkid)) throw new Error(`SBDB query ${id}: ${spkid} appears twice`);
    seen.add(spkid);
    const listed: ListedObject = { spkid, fullName, designation, orbitClass, absoluteMagnitude, diameterKm, conditionCode, arcDays, hazardous: pha === 'Y' };
    return { listed, elements: { epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg }, prefix, twoBody: twoBody === 'T' };
  });
}

export function parsePopulation(text: string, id: Exclude<PopulationId, 'comets'>): PopulationRow[] {
  return rows(text, id).flatMap(({ listed, elements: { epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg } }) => {
    // JPL leaves elements out for a few barely observed objects. They have no orbit to draw.
    if (epochJdTdb === null || e === null || aAu === null || iDeg === null || nodeDeg === null || periDeg === null || meanAnomalyDeg === null) return [];
    if (!(e >= 0 && e < 1 && aAu > 0)) throw new Error(`SBDB query ${id}: ${listed.spkid} is not a bound orbit`);
    return [{ ...listed, epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg }];
  });
}

/** The comets without their elements: each record has its own epoch, so the orbits come from Horizons instead. */
export const parseComets = (text: string): CometRow[] =>
  rows(text, 'comets').map(({ listed, prefix, twoBody }) => ({ ...listed, prefix, twoBody }));

export function parseListed(text: string): number {
  return z.object({ signature, count: z.union([z.int(), z.string().regex(/^\d+$/).transform(Number)]) }).parse(JSON.parse(text)).count;
}
