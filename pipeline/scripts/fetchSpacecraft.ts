import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { BodiesFileSchema, SpacecraftFileSchema, type Body, type Source, type SpacecraftFile, type TrajectoryArc } from '../../src/core/catalog/schema';
import { distance, length } from '../../src/core/math/vec3';
import { calendarToJd } from '../../src/core/time/julian';
import { arcState, BYTES_PER_POINT, decodePath, encodePath, type PathPoint } from '../../src/core/spacecraft/path';
import {
  CENTRE_IDS, closestApproach, heldOutDates, planArcs, quoteStates, refine, roundJd, steps, toleranceKm, utcDay, utcJd,
  type Centre, type CuratedMission, type SpacecraftCheck, type SpacecraftSpecs,
} from '../build/spacecraft';
import { craftModel, type BuiltModel, type ModelSpecs } from '../build/spacecraftModels';
import { fetchCached, type FetchedText, type FetchOptions } from '../lib/fetchCached';
import { withOutputLock } from '../lib/outputLock';
import {
  acceptHorizonsText, HORIZONS_FILE_API, HORIZONS_FILE_DATES, HORIZONS_GAP_MS, HORIZONS_RETRY_DELAYS_MS, horizonsStateFile, parseHorizonsLimit, parseHorizonsStateTable,
} from '../sources/horizons';
import { checkQuote, checkSources, pageText, type CuratedSource, type MissionsFile } from '../sources/quotedReference';
import { SOURCE_SPECS, toSource } from '../sources/registry';

const args = process.argv.slice(2);
if (args.some(a => a !== '--offline')) throw new Error('Usage: npm run spacecraft -- [--offline]');
const offline = args.includes('--offline');
const options: FetchOptions = {
  offline, rawDir: path.resolve('pipeline/raw'), log: message => console.warn(message), timeoutMs: 180_000,
  retry: { delaysMs: HORIZONS_RETRY_DELAYS_MS },
};
const DATA = 'public/data/';
const DIR = 'solar-system/spacecraft';
const CHECK_FILE = 'pipeline/reference/spacecraft-check.json';
const MINUTE = 1 / 1440;
/** Horizons positions kept out of the build, for each arc, and how many of them go in the check file. */
const HELD_OUT = 400, KEPT = 25;

const json = async <T>(file: string): Promise<T> => JSON.parse(await readFile(file, 'utf8')) as T;
const digest = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');

/** One request at a time, as JPL asks. A reply already in the cache is used again: `edition` changes when JPL revises the path. */
async function horizonsText(input: string, name: string, cacheFirst: boolean, accept?: (text: string) => string | null): Promise<string> {
  const post: typeof fetch = (_, init) => {
    const body = new FormData();
    body.set('format', 'text');
    body.set('input', new Blob([input]), 'input.txt');
    return fetch(HORIZONS_FILE_API, { ...init, method: 'POST', body });
  };
  const got = await fetchCached(`${HORIZONS_FILE_API}#${digest(input)}`, name, { ...options, cacheFirst, fetchImpl: post, ...(accept ? { accept } : {}) });
  if (!got.fromCache) await sleep(HORIZONS_GAP_MS);
  return got.text;
}

await withOutputLock(path.resolve(DATA + DIR), 'spacecraft', async () => {
  const specs = await json<SpacecraftSpecs>('pipeline/reference/spacecraft.json');
  const shared = (await json<MissionsFile>('pipeline/reference/missions.json')).sources;
  const bodyIds = new Set(BodiesFileSchema.parse(await json(`${DATA}solar-system/bodies.json`)).bodies.map(b => b.id));
  const inCatalogue = new Set((await json<{ sources: Source[] }>(`${DATA}sources.json`)).sources.map(s => s.id));
  const specById = new Map<string, CuratedSource>([...shared, ...specs.sources].map(s => [s.id, s]));

  const cited = [...new Set(specs.missions.flatMap(m => [
    m.horizonsPage, m.description.sourceId, ...m.moments.map(x => x.sourceId), ...m.notes.flatMap(n => n.sourceIds),
  ]))].map(id => specById.get(id) ?? (() => { throw new Error(`No source ${id}`); })());
  const pages = new Map<string, FetchedText>();
  for (const s of cited) pages.set(s.id, await fetchCached(s.url, `ref-${s.id}.html`, options));

  // The models have their own builder, which checks their quotes. A PDF counts as read on the day a person read it.
  const models = await json<ModelSpecs>('pipeline/reference/spacecraft-models.json');
  const builtModels = await json<Record<string, BuiltModel>>('pipeline/reference/spacecraft-models-built.json');
  const modelSources: Source[] = [];
  for (const s of models.sources) {
    const byHand = models.models.find(m => m.size.sourceId === s.id)?.size.readByHand;
    modelSources.push(toSource(s, byHand ?? (await fetchCached(s.url, `ref-${s.id}.html`, options)).retrievedAt));
  }

  const errors: string[] = [];
  checkSources([...cited, ...models.sources], errors);
  const checked = (sourceId: string, quote: string, where: string) => checkQuote(quote, pageText(pages.get(sourceId)!.text), sourceId, where, errors);
  for (const m of specs.missions) {
    checked(m.description.sourceId, m.description.quote, `${m.id} description`);
    for (const n of m.notes) checked(n.sourceIds[0]!, n.quote, `${m.id} note`);
    if (m.predicted) checked(m.horizonsPage, m.predicted.quote, `${m.id} prediction`);
    for (const x of m.moments) {
      checked(x.sourceId, x.quote, `${m.id} ${x.id}`);
      if (!quoteStates(x.quote, x.quoteDate ?? x.date)) errors.push(`${m.id} ${x.id}: the quote does not state ${x.quoteDate ?? x.date}`);
      if (x.bodyId && !bodyIds.has(x.bodyId)) errors.push(`${m.id} ${x.id}: no body ${x.bodyId}`);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));

  const check: SpacecraftCheck = { retrievedAt: new Date().toISOString(), missions: {} };
  const bodies: Body[] = [];
  const files: { file: string; data: Uint8Array }[] = [];
  for (const mission of specs.missions) {
    const built = await buildMission(mission, pages.get(mission.horizonsPage)!.text);
    const model = craftModel(mission.id, models, builtModels);
    // The camera stops at 1.2 of this radius: a metre outside the model, which is also as near as it can draw.
    const nearest = Number(((model.radiusM + 1) / 1200).toPrecision(3));
    bodies.push({ ...built.body, shape: { ...built.body.shape, equatorialRadiusKm: nearest, polarRadiusKm: nearest }, mission: { ...built.body.mission!, model } });
    files.push(built.file);
    check.missions[mission.id] = built.check;
  }

  const index: SpacecraftFile = {
    schemaVersion: 1, retrievedAt: check.retrievedAt,
    sources: [
      ...cited.filter(s => !inCatalogue.has(s.id)).map(({ id, title, publisher, url, license }) => toSource({ id, title, publisher, url, license }, pages.get(id)!.retrievedAt)),
      ...modelSources,
    ],
    bodies,
  };
  SpacecraftFileSchema.parse(index);
  await mkdir(DATA + DIR, { recursive: true });
  for (const { file, data } of files) await writeFile(DATA + file, data);
  await writeFile(CHECK_FILE, JSON.stringify(check).replaceAll('{"centreId"', '\n{"centreId"') + '\n');
  await writeFile(`${DATA}${DIR}/index.json`, JSON.stringify(index, null, 2) + '\n');
  console.log(`Wrote ${files.length} paths, ${files.reduce((sum, f) => sum + f.data.byteLength, 0)} bytes.`);
});

async function buildMission(mission: CuratedMission, page: string) {
  const { id, command } = mission;
  const edition = digest(page).slice(0, 12);
  const states = async (centre: Centre, jds: readonly number[]): Promise<PathPoint[]> => {
    const out: PathPoint[] = [];
    for (let i = 0; i < jds.length; i += HORIZONS_FILE_DATES) {
      const part = jds.slice(i, i + HORIZONS_FILE_DATES);
      const input = horizonsStateFile(command, CENTRE_IDS[centre], part);
      const text = await horizonsText(input, `spacecraft/${id}-${edition}-${digest(input).slice(0, 16)}.txt`, true, acceptHorizonsText(part.length));
      parseHorizonsStateTable(text).forEach((row, k) => {
        if (Math.abs(row.jdTdb - part[k]!) > 2e-9) throw new Error(`${id}: asked for ${part[k]}, got ${row.jdTdb}`);
        out.push({ ...row, jdTdb: part[k]! });
      });
    }
    return out;
  };
  const limit = async (jd: number, name: string) =>
    calendarToJd(parseHorizonsLimit(await horizonsText(horizonsStateFile(command, 10, [jd]), `spacecraft/${id}-${name}.txt`, false)));
  const first = roundJd(await limit(2433282.5, 'first') + MINUTE); // 1950
  const lastHorizons = await limit(2524593.5, 'last') - MINUTE; // 2200
  const stops = [lastHorizons, ...(mission.until ? [utcJd(mission.until)] : []), ...(mission.untilYear ? [utcJd(`${mission.untilYear}-01-01`)] : [])];
  const last = roundJd(Math.min(...stops));

  const points: PathPoint[] = [];
  const arcs: TrajectoryArc[] = [];
  const checkArcs: SpacecraftCheck['missions'][string]['arcs'] = [];
  const worst = { sun: 0, planet: 0, count: 0 };
  for (const { stepDays, ...plan } of planArcs(mission, first, last)) {
    const centre = plan.centreId as Centre;
    const own = await refine({ ...plan, stepDays }, jds => states(centre, jds));
    const arc: TrajectoryArc = { centreId: plan.centreId, first: points.length, count: own.length, fromJdTdb: plan.fromJdTdb, toJdTdb: plan.toJdTdb, fadeInDays: plan.fadeInDays, fadeOutDays: plan.fadeOutDays };
    const stored = decodePath(encodePath(own), own.length);
    const tests = await states(centre, heldOutDates(own, HELD_OUT, 1 + arcs.length));
    let error = 0, over = 0;
    for (const t of tests) {
      const off = distance(arcState(stored, { first: 0, count: own.length }, t.jdTdb)!.positionKm, t.positionKm);
      error = Math.max(error, off);
      if (off > toleranceKm(length(t.positionKm))) { over++; console.warn(`  ${id} ${centre} ${utcDay(t.jdTdb)}: off by ${off.toFixed(1)} km at ${length(t.positionKm).toFixed(0)} km`); }
    }
    const kind = centre === 'sun' ? 'sun' : 'planet';
    worst[kind] = Math.max(worst[kind], error);
    worst.count += tests.length;
    console.log(`${id} ${centre} ${utcDay(arc.fromJdTdb)} to ${utcDay(arc.toJdTdb)}: ${own.length} points, worst ${error.toFixed(1)} km of ${tests.length}${over ? `, ${over} over the limit` : ''}`);
    for (const step of steps(own)) console.log(`  a step of ${step.km.toFixed(0)} km in JPL's path on ${utcDay(step.jdTdb)}`);
    points.push(...own);
    arcs.push(arc);
    checkArcs.push({
      centreId: centre,
      samples: tests.filter((_, k) => k % Math.ceil(tests.length / KEPT) === 0).map(t => [t.jdTdb, ...t.positionKm.map(x => Number(x.toFixed(2)))] as [number, number, number, number]),
    });
  }

  const closest: SpacecraftCheck['missions'][string]['closest'] = [];
  const moments = [];
  for (const x of mission.moments) {
    let jdTdb: number;
    if (x.id === 'launch') jdTdb = first;
    else if (x.at) jdTdb = utcJd(x.at);
    else {
      const from = utcJd(x.date) - 0.25;
      const rough = closestApproach(await states(x.bodyId as Centre, Array.from({ length: 433 }, (_, i) => roundJd(from + i / 288))));
      // At 5 minutes apart a low pass is only good to some km. Look again every 5 seconds.
      const pass = closestApproach(await states(x.bodyId as Centre, Array.from({ length: 241 }, (_, i) => roundJd(rough.jdTdb + (i - 120) * 5 / 86400))));
      if (utcDay(pass.jdTdb) !== x.date) throw new Error(`${id} ${x.id}: closest on ${utcDay(pass.jdTdb)}, not ${x.date}`);
      jdTdb = pass.jdTdb;
      closest.push({ momentId: x.id, bodyId: x.bodyId!, jdTdb, distanceKm: Number(pass.distanceKm.toFixed(1)) });
      console.log(`  ${x.label}: ${new Date((jdTdb - 2440587.5) * 864e5).toISOString()} TDB, ${pass.distanceKm.toFixed(0)} km`);
    }
    moments.push({ id: x.id, label: x.label, jdTdb, ...(x.bodyId ? { bodyId: x.bodyId } : {}), sourceId: x.sourceId });
  }

  const data = new Uint8Array(encodePath(points));
  const sha256 = digest(data);
  const file = `${DIR}/${id}.bin`;
  console.log(`${id}: ${points.length} points, ${points.length * BYTES_PER_POINT} bytes`);
  const { horizonsPage } = mission;
  const body: Body = {
    id, name: mission.name, category: 'spacecraft', parentId: 'sun', regionId: 'solar-system', naifId: command, facts: {},
    orbit: {
      type: 'trajectory',
      table: {
        file, sha256, sourceId: SOURCE_SPECS.jplHorizons.id, validFromJdTdb: first, validToJdTdb: last,
        check: { sampleCount: worst.count, maxDistanceErrorKm: Number(worst.sun.toFixed(1)), maxPlanetErrorKm: Number(worst.planet.toFixed(1)) },
      },
      arcs, predictedFromJdTdb: mission.predicted ? utcJd(mission.predicted.from) : null,
    },
    rotation: null,
    shape: { equatorialRadiusKm: 0.01, polarRadiusKm: 0.01, nominal: true, sourceId: horizonsPage },
    description: { text: mission.description.quote.replace(/([^.])$/, '$1.'), sourceId: mission.description.sourceId },
    imagery: null,
    mission: {
      launchDate: mission.launchDate, endDate: mission.endDate, moments,
      notes: [
        ...mission.notes.map(({ text, sourceIds }) => ({ text, sourceIds })),
        ...(mission.predicted ? [{ text: predictionNote(mission.predicted.from), sourceIds: [horizonsPage] }] : []),
      ],
    },
    render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 0, normalStrength: 0, bandFlow: false },
    display: { color: mission.color, note: 'illustrative' },
  };
  return { body, file: { file, data }, check: { sha256, arcs: checkArcs, closest } };
}

function predictionNote(date: string): string {
  const day = new Date(`${date}T00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `JPL's path uses tracking up to ${day}. After that it is a prediction.`;
}
