import { SMALL_BODIES } from '../sources/smallBodies';
import { smallBodySpec } from '../sources/registry';
import type { Body, Source } from '../../src/core/catalog/schema';
import { collectSourceIds } from '../../src/core/catalog/references';
import { featureId } from '../../src/core/details/featureId';
import { checkDetails } from '../../src/core/details/checks';
import {
  BodyDetailsSchema,
  type BodyDetails, type Discovery, type Fields, type FeatureTypeMeaning, type Landmark, type InteriorLayer, type Magnetosphere, type Mission, type SourcedRange,
} from '../../src/core/details/schema';
import type { FetchedText } from '../lib/fetchCached';
import { verifyFields, type CuratedFields, type FieldsFile } from '../sources/fields';
import { GAZETTEER_TARGETS, findFeature, gazetteerSpec, selectFeatures } from '../sources/gazetteer';
import { hasOwnPosition, namesRecordKey, parseStatedPosition, verifyLandmarks, type CuratedLandmark, type LandmarksFile } from '../sources/landmarks';
import { namesDatabaseLabel } from '../sources/namesDatabase';
import { parseMoonExosphere } from '../sources/nssdcMoonSheet';
import {
  PLANET_ATMOSPHERE_HEADING, PLANET_SHEET_IDS, SUN_COMPOSITION_HEADING,
  parseComposition, parseMagnetosphere, parseMeanRadiusKm, parseSunField, sheetText,
} from '../sources/nssdcPlanetSheet';
import {
  pageText, verifyInteriors, verifyMissions,
  type CuratedLayer, type CuratedSource, type InteriorsFile, type MissionsFile, type QuotedRange,
} from '../sources/quotedReference';
import { planetSheetSpec, satelliteSheetSpec, toSource, type SourceSpec } from '../sources/registry';
import { PLANET_SPECS } from './buildSolarSystem';
import { DWARF_SYSTEM_IDS } from './dwarfOrbits';
import { dwarfFactSheet } from './dwarfSpecs';
import { MOON_SPECS } from './moonSpecs';

export interface DetailsSheet {
  kind: 'sun' | 'planet' | 'earth-moon' | 'satellite' | 'catalogue';
  /** The sheet's key: `sun`, `moon`, a planet id, or the parent planet whose satellite page holds the moon's row. */
  sheet: string;
  /** The id of the registered source for that page. */
  sourceId: string;
}

/** Each body's primary fact source. Some share a sheet with other members of their system. */
const DETAILS_SHEETS: ReadonlyMap<string, DetailsSheet> = new Map<string, DetailsSheet>([
  ['sun', { kind: 'sun', sheet: 'sun', sourceId: 'nssdca-sun-fact-sheet' }],
  ['moon', { kind: 'earth-moon', sheet: 'moon', sourceId: 'nssdca-moon-fact-sheet' }],
  ...PLANET_SPECS.map((p): [string, DetailsSheet] => [p.id, { kind: 'planet', sheet: p.id, sourceId: planetSheetSpec(p.id, p.name).id }]),
  ...SMALL_BODIES.map(({ id, des }): [string, DetailsSheet] => [id, { kind: 'catalogue', sheet: id, sourceId: smallBodySpec(des).id }]),
  ...DWARF_SYSTEM_IDS.map((id): [string, DetailsSheet] => [id, { kind: 'catalogue', ...dwarfFactSheet(id) }]),
  ...MOON_SPECS.map((m): [string, DetailsSheet] => [m.id, { kind: 'satellite', sheet: m.sheet, sourceId: satelliteSheetSpec(m.sheet, m.name).id }]),
]);

/** The fact sheet that holds a body's rows, or null for a body no table lists. */
export const detailsSheet = (bodyId: string): DetailsSheet | null => DETAILS_SHEETS.get(bodyId) ?? null;

export interface DetailsInputs {
  bodies: readonly Body[];
  existingSourceIds: ReadonlySet<string>;
  /** URL -> id of the sources already registered, so a curated source for the same page is aliased to it. */
  existingSourceUrls?: ReadonlyMap<string, string>;
  planetSheets: Record<(typeof PLANET_SHEET_IDS)[number], FetchedText>;
  sunSheet: FetchedText;
  moonSheet: FetchedText;
  gazetteer: Partial<Record<keyof typeof GAZETTEER_TARGETS, { rows: Array<Record<string, string>>; retrievedAt: string }>>;
  interiors: InteriorsFile;
  missions: MissionsFile;
  /** Curated field sentences (magnetopause, aurora, auroral latitude, Mars note). */
  fields: FieldsFile;
  curatedPages: ReadonlyMap<string, FetchedText>;
  landmarks: LandmarksFile;
  /** Records read from a names database, by `namesRecordKey` (`gnis:23907`, `noaa-volcano:10106`): the record's names and point, and its source. */
  earthPositions: ReadonlyMap<string, EarthRecord>;
  /** Where build warnings go (the run passes its fetch log). */
  log?: (message: string) => void;
}

/** A fetched names-database record. `territory` is where a national database's record says the place is. */
export interface EarthRecord { name: string; variants: readonly string[]; featureClass: string; latDeg: number; lonDegE: number; text: string; territory?: string; source: SourceSpec; retrievedAt: string }

const round = (x: number) => Math.round(x * 1e6) / 1e6;

/** Convert one curated bound (in its effective `from`) to a radius range in km, keeping the stated form and numbers for display. */
function boundToRadius(r: QuotedRange, layerFrom: CuratedLayer['from'], radiusKm: number): SourcedRange {
  const from = r.from ?? layerFrom;
  const words = { ...(r.about ? { about: true } : {}), ...(r.note ? { note: r.note } : {}) };
  if (from === 'radius') return { min: r.min, max: r.max, sourceId: r.sourceId, from, ...words };
  const stated = { min: r.min, max: r.max };
  if (from === 'depth') return { min: round(radiusKm - r.max), max: round(radiusKm - r.min), sourceId: r.sourceId, from, stated, ...words };
  return { min: round((radiusKm * r.min) / 100), max: round((radiusKm * r.max) / 100), sourceId: r.sourceId, from, stated, ...words };
}

function convertLayer(layer: CuratedLayer, radiusKm: number): InteriorLayer {
  const rest = {
    from: layer.from,
    state: layer.state,
    ...(layer.stateSource ? { stateSourceId: layer.stateSource.sourceId } : {}),
    composition: layer.composition ? { text: layer.composition.text, sourceId: layer.composition.sourceId } : null,
    uncertain: layer.uncertain,
    // The quote stays in the curated file (checked by verifyInteriors); the built layer keeps its source.
    ...(layer.gradual ? { gradual: { sourceId: layer.gradual.sourceId } } : {}),
  };
  // An illustrative layer has no bounds: the checks and the cutaway share the radius between its cited neighbours.
  if (layer.sizeKind === 'illustrative' || !layer.outer || !layer.inner) {
    return { id: layer.id, name: layer.name, ...rest, sizeKind: 'illustrative', ...(layer.estimate ? { estimate: true } : {}) };
  }
  const estimate = layer.sizeKind === 'estimate' || layer.estimate === true;
  return {
    id: layer.id,
    name: layer.name,
    outerRadiusKm: boundToRadius(layer.outer, layer.from, radiusKm),
    innerRadiusKm: boundToRadius(layer.inner, layer.from, radiusKm),
    ...rest,
    ...(layer.sizeKind === 'estimate' ? { sizeKind: 'estimate' as const } : {}),
    ...(estimate ? { estimate: true } : {}),
  };
}

/**
 * A body's fields from its curated sentences. The nose is the upper value in body radii: a radii quote as it is; a km quote
 * divided by the field's model radius when the field is a dipole (the fact sheet's cited reference radius), else the body's
 * cited equatorial radius.
 */
function convertFields(c: CuratedFields | undefined, magnetosphere: Magnetosphere, equatorialRadiusKm: number): Fields {
  const m = c?.magnetopause;
  const radiusKm = magnetosphere.kind === 'dipole' ? magnetosphere.referenceRadiusKm.value : equatorialRadiusKm;
  const upper = m ? (m.to ?? m.from) : 0;
  return {
    magnetopause: m ? { from: m.from, to: m.to ?? null, unit: m.unit, noseRadii: m.unit === 'radii' ? upper : round(upper / radiusKm), sourceId: m.sourceId } : null,
    aurora: c?.aurora ? { text: c.aurora.quote, sourceId: c.aurora.sourceId } : null,
    auroraLatitude: c?.auroraLatitude ? { from: c.auroraLatitude.from, to: c.auroraLatitude.to ?? null, sourceId: c.auroraLatitude.sourceId } : null,
    note: c?.note ? { text: c.note.quote, sourceId: c.note.sourceId } : null,
  };
}

function convertDiscovery(d: NonNullable<MissionsFile['bodies'][string]>['discovery']): Discovery | null {
  if (!d) return null;
  if (d.kind === 'reported') return { kind: 'reported', text: d.quote, sourceId: d.sourceId };
  if (d.kind === 'antiquity') return { kind: 'antiquity', sourceId: d.sourceId };
  return { kind: 'discovered', by: d.by, date: d.date, method: d.method, sourceId: d.sourceId };
}

/** Rewrite every source id in `value` (keys "sourceId" and "*SourceId") through `alias`. */
function aliasSourceIds<T>(value: T, alias: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map((v) => aliasSourceIds(v, alias)) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, (k === 'sourceId' || k.endsWith('SourceId')) && typeof v === 'string' ? (alias.get(v) ?? v) : aliasSourceIds(v, alias)]),
    ) as T;
  }
  return value;
}

/**
 * One curated landmark as a details landmark, or the error message. A Gazetteer body takes everything but the sentence from the
 * Gazetteer, by name. Any other body takes the position from a names-database record or from the numbers its quote states.
 */
function convertLandmark(
  c: CuratedLandmark,
  rows: Array<Record<string, string>> | null,
  gazetteerSourceId: string,
  earthPositions: DetailsInputs['earthPositions'],
  p: string,
): Landmark | string {
  const quote = { text: c.quote, sourceId: c.sourceId };
  let id = featureId(c.name);
  if (rows) {
    if (hasOwnPosition(c)) return `${p}: landmark ${c.name} is on a Gazetteer body and must not carry its own position`;
    const f = findFeature(rows, c.name);
    if (!f) return `${p}: landmark ${c.name} is not an approved Gazetteer feature`;
    id = f.id; // the Gazetteer row's own id, so a landmark and its features row can never differ
    return {
      id, name: c.name, type: f.type, latDeg: f.latDeg, lonDegE: f.lonDegE, diameterKm: f.diameterKm,
      origin: f.origin || null, approvedYear: f.approvedYear,
      position: { kind: 'gazetteer', sourceId: gazetteerSourceId, text: null }, sizeSourceId: f.diameterKm === null ? null : gazetteerSourceId, quote,
    };
  }
  if (!hasOwnPosition(c)) return `${p}: landmark ${c.name} needs a type and a position (this body has no Gazetteer)`;
  const pos = c.position;
  let type = c.type ?? '';
  let at: { latDeg: number; lonDegE: number; kind: 'names-database' | 'quoted'; sourceId: string; text: string };
  if (pos.kind === 'names-database') {
    const key = namesRecordKey(pos);
    const rec = earthPositions.get(key);
    if (!rec) return `${p}: landmark ${c.name}: names-database record ${key} is not in the fetched positions`;
    // A landmark matched by a variant name says which record name the point belongs to.
    const text = rec.name === c.name ? rec.text : `${rec.text} (${namesDatabaseLabel(pos.database)} name: ${rec.name})`;
    // The type is the record's own feature class; an empty class is an error, never the curated word.
    if (!rec.featureClass) return `${p}: landmark ${c.name}: names-database record ${key} has no feature class`;
    type = rec.featureClass;
    at = { latDeg: rec.latDeg, lonDegE: rec.lonDegE, kind: pos.kind, sourceId: rec.source.id, text };
  } else {
    const stated = parseStatedPosition(pos.quote);
    if (!stated) return `${p}: landmark ${c.name}: no position stated in its quote`;
    at = { latDeg: pos.latDeg, lonDegE: pos.lonDegE, kind: pos.kind, sourceId: pos.sourceId, text: stated.text };
  }
  return {
    id, name: c.name, type, latDeg: at.latDeg, lonDegE: at.lonDegE,
    diameterKm: c.size?.km ?? null, origin: null, approvedYear: null,
    position: { kind: at.kind, sourceId: at.sourceId, text: at.text }, sizeSourceId: c.size?.sourceId ?? null, quote,
  };
}

export function buildDetails(inputs: DetailsInputs, generatedAt: string): { details: BodyDetails[]; sources: Source[]; errors: string[] } {
  const errors: string[] = [];

  const pages = new Map<string, string>();
  for (const [id, page] of inputs.curatedPages) pages.set(id, pageText(page.text));
  errors.push(...verifyInteriors(inputs.interiors, pages).map((e) => `interiors.json: ${e}`));
  errors.push(...verifyMissions(inputs.missions, pages).map((e) => `missions.json: ${e}`));
  errors.push(...verifyFields(inputs.fields, pages).map((e) => `fields.json: ${e}`));
  const catalogueIds = new Set(inputs.bodies.map((b) => b.id));
  for (const id of Object.keys(inputs.fields.bodies)) {
    if (!catalogueIds.has(id)) errors.push(`fields.json: ${id} is not a body in the catalogue`);
  }
  const records = new Map([...inputs.earthPositions].map(([k, r]) => [k, {
    name: r.name, variants: r.variants, sourceUrl: r.source.url, featureClass: r.featureClass, ...(r.territory !== undefined ? { territory: r.territory } : {}),
  }]));
  errors.push(...verifyLandmarks(inputs.landmarks, pages, records).map((e) => `landmarks.json: ${e}`));

  const candidates = new Map<string, Source>();
  const addSource = (spec: SourceSpec, retrievedAt: string) => {
    // The catalogue build already registered this very page (the Mars sheet holds the Martian moons' rows).
    if (inputs.existingSourceIds.has(spec.id) && inputs.existingSourceUrls?.get(spec.url) === spec.id) return;
    if (inputs.existingSourceIds.has(spec.id)) { errors.push(`sources: new source id "${spec.id}" collides with an existing source`); return; }
    const prev = candidates.get(spec.id);
    const next = toSource(spec, retrievedAt);
    if (prev && JSON.stringify(prev) !== JSON.stringify(next)) { errors.push(`sources: source id "${spec.id}" defined twice with different content`); return; }
    candidates.set(spec.id, next);
  };

  const details: BodyDetails[] = [];
  const radii = new Map<string, number>();
  for (const body of inputs.bodies) {
    const id = body.id;
    const p = `details/${id}.json`;
    const info = detailsSheet(id);
    if (!info) { errors.push(`${p}: no fact sheet for this body`); continue; }
    const isSun = info.kind === 'sun';
    const isMoon = info.kind === 'earth-moon';
    const usesQuotes = info.kind === 'satellite' || info.kind === 'catalogue';
    const sheet = isSun ? inputs.sunSheet : isMoon ? inputs.moonSheet : usesQuotes ? null : inputs.planetSheets[info.sheet as (typeof PLANET_SHEET_IDS)[number]];
    const text = sheet ? sheetText(sheet.text) : '';
    const sheetSourceId = info.sourceId;
    // Use the cited catalogue radius when there is no separate planetary radius row.
    const catalogueRadius = (): { value: number; sourceId: string } => {
      const mean = body.facts.meanRadiusKm;
      return typeof mean?.value === 'number' ? { value: mean.value, sourceId: mean.sourceId } : { value: body.shape.equatorialRadiusKm, sourceId: body.shape.sourceId };
    };
    const radius = !sheet || isSun || isMoon
      ? catalogueRadius()
      : (() => { try { return { value: parseMeanRadiusKm(text), sourceId: sheetSourceId }; } catch (e) { inputs.log?.(`WARN ${id}: mean radius not parsed from the sheet (${e instanceof Error ? e.message : String(e)}); using the catalogue radius`); return catalogueRadius(); } })();
    const radiusKm = radius.value;
    radii.set(id, radiusKm);
    const curated = inputs.interiors.bodies[id];
    const interior = curated && curated.layers.length > 0 ? { radiusKm: radius, layers: curated.layers.map((l) => convertLayer(l, radiusKm)) } : null;
    // The Sun and Moon sheets are registered by the catalogue build; the planet sheets are registered here.
    if (info.kind === 'planet') addSource(planetSheetSpec(id, body.name), sheet!.retrievedAt);
    // For bodies without an atmospheric composition table, keep the source's wording.
    // Its note is the quoted sentence; the gases are not split out, since the sentence carries no table of them.
    const atmosphere = usesQuotes
      ? (curated?.atmosphere ? { basis: 'quoted', kind: curated.atmosphere.kind, major: [], minor: [], note: { text: curated.atmosphere.quote, sourceId: curated.atmosphere.sourceId } } : null)
      : isMoon
        ? parseMoonExosphere(sheet!.text, sheetSourceId)
        : parseComposition(text, isSun ? SUN_COMPOSITION_HEADING : PLANET_ATMOSPHERE_HEADING, sheetSourceId);

    // The planets and the Sun take these from their fact sheets: a curated sentence there would be silently ignored.
    if (!isMoon && !usesQuotes && curated?.magneticField) errors.push(`interiors.json: ${id} magneticField is redundant because this body takes its field from its fact sheet`);
    if (!usesQuotes && curated?.atmosphere) errors.push(`interiors.json: ${id} atmosphere is redundant because this body takes its atmosphere from its fact sheet`);
    let magnetosphere: Magnetosphere | null = null;
    const field = body.facts.hasGlobalMagneticField;
    if (info.kind === 'planet') magnetosphere = parseMagnetosphere(text, sheetSourceId);
    if ((isMoon || usesQuotes) && curated?.magneticField) magnetosphere = { kind: 'other', note: { text: curated.magneticField.text, sourceId: curated.magneticField.sourceId } };
    if (!magnetosphere && field && field.value === false) magnetosphere = { kind: 'none', sourceId: field.sourceId };
    if (!magnetosphere && isSun) magnetosphere = parseSunField(text, sheetSourceId);
    // Preserve the distinction between an unstated field and a measured absence.
    if (!magnetosphere && usesQuotes) magnetosphere = { kind: 'unstated' };
    if (!magnetosphere) { errors.push(`${p}: no magnetosphere source`); continue; }

    const m = inputs.missions.bodies[id];
    const missions: Mission[] = (m?.missions ?? [])
      .map(({ quotes: _q, ...rest }) => rest)
      .sort((a, b) => a.launchDate.localeCompare(b.launchDate) || a.name.localeCompare(b.name));

    let features: BodyDetails['features'] = null;
    let gazetteerRows: Array<Record<string, string>> | null = null;
    let gazetteerSourceId = '';
    if (id in GAZETTEER_TARGETS) {
      const key = id as keyof typeof GAZETTEER_TARGETS;
      const g = inputs.gazetteer[key];
      if (!g) errors.push(`${p}: no Gazetteer data`);
      else {
        const spec = gazetteerSpec(key, body.name);
        addSource(spec, g.retrievedAt);
        try {
          features = selectFeatures(g.rows, spec.id, 200, GAZETTEER_TARGETS[key]);
          gazetteerRows = g.rows;
          gazetteerSourceId = spec.id;
        } catch (e) {
          errors.push(`${p}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }

    const landmarks: Landmark[] = [];
    // Each names database is one source; records from files fetched on different days register it with the latest day.
    const namesSources = new Map<string, EarthRecord>();
    for (const c of inputs.landmarks.bodies[id] ?? []) {
      const l = convertLandmark(c, gazetteerRows, gazetteerSourceId, inputs.earthPositions, p);
      if (typeof l === 'string') errors.push(l);
      else landmarks.push(l);
      const rec = hasOwnPosition(c) && c.position.kind === 'names-database' ? inputs.earthPositions.get(namesRecordKey(c.position)) : undefined;
      if (rec && (namesSources.get(rec.source.id)?.retrievedAt ?? '') < rec.retrievedAt) namesSources.set(rec.source.id, rec);
    }
    for (const r of namesSources.values()) addSource(r.source, r.retrievedAt);
    const featureTypes: Record<string, FeatureTypeMeaning> = {};
    for (const type of new Set([...(features?.items ?? []), ...landmarks].map((x) => x.type))) {
      const t = inputs.landmarks.types[type];
      if (t) featureTypes[type] = { meaning: t.meaning, sourceId: t.sourceId };
    }

    details.push({ schemaVersion: 1, bodyId: id, generatedAt, interior, atmosphere, magnetosphere, fields: convertFields(inputs.fields.bodies[id], magnetosphere, body.shape.equatorialRadiusKm), missions, discovery: convertDiscovery(m?.discovery ?? null), features, landmarks, featureTypes });
  }

  // A curated source for a page that is already registered (in the catalogue, or as a fact sheet above) is an alias of it:
  // the page is listed once, and the details point at the registered id.
  const registeredByUrl = new Map<string, string>(inputs.existingSourceUrls ?? []);
  for (const c of candidates.values()) if (!registeredByUrl.has(c.url)) registeredByUrl.set(c.url, c.id);
  const alias = new Map<string, string>();
  const curatedSources: CuratedSource[] = [...inputs.interiors.sources, ...inputs.missions.sources, ...inputs.landmarks.sources, ...inputs.fields.sources];
  for (const s of curatedSources) {
    const registered = registeredByUrl.get(s.url);
    if (registered !== undefined && registered !== s.id) { alias.set(s.id, registered); continue; }
    const page = inputs.curatedPages.get(s.id);
    // Only the five Source fields are registered; kind, doi, journal and quoteUrl stay in the curated file.
    addSource({ id: s.id, title: s.title, publisher: s.publisher, url: s.url, license: s.license }, page?.retrievedAt ?? '');
    registeredByUrl.set(s.url, s.id);
  }
  for (let i = 0; i < details.length; i++) details[i] = aliasSourceIds(details[i]!, alias);

  // Keep only sources a details file references.
  const referenced = new Set(details.flatMap((d) => collectSourceIds(d).map((r) => r.sourceId)));
  const sources = [...candidates.values()].filter((s) => referenced.has(s.id));
  const known = new Set([...inputs.existingSourceIds, ...sources.map((s) => s.id)]);

  for (const s of sources) if (!s.retrievedAt) errors.push(`sources: no fetched page for "${s.id}"`);

  for (const d of details) {
    const parsed = BodyDetailsSchema.safeParse(d);
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((i) => `details/${d.bodyId}.json: ${i.path.map(String).join('.') || '(root)'}: ${i.message}`));
      continue;
    }
    errors.push(...checkDetails(d, { radiusKm: radii.get(d.bodyId)!, knownSources: known }));
  }
  return { details, sources, errors };
}
