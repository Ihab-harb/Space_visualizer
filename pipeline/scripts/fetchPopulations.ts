import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { BodiesFileSchema } from '../../src/core/catalog/schema';
import { scale } from '../../src/core/math/vec3';
import { decodeOrbits } from '../../src/core/populations/orbit';
import { populationIds, PopulationIndexSchema, type PopulationGroup, type PopulationId, type PopulationIndex } from '../../src/core/populations/schema';
import { AU_KM } from '../../src/core/units';
import {
  CHECK_YEARS, DAYS_PER_YEAR, drawnSpkIds, encodeOrbits, MAX_CONDITION_CODE, measureGroup, sampleIndices, selectRows,
  sha256, sharedEpoch, SHOWN_YEARS, type PopulationSample,
} from '../build/populations';
import { fetchCached, type FetchOptions } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import { acceptHorizons, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsListUrl, parseHorizonsVectorTable } from '../sources/horizons';
import { SOURCE_SPECS } from '../sources/registry';
import { listedUrl, parseListed, parsePopulation, POPULATION_QUERIES, populationUrl, type PopulationRow } from '../sources/sbdbQuery';

const args = process.argv.slice(2);
if (args.some(a => a !== '--offline')) throw new Error('Usage: npm run populations -- [--offline]');
const offline = args.includes('--offline');
const options: FetchOptions = {
  offline, rawDir: path.resolve('pipeline/raw'), log: message => console.warn(message), timeoutMs: 180_000,
  retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
};
const DATA = 'public/data/';
const DIR = 'solar-system/populations';
const CHECK_FILE = 'pipeline/reference/populations-check.json';

const usable = (parse: (text: string) => unknown) => (text: string) => {
  try { parse(text); return null; } catch (error) { return String(error); }
};

await withOutputLock(DATA + DIR, 'populations', async () => {
  const { bodies } = BodiesFileSchema.parse(JSON.parse(await readFile(DATA + 'solar-system/bodies.json', 'utf8')));
  const drawn = drawnSpkIds(bodies);

  const fetched = new Map<PopulationId, { rows: PopulationRow[]; listed: number }>();
  let retrievedAt = '';
  for (const id of populationIds) {
    const all = await fetchCached(populationUrl(id), `sbdb-population-${id}.json`, { ...options, accept: usable(t => parsePopulation(t, id)) });
    const total = await fetchCached(listedUrl(id), `sbdb-population-${id}-listed.json`, { ...options, accept: usable(parseListed) });
    fetched.set(id, { rows: parsePopulation(all.text, id), listed: parseListed(total.text) });
    if (all.retrievedAt > retrievedAt) retrievedAt = all.retrievedAt;
    if (!offline) await sleep(HORIZONS_GAP_MS);
  }

  const epoch = sharedEpoch(new Map([...fetched].map(([id, { rows }]) => [id, rows])));
  const selected = populationIds.map(id => selectRows(fetched.get(id)!.rows, epoch, drawn));
  const file = encodeOrbits(selected.flat());
  const orbits = decodeOrbits(new Uint8Array(file).buffer, file.byteLength / 24);

  const jds = CHECK_YEARS.map(y => epoch + y * DAYS_PER_YEAR);
  const samples: PopulationSample[] = [];
  const groups: PopulationGroup[] = [];
  let first = 0;
  for (const [g, id] of populationIds.entries()) {
    const rows = selected[g]!;
    const own: PopulationSample[] = [];
    for (const k of sampleIndices(rows.length)) {
      const { spkid } = rows[k]!;
      const url = horizonsListUrl({ command: `DES=${spkid};`, centre: '10', vectors: 'position', jdsTdb: jds });
      const response = await fetchCached(url, `population-check-${spkid}-${epoch}.json`, { ...options, cacheFirst: true, accept: acceptHorizons(jds.length) });
      const vectors = parseHorizonsVectorTable((JSON.parse(response.text) as { result: string }).result);
      if (vectors.length !== jds.length || vectors.some((v, n) => Math.abs(v.jdTdb - jds[n]!) > 1e-6)) throw new Error(`Horizons dates differ for ${spkid}`);
      own.push({ id, index: first + k, spkid, positionsAu: vectors.map(v => scale(v.positionKm, 1 / AU_KM)) });
      if (!response.fromCache) await sleep(HORIZONS_GAP_MS);
    }
    samples.push(...own);
    const { listed } = fetched.get(id)!;
    groups.push({ id, first, count: rows.length, listed, magnitudeLimit: POPULATION_QUERIES[id].magnitudeLimit, check: measureGroup(own, orbits) });
    console.log(id, rows.length, 'of', listed, groups.at(-1)!.check);
    first += rows.length;
  }

  const index: PopulationIndex = PopulationIndexSchema.parse({
    schemaVersion: 1, sourceId: SOURCE_SPECS.sbdbQuery.id, checkSourceId: SOURCE_SPECS.jplHorizons.id, retrievedAt,
    epochJdTdb: epoch, fromJdTdb: epoch - SHOWN_YEARS * DAYS_PER_YEAR, toJdTdb: epoch + SHOWN_YEARS * DAYS_PER_YEAR,
    maxConditionCode: MAX_CONDITION_CODE, file: `${DIR}/orbits.bin`, sha256: sha256(file), count: first, groups,
  } satisfies PopulationIndex);

  await mkdir(DATA + DIR, { recursive: true });
  await writeFile(DATA + index.file, file);
  await writeFile(CHECK_FILE, JSON.stringify({ retrievedAt, epochJdTdb: epoch, years: CHECK_YEARS, sha256: index.sha256, samples }, null, 1) + '\n');
  await writeFile(`${DATA}${DIR}/index.json`, JSON.stringify(index, null, 2) + '\n');
  console.log(`Wrote ${first} objects, ${file.byteLength} bytes, epoch ${epoch}. Run npm run data:offline to refresh the sources.`);
});
