import { z } from 'zod';
import type { PopulationId } from '../../src/core/populations/schema';
import { SOURCE_SPECS } from './registry';

/** JPL's orbit classes (https://ssd-api.jpl.nasa.gov/doc/sbdb_filter.html) behind each group, and the belt's brightness limit. */
export const POPULATION_QUERIES: Record<PopulationId, { classes: readonly string[]; magnitudeLimit: number | null }> = {
  'near-earth': { classes: ['IEO', 'ATE', 'APO', 'AMO'], magnitudeLimit: null },
  belt: { classes: ['IMB', 'MBA', 'OMB', 'MCA'], magnitudeLimit: 15 },
  trojans: { classes: ['TJN'], magnitudeLimit: null },
  centaurs: { classes: ['CEN'], magnitudeLimit: null },
  kuiper: { classes: ['TNO'], magnitudeLimit: null },
};

const FIELDS = ['spkid', 'epoch', 'e', 'a', 'i', 'om', 'w', 'ma', 'condition_code', 'class'] as const;

export function populationUrl(id: PopulationId): string {
  const { classes, magnitudeLimit } = POPULATION_QUERIES[id];
  const p = new URLSearchParams({ fields: FIELDS.join(','), 'sb-class': classes.join(','), 'full-prec': '1' });
  if (magnitudeLimit !== null) p.set('sb-cdata', JSON.stringify({ AND: [`H|LE|${magnitudeLimit}`] }));
  return `${SOURCE_SPECS.sbdbQuery.url}?${p}`;
}

/** One row is enough: the answer carries the total. */
export function listedUrl(id: PopulationId): string {
  return `${SOURCE_SPECS.sbdbQuery.url}?${new URLSearchParams({ fields: 'spkid', 'sb-class': POPULATION_QUERIES[id].classes.join(','), limit: '1' })}`;
}

const signature = z.object({ source: z.literal('NASA/JPL SBDB (Small-Body DataBase) Query API'), version: z.literal('1.0') });
const numeric = z.string().regex(/^-?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?$/i).transform(Number).nullable();
const row = z.tuple([
  z.union([z.int(), z.string().regex(/^\d+$/).transform(Number)]),
  numeric, numeric, numeric, numeric, numeric, numeric, numeric,
  z.string().regex(/^\d$/).transform(Number).nullable(),
  z.string(),
]);

export interface PopulationRow {
  spkid: number;
  epochJdTdb: number;
  e: number;
  aAu: number;
  iDeg: number;
  nodeDeg: number;
  periDeg: number;
  meanAnomalyDeg: number;
  /** JPL's orbit uncertainty, 0 (best) to 9; null when JPL gives none. */
  conditionCode: number | null;
}

export function parsePopulation(text: string, id: PopulationId): PopulationRow[] {
  const answer = z.object({
    signature, fields: z.array(z.string()), count: z.union([z.int(), z.string().transform(Number)]), data: z.array(z.unknown()),
  }).parse(JSON.parse(text));
  if (answer.fields.join() !== FIELDS.join()) throw new Error(`SBDB query ${id}: unexpected fields ${answer.fields.join()}`);
  if (answer.data.length !== answer.count) throw new Error(`SBDB query ${id}: ${answer.data.length} rows of ${answer.count}`);
  const classes = new Set(POPULATION_QUERIES[id].classes);
  const seen = new Set<number>();
  return answer.data.flatMap((raw, n) => {
    const parsed = row.safeParse(raw);
    if (!parsed.success) throw new Error(`SBDB query ${id}: row ${n} ${JSON.stringify(raw)} is not an orbit record`);
    const [spkid, epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg, conditionCode, orbitClass] = parsed.data;
    if (!classes.has(orbitClass)) throw new Error(`SBDB query ${id}: ${spkid} has class ${orbitClass}`);
    if (seen.has(spkid)) throw new Error(`SBDB query ${id}: ${spkid} appears twice`);
    seen.add(spkid);
    // JPL leaves elements out for a few barely observed objects. They have no orbit to draw.
    if (epochJdTdb === null || e === null || aAu === null || iDeg === null || nodeDeg === null || periDeg === null || meanAnomalyDeg === null) return [];
    if (!(e >= 0 && e < 1 && aAu > 0)) throw new Error(`SBDB query ${id}: ${spkid} is not a bound orbit`);
    return [{ spkid, epochJdTdb, e, aAu, iDeg, nodeDeg, periDeg, meanAnomalyDeg, conditionCode }];
  });
}

export function parseListed(text: string): number {
  return z.object({ signature, count: z.union([z.int(), z.string().regex(/^\d+$/).transform(Number)]) }).parse(JSON.parse(text)).count;
}
