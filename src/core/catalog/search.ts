import { z } from 'zod';
import type { BodyDetails } from '../details/schema';
import { foldText } from '../details/featureId';
import { BODY_CATEGORIES, type Body } from './schema';

export const SearchIndexSchema = z.object({
  bodies: z.array(z.object({ id: z.string(), name: z.string(), designation: z.string().optional(), discoveryYear: z.number().int().optional(), category: z.enum(BODY_CATEGORIES), parentId: z.string().nullable() })),
  places: z.array(z.object({ id: z.string(), name: z.string(), bodyId: z.string() })),
});
export type SearchIndex = z.infer<typeof SearchIndexSchema>;

export function buildSearchIndex(bodies: readonly Body[], details: readonly BodyDetails[]): SearchIndex {
  const years = new Map(details.flatMap(({ bodyId, discovery }) =>
    discovery?.kind === 'discovered' ? [[bodyId, Number(discovery.date.slice(0, 4))] as const] : []));
  return {
    bodies: bodies.map(({ id, name, category, parentId, orbit }) => ({
      id, name, category, parentId,
      ...(years.has(id) ? { discoveryYear: years.get(id) } : {}),
      ...(orbit.type === 'table' && orbit.smallBody ? { designation: orbit.smallBody.fullName } : {}),
    })),
    places: details.flatMap(({ bodyId, landmarks }) => landmarks.map(({ id, name }) => ({ id, name, bodyId }))),
  };
}

const groups = { star: 'Sun', planet: 'Planets', 'dwarf-planet': 'Dwarf planets', moon: 'Moons', asteroid: 'Asteroids', comet: 'Comets', spacecraft: 'Spacecraft' };
export interface SearchResult { name: string; bodyId: string; featureId?: string; group: string }

export function searchCatalog(index: SearchIndex, query: string): SearchResult[] {
  const folded = foldText(query);
  const matches = (name: string) => foldText(name).includes(folded);
  // A numbered designation such as 2 (Pallas) outranks substrings in longer numbers.
  const exact = new Set(index.bodies.filter(b => b.designation && foldText(b.designation.split(/[ /]/)[0]!) === folded).map(b => b.id));
  const bodies = index.bodies.filter(b => matches(b.name) || (b.designation && matches(b.designation))).map(b => ({ name: b.name, bodyId: b.id, group: groups[b.category] }));
  const places = index.places.filter(p => matches(p.name)).map(p => ({ name: p.name, bodyId: p.bodyId, featureId: p.id, group: 'Places' }));
  const results = [...bodies, ...places];
  const rank = (name: string) => foldText(name) === folded ? 0 : foldText(name).startsWith(folded) ? 1 : 2;
  const byDesignation = (a: SearchResult, b: SearchResult) => Number(exact.has(b.bodyId)) - Number(exact.has(a.bodyId));
  results.sort((a, b) => byDesignation(a, b) || rank(a.name) - rank(b.name));
  const order = [...Object.values(groups), 'Places'];
  return results.slice(0, 20).sort((a, b) => byDesignation(a, b) || order.indexOf(a.group) - order.indexOf(b.group));
}
