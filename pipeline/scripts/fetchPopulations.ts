import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { BodiesFileSchema } from '../../src/core/catalog/schema';
import { scale, type Vec3 } from '../../src/core/math/vec3';
import { decodeOrbits } from '../../src/core/populations/orbit';
import { objectPositionAu } from '../../src/core/populations/pick';
import { populationIds, PopulationIndexSchema, type PopulationGroup, type PopulationId, type PopulationIndex } from '../../src/core/populations/schema';
import { AU_KM } from '../../src/core/units';
import {
  CHECK_YEARS, COMET_YEARS, DAYS_PER_YEAR, drawnDesignations, encodeNames, encodeOrbits, isCometEpoch, MAX_CONDITION_CODE, measureGroup, rowEllipse,
  sampleIndices, selectComets, selectRows, sha256, sharedEpoch, SHOWN_YEARS, stateEllipse,
  type Ellipse, type PopulationCheck, type PopulationSample,
} from '../build/populations';
import { fetchCached, type FetchOptions } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import {
  acceptHorizons, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsListUrl, parseHorizonsStateTable, parseHorizonsVectorTable,
} from '../sources/horizons';
import { SOURCE_SPECS } from '../sources/registry';
import { listedUrl, parseComets, parseListed, parsePopulation, POPULATION_QUERIES, populationUrl, type ListedObject, type PopulationRow } from '../sources/sbdbQuery';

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
const fixedIds = populationIds.filter((id): id is Exclude<PopulationId, 'comets'> => id !== 'comets');

const usable = (parse: (text: string) => unknown) => (text: string) => {
  try { parse(text); return null; } catch (error) { return String(error); }
};

/** One object's Horizons table at the asked dates, from the cache when it is there. */
async function horizonsRows<T extends { jdTdb: number }>(
  name: string, query: { command: string; vectors: 'position' | 'state' }, jds: readonly number[], parse: (result: string) => T[],
): Promise<T[]> {
  const url = horizonsListUrl({ ...query, centre: '10', jdsTdb: jds });
  const response = await fetchCached(url, name, { ...options, cacheFirst: true, accept: acceptHorizons(jds.length) });
  if (!response.fromCache) await sleep(HORIZONS_GAP_MS);
  const rows = parse((JSON.parse(response.text) as { result: string }).result);
  if (rows.length !== jds.length || rows.some((r, n) => Math.abs(r.jdTdb - jds[n]!) > 1e-6)) throw new Error(`Horizons dates differ in ${name}`);
  return rows;
}

/** Six decimals are 150 km, far below the differences measured. */
const roundAu = (positionKm: Vec3): Vec3 => scale(positionKm, 1 / AU_KM).map(x => Math.round(x * 1e6) / 1e6) as unknown as Vec3;

await withOutputLock(DATA + DIR, 'populations', async () => {
  const { bodies } = BodiesFileSchema.parse(JSON.parse(await readFile(DATA + 'solar-system/bodies.json', 'utf8')));
  const drawn = drawnDesignations(bodies);

  let retrievedAt = '';
  const query = async <T>(id: PopulationId, parse: (text: string) => T): Promise<{ rows: T; listed: number }> => {
    const all = await fetchCached(populationUrl(id), `sbdb-population-${id}.json`, { ...options, accept: usable(parse) });
    const total = await fetchCached(listedUrl(id), `sbdb-population-${id}-listed.json`, { ...options, accept: usable(parseListed) });
    if (all.retrievedAt > retrievedAt) retrievedAt = all.retrievedAt;
    if (!offline) await sleep(HORIZONS_GAP_MS);
    return { rows: parse(all.text), listed: parseListed(total.text) };
  };
  const fetched = new Map<PopulationId, { rows: PopulationRow[]; listed: number }>();
  for (const id of fixedIds) fetched.set(id, await query(id, text => parsePopulation(text, id)));
  const comets = await query('comets', parseComets);

  const epoch = sharedEpoch(new Map([...fetched].map(([id, { rows }]) => [id, rows])));
  const at = (years: number) => epoch + years * DAYS_PER_YEAR;

  // Comets with a closed orbit on every date. A path that opens for a while cannot be drawn by the dots' solver.
  const cometJds = COMET_YEARS.map(at);
  const cometEpochs = COMET_YEARS.filter(isCometEpoch).map(at);
  const cometCheckJds = COMET_YEARS.filter(y => !isCometEpoch(y)).map(at);
  const candidates = selectComets(comets.rows, drawn);
  const drawnComets: { row: ListedObject; ellipses: Ellipse[]; checksAu: Vec3[] }[] = [];
  for (const row of candidates) {
    const states = await horizonsRows(`population-comet-${row.spkid}-${epoch}.json`, { command: `DES=${row.spkid};CAP;`, vectors: 'state' }, cometJds, parseHorizonsStateTable);
    const ellipses = states.filter((_, k) => isCometEpoch(COMET_YEARS[k]!)).map(s => stateEllipse(s.positionKm, s.velocityKmS));
    if (ellipses.some(x => x === null)) continue;
    drawnComets.push({ row, ellipses: ellipses as Ellipse[], checksAu: states.filter((_, k) => !isCometEpoch(COMET_YEARS[k]!)).map(s => roundAu(s.positionKm)) });
  }
  console.log(`comets: ${candidates.length} with a known orbit, ${drawnComets.length} of them closed on every date`);

  const selected = new Map<PopulationId, ListedObject[]>(fixedIds.map(id => [id, selectRows(fetched.get(id)!.rows, epoch, drawn)]));
  selected.set('comets', drawnComets.map(c => c.row));
  const ellipses: Ellipse[] = [
    ...fixedIds.flatMap(id => (selected.get(id) as PopulationRow[]).map(rowEllipse)),
    ...cometEpochs.flatMap((_, k) => drawnComets.map(c => c.ellipses[k]!)),
  ];
  const file = encodeOrbits(ellipses);
  const orbits = decodeOrbits(new Uint8Array(file).buffer, ellipses.length);
  const objects = populationIds.flatMap(id => selected.get(id)!);
  const names = encodeNames(objects);

  let first = 0;
  const groups = populationIds.map((id): PopulationGroup => {
    const { length: count } = selected.get(id)!;
    const listed = id === 'comets' ? comets.listed : fetched.get(id)!.listed;
    const group = {
      id, first, count, ...(id === 'comets' ? { epochsJdTdb: cometEpochs } : {}), listed, magnitudeLimit: POPULATION_QUERIES[id].magnitudeLimit,
      check: { objects: 1, p90AngleDeg: 0, maxAngleDeg: 0 },
    };
    first += count;
    return group;
  });
  const index: PopulationIndex = {
    schemaVersion: 2, sourceId: SOURCE_SPECS.sbdbQuery.id, checkSourceId: SOURCE_SPECS.jplHorizons.id, retrievedAt,
    epochJdTdb: epoch, fromJdTdb: at(-SHOWN_YEARS), toJdTdb: at(SHOWN_YEARS), maxConditionCode: MAX_CONDITION_CODE,
    file: `${DIR}/orbits.bin`, sha256: sha256(file), names: { file: `${DIR}/names.txt`, sha256: sha256(names) }, count: first, groups,
  };

  const checkJds = CHECK_YEARS.map(at);
  const samples: PopulationSample[] = [];
  const position = (object: number, jd: number) => objectPositionAu(index, orbits, object, jd);
  for (const group of groups) {
    const isComets = group.id === 'comets';
    const own: PopulationSample[] = [];
    if (isComets) drawnComets.forEach(({ row, checksAu }, k) => own.push({ object: group.first + k, spkid: row.spkid, positionsAu: checksAu }));
    else for (const k of sampleIndices(group.count)) {
      const { spkid } = objects[group.first + k]!;
      const vectors = await horizonsRows(`population-check-${spkid}-${epoch}.json`, { command: `DES=${spkid};`, vectors: 'position' }, checkJds, parseHorizonsVectorTable);
      own.push({ object: group.first + k, spkid, positionsAu: vectors.map(v => roundAu(v.positionKm)) });
    }
    group.check = measureGroup(own, isComets ? cometCheckJds : checkJds, position);
    samples.push(...own);
    console.log(group.id, group.count, 'of', group.listed, group.check);
  }
  PopulationIndexSchema.parse(index);
  const cometFirst = groups.at(-1)!.first;
  const check: PopulationCheck = {
    retrievedAt, sha256: index.sha256,
    sets: [
      { jdsTdb: checkJds, samples: samples.filter(s => s.object < cometFirst) },
      { jdsTdb: cometCheckJds, samples: samples.filter(s => s.object >= cometFirst) },
    ],
  };

  await mkdir(DATA + DIR, { recursive: true });
  await writeFile(DATA + index.file, file);
  await writeFile(DATA + index.names.file, names);
  // One sample a line keeps the file small and its changes readable.
  await writeFile(CHECK_FILE, JSON.stringify(check).replaceAll('{"object"', '\n{"object"') + '\n');
  await writeFile(`${DATA}${DIR}/index.json`, JSON.stringify(index, null, 2) + '\n');
  console.log(`Wrote ${first} objects, ${file.byteLength} + ${Buffer.byteLength(names)} bytes, epoch ${epoch}. Run npm run data:offline to refresh the sources.`);
});
