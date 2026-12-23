import { z } from 'zod';
import { systemState } from '../ephemeris/system';
import { NO_MODEL } from '../ephemeris/types';
import { length } from '../math/vec3';
import { AU_KM } from '../units';
import type { Catalog } from './catalog';
import { BODY_CATEGORIES } from './schema';
import { filterSmallBodies, matchesSmallFilter, subsetCatalog, type SmallFilter } from './smallBodyFilter';

export const ranges = ['radius', 'distance', 'period', 'year'] as const;
const keys = [...ranges, 'parent'] as const;
const bounds = (number: z.ZodNumber) => z.object({ min: number.optional(), max: number.optional() })
  .refine(({ min, max }) => min !== undefined || max !== undefined)
  .refine(({ min, max }) => min === undefined || max === undefined || min <= max);
const positive = bounds(z.number().nonnegative());
export const filtersSchema = z.strictObject({
  categories: z.array(z.enum(BODY_CATEGORIES)).optional(),
  parent: z.string().regex(/^[a-z0-9-]+$/).optional(),
  radius: positive.optional(), distance: positive.optional(), period: positive.optional(),
  year: bounds(z.number().int().min(0).max(9999)).optional(),
  unknown: z.array(z.enum(keys)).optional(),
});
export type BodyFilters = z.infer<typeof filtersSchema>;

export function filterCatalog(catalog: Catalog, filters: BodyFilters, group: SmallFilter, jd: number): Catalog {
  if (!Object.keys(filters).length) return filterSmallBodies(catalog, group);
  // A hidden parent or moon still contributes to the physical position.
  const states = filters.distance && systemState(catalog.bodies, catalog.ephemerisTables, jd);
  const years = filters.year && new Map(catalog.search.bodies.map(b => [b.id, b.discoveryYear]));
  const include = (key: typeof keys[number]) => filters.unknown?.includes(key) ?? false;
  function within(key: typeof ranges[number], value: unknown) {
    const range = filters[key];
    if (!range) return true;
    if (typeof value !== 'number' || !Number.isFinite(value)) return include(key);
    return (range.min === undefined || value >= range.min) && (range.max === undefined || value <= range.max);
  }
  return subsetCatalog(catalog, catalog.bodies.filter(b => {
    // The filters are about natural bodies. The Spacecraft switches decide what flies among them.
    if (b.category === 'spacecraft') return true;
    if (!matchesSmallFilter(b, group) || (filters.categories && !filters.categories.includes(b.category))) return false;
    if (filters.parent && (b.parentId === null ? !include('parent') : b.parentId !== filters.parent)) return false;
    const state = states?.get(b.id);
    return within('radius', b.shape.equatorialRadiusKm) && within('period', b.facts.orbitalPeriodDays?.value)
      && within('year', years?.get(b.id))
      && within('distance', state && state.tableId !== NO_MODEL ? length(state.positionKm) / AU_KM : undefined);
  }));
}

/** Each URL field is independent. A malformed range cannot discard other valid constraints. */
export function parseFilters(p: URLSearchParams): BodyFilters {
  const result: BodyFilters = {};
  const cats = p.get('cat');
  if (cats === 'none') result.categories = [];
  else if (cats) {
    const selected = BODY_CATEGORIES.filter(c => cats.split(',').includes(c));
    if (selected.length) result.categories = selected;
  }
  const parent = filtersSchema.shape.parent.safeParse(p.get('parent'));
  if (parent.success && parent.data) result.parent = parent.data;
  for (const key of ranges) {
    const parts = p.get(key)?.split(',');
    if (!parts || parts.length !== 2) continue;
    const [min, max] = parts.map(s => !s ? undefined : /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN);
    const range = filtersSchema.shape[key].safeParse({ min, max });
    if (range.success && range.data) result[key] = range.data;
  }
  const unknown = keys.filter(key => result[key] && p.get('unknown')?.split(',').includes(key));
  if (unknown.length) result.unknown = unknown;
  return result;
}

export function writeFilters(p: URLSearchParams, filters: BodyFilters): void {
  for (const key of [...keys, 'cat', 'unknown']) p.delete(key);
  if (filters.categories) p.set('cat', filters.categories.join(',') || 'none');
  if (filters.parent) p.set('parent', filters.parent);
  for (const key of ranges) {
    const range = filters[key];
    if (range) p.set(key, [range.min, range.max].join(','));
  }
  if (filters.unknown?.length) p.set('unknown', filters.unknown.join(','));
}
