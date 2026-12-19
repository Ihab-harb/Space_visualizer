import { z } from 'zod';

/** The groups of real small bodies drawn as dots, in file order. */
export const POPULATIONS = {
  'near-earth': { name: 'Near-Earth asteroids', color: '#ff8f6b' },
  belt: { name: 'Main asteroid belt', color: '#d8bf94' },
  trojans: { name: 'Jupiter trojans', color: '#7ddc9f' },
  centaurs: { name: 'Centaurs', color: '#d7a2ff' },
  kuiper: { name: 'Kuiper belt and beyond', color: '#82b8ff' },
} as const;
export type PopulationId = keyof typeof POPULATIONS;
export const populationIds = Object.keys(POPULATIONS) as PopulationId[];

const sourceId = z.string().min(1);

const PopulationGroupSchema = z.strictObject({
  id: z.enum(populationIds as [PopulationId, ...PopulationId[]]),
  first: z.int().nonnegative(),
  count: z.int().positive(),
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
  schemaVersion: z.literal(1),
  sourceId,
  checkSourceId: sourceId,
  retrievedAt: z.iso.date(),
  epochJdTdb: z.number(),
  fromJdTdb: z.number(),
  toJdTdb: z.number(),
  maxConditionCode: z.int().min(0).max(9),
  file: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  count: z.int().positive(),
  groups: z.array(PopulationGroupSchema).min(1),
}).superRefine((index, ctx) => {
  let next = 0;
  for (const [i, group] of index.groups.entries()) {
    if (group.first !== next) ctx.addIssue({ code: 'custom', path: ['groups', i, 'first'], message: `expected ${next}` });
    if (index.groups.findIndex(g => g.id === group.id) !== i) ctx.addIssue({ code: 'custom', path: ['groups', i, 'id'], message: 'duplicate group' });
    next += group.count;
  }
  if (next !== index.count) ctx.addIssue({ code: 'custom', path: ['count'], message: `groups hold ${next}` });
  if (!(index.fromJdTdb < index.epochJdTdb && index.epochJdTdb < index.toJdTdb)) {
    ctx.addIssue({ code: 'custom', path: ['epochJdTdb'], message: 'must lie inside the shown dates' });
  }
});
export type PopulationIndex = z.infer<typeof PopulationIndexSchema>;
export type PopulationGroup = PopulationIndex['groups'][number];
