import { z } from 'zod';

/** The groups of real small bodies drawn as dots, in file order. */
export const POPULATIONS = {
  'near-earth': { name: 'Near-Earth asteroids', color: '#ff8f6b' },
  belt: { name: 'Main asteroid belt', color: '#d8bf94' },
  trojans: { name: 'Jupiter trojans', color: '#7ddc9f' },
  centaurs: { name: 'Centaurs', color: '#d7a2ff' },
  kuiper: { name: 'Kuiper belt and beyond', color: '#82b8ff' },
  comets: { name: 'Comets', color: '#5fe6ea' },
} as const;
export type PopulationId = keyof typeof POPULATIONS;
export const populationIds = Object.keys(POPULATIONS) as PopulationId[];

const sourceId = z.string().min(1);
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

const PopulationGroupSchema = z.strictObject({
  id: z.enum(populationIds as [PopulationId, ...PopulationId[]]),
  first: z.int().nonnegative(),
  count: z.int().positive(),
  /**
   * Comets only: the dates of their ellipses. Jupiter bends comet orbits too much for one ellipse, so the file holds the whole
   * group once for each of these dates, in order, from record `first`. The other groups have one ellipse, at the shared epoch.
   */
  epochsJdTdb: z.array(z.number()).min(2).optional(),
  /** Every object JPL lists in the same orbit classes, before the rules below. */
  listed: z.int().positive(),
  /** Only objects of this absolute magnitude or brighter (a smaller number), or null for all. */
  magnitudeLimit: z.number().nullable(),
  check: z.strictObject({
    objects: z.int().positive(),
    /** On the worst sampled date, 90% of the sample is within this angle, as seen from the Sun. */
    p90AngleDeg: z.number().nonnegative(),
    maxAngleDeg: z.number().nonnegative(),
  }),
});

export const PopulationIndexSchema = z.strictObject({
  schemaVersion: z.literal(2),
  sourceId,
  checkSourceId: sourceId,
  retrievedAt: z.iso.date(),
  epochJdTdb: z.number(),
  fromJdTdb: z.number(),
  toJdTdb: z.number(),
  maxConditionCode: z.int().min(0).max(9),
  file: z.string().min(1),
  sha256,
  /** One line per object, in the order of the objects (format: details.ts). Loaded only when a name is needed. */
  names: z.strictObject({ file: z.string().min(1), sha256 }),
  count: z.int().positive(),
  groups: z.array(PopulationGroupSchema).min(1),
}).superRefine((index, ctx) => {
  let next = 0;
  for (const [i, group] of index.groups.entries()) {
    if (group.first !== next) ctx.addIssue({ code: 'custom', path: ['groups', i, 'first'], message: `expected ${next}` });
    if (index.groups.findIndex(g => g.id === group.id) !== i) ctx.addIssue({ code: 'custom', path: ['groups', i, 'id'], message: 'duplicate group' });
    next += group.count;
    // Records after a group with several ellipses would no longer match the object numbers.
    if (group.epochsJdTdb && i !== index.groups.length - 1) ctx.addIssue({ code: 'custom', path: ['groups', i, 'epochsJdTdb'], message: 'only the last group may have several ellipses' });
    if (group.epochsJdTdb?.some((jd, k, all) => k > 0 && jd <= all[k - 1]!)) ctx.addIssue({ code: 'custom', path: ['groups', i, 'epochsJdTdb'], message: 'must increase' });
  }
  if (next !== index.count) ctx.addIssue({ code: 'custom', path: ['count'], message: `groups hold ${next}` });
  if (!(index.fromJdTdb < index.epochJdTdb && index.epochJdTdb < index.toJdTdb)) {
    ctx.addIssue({ code: 'custom', path: ['epochJdTdb'], message: 'must lie inside the shown dates' });
  }
});
export type PopulationIndex = z.infer<typeof PopulationIndexSchema>;
export type PopulationGroup = PopulationIndex['groups'][number];

/** Ellipses in the orbit file: one per object, or one per date for the comets. */
export const recordCount = (index: PopulationIndex) =>
  index.groups.reduce((sum, g) => sum + g.count * (g.epochsJdTdb?.length ?? 1), 0);

/** The records that hold a group at a date, and the epoch they describe: the nearest one. */
export function groupAt(index: PopulationIndex, group: PopulationGroup, jdTdb: number): { first: number; epochJdTdb: number } {
  const epochs = group.epochsJdTdb;
  if (!epochs) return { first: group.first, epochJdTdb: index.epochJdTdb };
  let k = 0;
  while (k + 1 < epochs.length && Math.abs(epochs[k + 1]! - jdTdb) < Math.abs(epochs[k]! - jdTdb)) k++;
  return { first: group.first + k * group.count, epochJdTdb: epochs[k]! };
}

export const groupOf = (index: PopulationIndex, object: number): PopulationGroup =>
  index.groups.find(g => object >= g.first && object < g.first + g.count)!;

/** The ellipse of one object at a date. */
export function recordAt(index: PopulationIndex, object: number, jdTdb: number): { record: number; days: number } {
  const group = groupOf(index, object);
  const { first, epochJdTdb } = groupAt(index, group, jdTdb);
  return { record: first + object - group.first, days: jdTdb - epochJdTdb };
}
