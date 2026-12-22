import { buildSearchIndex, SearchIndexSchema } from '../core/catalog/search';
import type { z } from 'zod';
import { createCatalog, type Catalog } from '../core/catalog/catalog';
import { findUnresolvedSources, formatIssues } from '../core/catalog/references';
import { BodiesFileSchema, EphemerisTableSchema, RegionsFileSchema, SourcesFileSchema, SpacecraftFileSchema,
  type BodiesFile, type Body, type EphemerisTable, type SatelliteOrbit, type SpacecraftFile, type TableOrbit } from '../core/catalog/schema';
import { tableRange, tableReferenceError } from '../core/ephemeris/tables';

function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown, label: string): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(`Invalid ${label}:\n${formatIssues(label, result.error).slice(0, 10).join('\n')}`);
  return result.data;
}

export const SPACECRAFT_INDEX = 'solar-system/spacecraft/index.json';

export async function loadCatalog(baseUrl: string, fetchImpl: typeof fetch = fetch): Promise<Catalog> {
  const getJson = async (file: string): Promise<unknown> => {
    const res = await fetchImpl(`${baseUrl}data/${file}`);
    if (!res.ok) throw new Error(`Could not load data/${file} (HTTP ${res.status}).`);
    return res.json();
  };
  const loadTable = async (body: Body, orbit: SatelliteOrbit | TableOrbit): Promise<EphemerisTable> => {
    const { file, validFromJdTdb: from, validToJdTdb: to } = orbit.table;
    const label = `data/${file}`;
    const fail = (why: string): never => {
      throw new Error(`Could not load ${label} (${why}).`);
    };
    let raw: unknown;
    try {
      raw = await getJson(file);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // Already names the file when it is an HTTP error; otherwise name it here.
      if (message.includes(label)) throw e;
      return fail(message);
    }
    const parsed = EphemerisTableSchema.safeParse(raw);
    if (!parsed.success) {
      return fail(`invalid: ${formatIssues(file, parsed.error).slice(0, 3).join('; ')}`);
    }
    const table = parsed.data;
    const why = tableReferenceError(body, orbit, table);
    if (why) fail(why);
    const range = tableRange(table);
    if (range.fromJdTdb > from || range.toJdTdb < to) {
      fail(`range ${range.fromJdTdb} to ${range.toJdTdb} does not cover ${from} to ${to}`);
    }
    return table;
  };
  // Seven spacecraft are an extra. Without their file the solar system still opens, and their switches say so.
  const spacecraft = getJson(SPACECRAFT_INDEX).then((raw): SpacecraftFile | null => parseOrThrow(SpacecraftFileSchema, raw, SPACECRAFT_INDEX))
    .catch(error => { console.warn(String(error)); return null; });
  const regions = parseOrThrow(RegionsFileSchema, await getJson('regions.json'), 'regions.json');
  const sources = parseOrThrow(SourcesFileSchema, await getJson('sources.json'), 'sources.json');
  const bodiesFiles: BodiesFile[] = [];
  for (const region of regions.regions) {
    bodiesFiles.push(parseOrThrow(BodiesFileSchema, await getJson(region.dataManifest), region.dataManifest));
  }
  const craft = await spacecraft;
  if (craft) {
    const have = new Set(sources.sources.map(s => s.id));
    sources.sources.push(...craft.sources.filter(s => !have.has(s.id)));
    bodiesFiles[0]!.bodies.push(...craft.bodies);
  }
  const known = new Set(sources.sources.map((s) => s.id));
  const unresolved = bodiesFiles.flatMap((file) => findUnresolvedSources(file, known));
  if (unresolved.length > 0) throw new Error(`Data references unknown sources:\n${unresolved.join('\n')}`);
  const pending: Promise<readonly [string, EphemerisTable]>[] = [];
  for (const { bodies } of bodiesFiles) {
    for (const body of bodies) {
      const orbit = body.orbit;
      if (orbit.type === 'satellite' || orbit.type === 'table') {
        pending.push(loadTable(body, orbit).then(table => [body.id, table] as const));
      }
    }
  }
  const searchFile = 'solar-system/search.json';
  const [tables, search] = await Promise.all([
    Promise.all(pending), getJson(searchFile).then(raw => parseOrThrow(SearchIndexSchema, raw, searchFile)),
  ]);
  if (craft) search.bodies.push(...buildSearchIndex(craft.bodies, []).bodies);
  return createCatalog(regions, sources, bodiesFiles, new Map(tables), search);
}
