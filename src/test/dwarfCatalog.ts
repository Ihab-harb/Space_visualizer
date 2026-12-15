import { readFileSync } from 'node:fs';
import { dwarfOrbit, dwarfSolutionSources, DWARF_SYSTEM_IDS, type DwarfSystemId } from '../../pipeline/build/dwarfOrbits';
import type { EphemerisCheck } from '../../pipeline/lib/tableCheck';
import { parseGmKernel } from '../../pipeline/sources/naifGm';
import { createCatalog } from '../core/catalog/catalog';
import { EphemerisTableSchema, type Body } from '../core/catalog/schema';
import { makeCatalogFiles, makeMoon } from './fixtures';

export const gm = parseGmKernel(readFileSync('pipeline/fixtures/gm_de440.tpc', 'utf8'));
export const tables = new Map(DWARF_SYSTEM_IDS.map(id =>
  [id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/ephemeris/${id}.json`, 'utf8')))]));
export const checks = new Map(DWARF_SYSTEM_IDS.map(id =>
  [id, JSON.parse(readFileSync(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8')) as EphemerisCheck]));

// Use real positions and masses even before the physical and descriptive catalogue is published.
export function makeDwarfCatalog() {
  const f = makeCatalogFiles();
  const bodies = DWARF_SYSTEM_IDS.map((id: DwarfSystemId): Body => ({
    ...makeMoon(), facts: {}, parentId: id === 'charon' ? 'pluto' : 'sun',
    id, name: id[0]!.toUpperCase() + id.slice(1),
    category: id === 'charon' ? 'moon' : id === 'vesta' ? 'asteroid' : 'dwarf-planet',
    orbit: dwarfOrbit(id, tables.get(id)!, checks.get(id)!, gm),
  }));
  f.bodies.bodies.push(...bodies);
  f.sources.sources.push(...dwarfSolutionSources(checks));
  return createCatalog(f.regions, f.sources, [f.bodies], tables);
}
