import { readFileSync } from 'node:fs';
import { DWARF_SYSTEM_IDS } from '../../pipeline/build/dwarfOrbits';
import { buildDwarfBodies, type DwarfPages } from '../../pipeline/build/dwarfSpecs';
import { centreCheck } from '../../pipeline/build/buildSolarSystem';
import { parsePckAssignments } from '../../pipeline/sources/naifPck';
import quotes from '../../pipeline/reference/dwarf-facts.json' with { type: 'json' };
import type { EphemerisCheck } from '../../pipeline/lib/tableCheck';
import { parseGmKernel } from '../../pipeline/sources/naifGm';
import { createCatalog } from '../core/catalog/catalog';
import { EphemerisTableSchema } from '../core/catalog/schema';
import { makeCatalogFiles } from './fixtures';

export const gm = parseGmKernel(readFileSync('pipeline/fixtures/gm_de440.tpc', 'utf8'));
export const tables = new Map(DWARF_SYSTEM_IDS.map(id =>
  [id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/ephemeris/${id}.json`, 'utf8')))]));
export const checks = new Map(DWARF_SYSTEM_IDS.map(id =>
  [id, JSON.parse(readFileSync(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8')) as EphemerisCheck]));

const fixture = (name: string) => readFileSync('pipeline/fixtures/' + name, 'utf8');
const fetched = (text: string) => ({ text, retrievedAt: '2026-12-15', fromCache: true });
const descriptions = {} as DwarfPages['descriptions'];
for (const id of DWARF_SYSTEM_IDS) descriptions[id] = fetched(Object.values(quotes[id]).join(' '));

export const dwarfPages: DwarfPages = {
  pluto: fetched(fixture('plutofact.html')), asteroid: fetched(fixture('asteroidfact.html')),
  parameters: fetched(fixture('jpl-astro-par.html')), descriptions,
};

/** Exercises the catalogue builder with trimmed source fixtures and the committed ephemerides. */
export function makeDwarfCatalog() {
  const f = makeCatalogFiles();
  const { bodies, sources } = buildDwarfBodies({
    gm, tables, checks, pck: parsePckAssignments(fixture('pck00011.tpc')),
    pages: dwarfPages,
  });
  const pluto = bodies.find(b => b.id === 'pluto')!;
  if (pluto.orbit.type !== 'table') throw new Error('Expected Pluto table');
  const reference = JSON.parse(readFileSync('pipeline/reference/horizons-pluto-centre.json', 'utf8'));
  pluto.orbit.centreCheck = centreCheck(bodies, tables, reference, 'pluto', 'pluto-centre');
  f.bodies.bodies.push(...bodies);
  f.sources.sources.push(...sources);
  return createCatalog(f.regions, f.sources, [f.bodies], tables);
}
