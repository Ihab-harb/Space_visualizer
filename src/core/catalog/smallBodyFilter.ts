import type { Catalog } from './catalog';
import type { Body } from './schema';

export const SMALL_FILTERS = {
  all: 'All small bodies',
  'near-earth': 'Near-Earth asteroids',
  'main-belt': 'Main-belt asteroids',
  comet: 'Comets',
  none: 'Hide small bodies',
} as const;
export type SmallFilter = keyof typeof SMALL_FILTERS;

export function parseSmallFilter(value: string | null): SmallFilter {
  return value && Object.hasOwn(SMALL_FILTERS, value) ? value as SmallFilter : 'all';
}

export function matchesSmallFilter(body: Body, filter: SmallFilter) {
  if (filter === 'all' || (body.category !== 'asteroid' && body.category !== 'comet')) return true;
  if (filter === 'none') return false;
  if (body.category === 'comet') return filter === 'comet';
  // Vesta predates the curated catalogue and retains its original M3 orbit table.
  if (body.id === 'vesta') return filter === 'main-belt';
  return body.orbit.type === 'table' && body.orbit.smallBody?.group === filter;
}

/** Keep the loaded tables and sources. Scene, Fit and search consume the same visible set. */
export function filterSmallBodies(catalog: Catalog, filter: SmallFilter): Catalog {
  if (filter === 'all') return catalog;
  return subsetCatalog(catalog, catalog.bodies.filter(body => matchesSmallFilter(body, filter)));
}

export function subsetCatalog(catalog: Catalog, bodies: readonly Body[]): Catalog {
  if (bodies.length === catalog.bodies.length) return catalog;
  const bodyById = new Map(bodies.map(body => [body.id, body]));
  return {
    ...catalog, bodies, bodyById,
    search: {
      bodies: catalog.search.bodies.filter(body => bodyById.has(body.id)),
      places: catalog.search.places.filter(place => bodyById.has(place.bodyId)),
    },
  };
}
