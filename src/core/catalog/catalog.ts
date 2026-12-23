import { buildSearchIndex, type SearchIndex } from './search';
import type { BodiesFile, Body, EphemerisTable, Region, RegionsFile, Source, SourcesFile } from './schema';

export interface Catalog {
  search: SearchIndex;
  regions: readonly Region[];
  sources: ReadonlyMap<string, Source>;
  bodies: readonly Body[];
  bodyById: ReadonlyMap<string, Body>;
  /** Parent- or Sun-centred ephemeris tables keyed by the owning body's id. */
  ephemerisTables: ReadonlyMap<string, EphemerisTable>;
}

export function createCatalog(
  regions: RegionsFile,
  sources: SourcesFile,
  bodiesFiles: readonly BodiesFile[],
  tables: ReadonlyMap<string, EphemerisTable> = new Map(),
  search?: SearchIndex,
): Catalog {
  const bodies = bodiesFiles.flatMap((file) => file.bodies);
  const bodyById = new Map<string, Body>();
  for (const body of bodies) {
    if (bodyById.has(body.id)) throw new Error(`Duplicate body id "${body.id}" in catalogue`);
    bodyById.set(body.id, body);
  }
  return {
    search: search ?? buildSearchIndex(bodies, []),
    regions: regions.regions,
    sources: new Map(sources.sources.map((s) => [s.id, s])),
    bodies,
    bodyById,
    ephemerisTables: tables,
  };
}

/** The same catalogue with one body replaced, for a spacecraft whose path has arrived. */
export function withBody(catalog: Catalog, body: Body): Catalog {
  return { ...catalog, bodies: catalog.bodies.map(b => (b.id === body.id ? body : b)), bodyById: new Map(catalog.bodyById).set(body.id, body) };
}

export function getBody(catalog: Catalog, id: string): Body {
  const body = catalog.bodyById.get(id);
  if (!body) throw new Error(`Unknown body "${id}"`);
  return body;
}
