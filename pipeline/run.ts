import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ChebyshevFileSchema, EphemerisTableSchema, ImageryFileSchema, type EphemerisTable } from '../src/core/catalog/schema';
import { buildSearchIndex } from '../src/core/catalog/search';
import { PopulationIndexSchema } from '../src/core/populations/schema';
import { readExhibit } from './build/readExhibit';
import { buildDetails, type DetailsInputs, type EarthRecord } from './build/buildDetails';
import { buildSolarSystem, MOON_TABLE_FILE } from './build/buildSolarSystem';
import { readSmallBodyReports } from './build/smallBodies';
import { fetchDwarfPages } from './build/dwarfSpecs';
import { DWARF_SYSTEM_IDS } from './build/dwarfOrbits';
import { MOON_SPECS } from './build/moonSpecs';
import { pruneDetailsFiles } from './build/pruneDetails';
import { validateDetails, validateExhibit, validateOutput } from './build/validate';
import { fetchCached, type FetchedText, type FetchOptions } from './lib/fetchCached';
import type { EphemerisCheck } from './lib/tableCheck';
import type { HorizonsMoonCheck, HorizonsReference } from './sources/horizons';
import { DESCRIPTION_PAGES } from './sources/nasaScience';
import { readDbf } from './lib/dbf';
import { readZipEntry } from './lib/zip';
import { GAZETTEER_TARGETS, gazetteerUrl } from './sources/gazetteer';
import type { FieldsFile } from './sources/fields';
import { hasOwnPosition, namesRecordKey, type LandmarksFile } from './sources/landmarks';
import { namesSource, type NamesFile } from './sources/namesDatabase';
import { PLANET_SHEET_IDS } from './sources/nssdcPlanetSheet';
import { quotePageUrl, type InteriorsFile, type MissionsFile } from './sources/quotedReference';
import { planetSheetUrl, SATELLITE_SHEETS, satelliteSheetUrl, SOURCE_SPECS, toSource, type SatelliteSheetId } from './sources/registry';
import { fetchBinaryCached } from './textures/fetchBinary';

const options: FetchOptions = {
  offline: process.argv.includes('--offline'),
  rawDir: path.resolve('pipeline/raw'),
  log: (message) => console.warn(message),
};
const OUT_DIR = path.resolve('public/data');

async function writeJson(file: string, data: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

try {
  const approxPos = await fetchCached(SOURCE_SPECS.jplApproxPos.url, 'approx_pos.html', options);
  const planetSheet = await fetchCached(SOURCE_SPECS.nssdcaPlanets.url, 'planet-factsheet.html', options);
  const sunSheet = await fetchCached(SOURCE_SPECS.nssdcaSun.url, 'sun-factsheet.html', options);
  const pck = await fetchCached(SOURCE_SPECS.naifPck.url, 'pck00011.tpc', options);
  const gmKernel = await fetchCached(SOURCE_SPECS.naifGm.url, 'gm_de440.tpc', options);
  const moonSheet = await fetchCached(planetSheetUrl('moon'), 'nssdca-moon-fact.html', options);
  const descriptions = {} as Record<keyof typeof DESCRIPTION_PAGES, FetchedText>;
  for (const [id, url] of Object.entries(DESCRIPTION_PAGES) as Array<[keyof typeof DESCRIPTION_PAGES, string]>) {
    descriptions[id] = await fetchCached(url, `nasa-science-${id}.html`, options);
  }
  const satelliteSheets = {} as Record<SatelliteSheetId, FetchedText>;
  for (const id of Object.keys(SATELLITE_SHEETS) as SatelliteSheetId[]) satelliteSheets[id] = await fetchCached(satelliteSheetUrl(id), `nssdca-${SATELLITE_SHEETS[id]}`, options);
  const satPhysPage = await fetchCached(SOURCE_SPECS.jplSatPhys.url, 'jpl-sats-phys.html', options);
  const horizons = JSON.parse(await readFile('pipeline/reference/horizons-heliocentric.json', 'utf8')) as HorizonsReference;

  const moonTable = ChebyshevFileSchema.parse(JSON.parse(await readFile(path.join(OUT_DIR, MOON_TABLE_FILE), 'utf8')));
  const moonCheck = JSON.parse(await readFile('pipeline/reference/horizons-moon-check.json', 'utf8')) as HorizonsMoonCheck;

  const ephemerisTables = new Map<string, EphemerisTable>();
  const ephemerisChecks = new Map<string, EphemerisCheck>();
  const dwarfs = {
    pages: await fetchDwarfPages(options),
    plutoCentre: JSON.parse(await readFile('pipeline/reference/horizons-pluto-centre.json', 'utf8')) as HorizonsReference,
  };
  for (const id of [...MOON_SPECS.map(m => m.id), ...DWARF_SYSTEM_IDS]) {
    ephemerisTables.set(id, EphemerisTableSchema.parse(JSON.parse(await readFile(path.join(OUT_DIR, `solar-system/ephemeris/${id}.json`), 'utf8'))));
    ephemerisChecks.set(id, JSON.parse(await readFile(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8')) as EphemerisCheck);
  }

  const smallBodyReports = readSmallBodyReports();
  for (const id of smallBodyReports.keys()) {
    ephemerisTables.set(id, EphemerisTableSchema.parse(JSON.parse(await readFile(path.join(OUT_DIR, `solar-system/ephemeris/${id}.json`), 'utf8'))));
  }
  const imagery = ImageryFileSchema.parse(JSON.parse(await readFile('public/textures/imagery.json', 'utf8')));

  const { index: exhibit, files } = await readExhibit(OUT_DIR);
  const output = buildSolarSystem({ approxPos, planetSheet, sunSheet, pck, gmKernel, moonSheet, moonTable, moonCheck, satelliteSheets, satPhysPage, ephemerisTables, ephemerisChecks, smallBodyReports, dwarfs, descriptions, horizons, imagery, exhibit }, new Date().toISOString());

  const generatedAt = output.bodies.generatedAt;
  const planetSheets = {} as DetailsInputs['planetSheets'];
  for (const id of PLANET_SHEET_IDS) planetSheets[id] = await fetchCached(planetSheetUrl(id), `nssdca-${id}-fact.html`, options);
  const gazetteer: DetailsInputs['gazetteer'] = {};
  for (const [id, target] of Object.entries(GAZETTEER_TARGETS) as Array<[keyof typeof GAZETTEER_TARGETS, (typeof GAZETTEER_TARGETS)[keyof typeof GAZETTEER_TARGETS]]>) {
    const zip = await fetchBinaryCached(gazetteerUrl(target), `gazetteer-${target}.zip`, options);
    gazetteer[id] = { rows: readDbf(readZipEntry(await readFile(zip.path), '.dbf')), retrievedAt: zip.retrievedAt };
  }
  const interiors = JSON.parse(await readFile('pipeline/reference/interiors.json', 'utf8')) as InteriorsFile;
  const missions = JSON.parse(await readFile('pipeline/reference/missions.json', 'utf8')) as MissionsFile;
  const landmarks = JSON.parse(await readFile('pipeline/reference/landmarks.json', 'utf8')) as LandmarksFile;
  const fields = JSON.parse(await readFile('pipeline/reference/fields.json', 'utf8')) as FieldsFile;
  const curatedPages = new Map<string, FetchedText>();
  for (const s of [...interiors.sources, ...missions.sources, ...landmarks.sources, ...fields.sources]) {
    if (!curatedPages.has(s.id)) curatedPages.set(s.id, await fetchCached(quotePageUrl(s), `ref-${s.id}.html`, options));
  }
  // Earth positions: each record is read from the files its names database names (a GNIS area's staged zip, one NOAA, GEBCO or
  // NRCan record, the whole LINZ gazetteer), each fetched once into pipeline/raw. A database not in use, a bad id or area, or a
  // record not found leaves the record out, and the build then reports it; nothing is skipped silently.
  const earthPositions = new Map<string, EarthRecord>();
  const namesTexts = new Map<string, { texts: string[]; retrievedAt: string }>();
  const loadNamesFile = async (f: NamesFile) => {
    const cached = namesTexts.get(f.cacheName);
    if (cached) return cached;
    let loaded: { texts: string[]; retrievedAt: string };
    if (f.zipEntries) {
      const zip = await fetchBinaryCached(f.url, f.cacheName, options);
      const buf = await readFile(zip.path);
      loaded = { texts: f.zipEntries.map((e) => readZipEntry(buf, e).toString('utf8')), retrievedAt: zip.retrievedAt };
    } else {
      const page = await fetchCached(f.url, f.cacheName, options);
      loaded = { texts: [page.text], retrievedAt: page.retrievedAt };
    }
    namesTexts.set(f.cacheName, loaded);
    return loaded;
  };
  for (const l of Object.values(landmarks.bodies).flat()) {
    if (!hasOwnPosition(l) || l.position.kind !== 'names-database') continue;
    const p = l.position;
    const source = namesSource(p.database);
    if (!source?.spec || source.notInUse) continue;
    let files: NamesFile[];
    try { files = source.files(p.recordId, p.area); } catch { continue; }
    const texts: string[] = [];
    let retrievedAt = '';
    for (const f of files) {
      const loaded = await loadNamesFile(f);
      texts.push(...loaded.texts);
      if (loaded.retrievedAt > retrievedAt) retrievedAt = loaded.retrievedAt;
    }
    const rec = source.read(texts, p.recordId);
    if (rec) earthPositions.set(namesRecordKey(p), { ...rec, source: source.spec, retrievedAt });
  }
  const built = buildDetails(
    { bodies: output.bodies.bodies, existingSourceIds: new Set(output.sources.sources.map((s) => s.id)), existingSourceUrls: new Map(output.sources.sources.map((s) => [s.url, s.id])), planetSheets, sunSheet, moonSheet, gazetteer, interiors, missions, fields, curatedPages, landmarks, earthPositions, log: options.log },
    generatedAt,
  );
  output.sources.sources.push(...built.sources);
  // The population files are built by `npm run populations`. Their source joins the list here.
  const populations = PopulationIndexSchema.parse(JSON.parse(await readFile(path.join(OUT_DIR, 'solar-system/populations/index.json'), 'utf8')));
  output.sources.sources.push(toSource(SOURCE_SPECS.sbdbQuery, populations.retrievedAt));

  const ephemeris = new Map<string, unknown>([[MOON_TABLE_FILE, moonTable]]);
  for (const { orbit } of output.bodies.bodies) {
    if (orbit.type !== 'satellite' && orbit.type !== 'table') continue;
    const { file } = orbit.table;
    if (!ephemeris.has(file)) {
      const text = await readFile(path.join(OUT_DIR, file), 'utf8');
      try {
        ephemeris.set(file, JSON.parse(text));
      } catch (error) {
        throw new Error(`Invalid ephemeris JSON in ${file}: ${error}`);
      }
    }
  }
  const errors = [...validateOutput(output, ephemeris),
    ...validateExhibit(output, files), ...built.errors, ...validateDetails(built.details, output)];
  if (errors.length > 0) {
    console.error(`Validation failed; public/data was NOT changed:\n${errors.join('\n')}`);
    process.exit(1);
  }
  await writeJson(path.join(OUT_DIR, 'regions.json'), output.regions);
  await writeJson(path.join(OUT_DIR, 'sources.json'), output.sources);
  // The original satellite format omits the default Chebyshev kind.
  const bodies = output.bodies.bodies.map(body => {
    const orbit = body.orbit;
    if (orbit.type !== 'satellite' || orbit.table.kind !== 'chebyshev') return body;
    const { kind: _kind, ...table } = orbit.table;
    return { ...body, orbit: { ...orbit, table } };
  });
  await writeJson(path.join(OUT_DIR, 'solar-system/bodies.json'), { ...output.bodies, bodies });
  await writeJson(path.join(OUT_DIR, 'solar-system/search.json'), buildSearchIndex(output.bodies.bodies, built.details));
  for (const d of built.details) await writeJson(path.join(OUT_DIR, `solar-system/details/${d.bodyId}.json`), d);
  for (const id of await pruneDetailsFiles(path.join(OUT_DIR, 'solar-system/details'), new Set(built.details.map((d) => d.bodyId)))) console.warn(`Removed stale details file ${id}.json`);
  console.log(`Wrote ${output.bodies.bodies.length} bodies and ${output.sources.sources.length} sources and ${built.details.length} details files to ${OUT_DIR}`);
} catch (error) {
  console.error(`Data pipeline failed; public/data was NOT changed.\n${String(error)}`);
  process.exit(1);
}
