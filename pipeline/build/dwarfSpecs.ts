import type { Body, EphemerisTable, ImageryFile, Source } from '../../src/core/catalog/schema';
import { fetchCached, type FetchedText, type FetchOptions } from '../lib/fetchCached';
import type { EphemerisCheck } from '../lib/tableCheck';
import { asteroidFacts, checkedDescription, outerFacts, parseGravityConstant, plutoFacts } from '../sources/dwarfFacts';
import { radiiFor, rotationModelFor } from '../sources/naifPck';
import { nasaScienceSpec, planetSheetSpec, SOURCE_SPECS, toSource } from '../sources/registry';
import { dwarfOrbit, dwarfSolutionSources, DWARF_SYSTEM_IDS, type DwarfSystemId } from './dwarfOrbits';

const nasa = 'https://science.nasa.gov/';
const dwarf = nasa + 'dwarf-planets/';

/** NAIF kernel identifiers for the shapes and GM. Colours are illustrative. */
export const DWARF_SPECS = {
  pluto:    { name: 'Pluto',    naifId: 999,      color: '#d3a783', url: dwarf + 'pluto/' },
  charon:   { name: 'Charon',   naifId: 901,      color: '#a4a2a0', url: dwarf + 'pluto/moons/charon/' },
  ceres:    { name: 'Ceres',    naifId: 2000001,  color: '#9a958d', url: dwarf + 'ceres/' },
  vesta:    { name: 'Vesta',    naifId: 2000004,  color: '#b7a891', url: nasa + 'solar-system/asteroids/4-vesta/' },
  eris:     { name: 'Eris',     naifId: 20136199, color: '#cfdae5', url: dwarf + 'eris/' },
  makemake: { name: 'Makemake', naifId: 20136472, color: '#c58d73', url: dwarf + 'makemake/' },
  haumea:   { name: 'Haumea',   naifId: 20136108, color: '#c7ccd5', url: dwarf + 'haumea/' },
} satisfies Record<DwarfSystemId, { name: string; naifId: number; color: string; url: string }>;

const plutoSheet = planetSheetSpec('pluto', 'Pluto');
const asteroidSheet = planetSheetSpec('asteroid', 'Asteroid');
const parameters = SOURCE_SPECS.jplAstroParameters;

export function dwarfFactSheet(id: DwarfSystemId) {
  if (id === 'pluto' || id === 'charon') return { sheet: 'pluto', sourceId: plutoSheet.id };
  if (id === 'ceres' || id === 'vesta') return { sheet: 'asteroid', sourceId: asteroidSheet.id };
  const { name, url } = DWARF_SPECS[id];
  return { sheet: id, sourceId: nasaScienceSpec(id, name, url).id };
}

export interface DwarfPages {
  pluto: FetchedText;
  asteroid: FetchedText;
  parameters: FetchedText;
  descriptions: Record<DwarfSystemId, FetchedText>;
}

export async function fetchDwarfPages(options: FetchOptions): Promise<DwarfPages> {
  const pluto = await fetchCached(plutoSheet.url, 'nssdca-pluto-fact.html', options);
  const asteroid = await fetchCached(asteroidSheet.url, 'nssdca-asteroid-fact.html', options);
  const constants = await fetchCached(parameters.url, 'jpl-astro-par.html', options);
  const descriptions = {} as DwarfPages['descriptions'];
  for (const id of DWARF_SYSTEM_IDS) {
    descriptions[id] = await fetchCached(DWARF_SPECS[id].url, `nasa-science-${id}.html`, options);
  }
  return { pluto, asteroid, parameters: constants, descriptions };
}

interface DwarfInputs {
  pages: DwarfPages;
  pck: Map<string, number[]>;
  gm: ReadonlyMap<number, number>;
  tables: ReadonlyMap<string, EphemerisTable>;
  checks: ReadonlyMap<string, EphemerisCheck>;
  imagery?: ImageryFile;
}

/** Additional catalogue records. The caller supplies the shared NAIF and Horizons sources. */
export function buildDwarfBodies({ pages, pck, gm, tables, checks, imagery }: DwarfInputs): { bodies: Body[]; sources: Source[] } {
  const sheets = { ...plutoFacts(pages.pluto.text), ...asteroidFacts(pages.asteroid.text) };
  const gravity = parseGravityConstant(pages.parameters.text);
  const sources = [
    toSource(plutoSheet, pages.pluto.retrievedAt), toSource(asteroidSheet, pages.asteroid.retrievedAt),
    toSource(parameters, pages.parameters.retrievedAt), ...dwarfSolutionSources(checks),
  ];
  const bodies = DWARF_SYSTEM_IDS.map((id): Body => {
    const { naifId, name, color, url } = DWARF_SPECS[id];
    const page = pages.descriptions[id];
    const science = nasaScienceSpec(id, name, url);
    sources.push(toSource(science, page.retrievedAt));
    const file = tables.get(id), check = checks.get(id);
    if (!file || !check) throw new Error(id + ': missing ephemeris or check');
    let facts: Body['facts'];
    let shape: Body['shape'];
    let rotation: Body['rotation'] = null;
    if (id === 'eris' || id === 'makemake' || id === 'haumea') {
      const outer = outerFacts(id, page.text);
      facts = outer.facts;
      const radius = outer.diameterKm / 2;
      shape = { equatorialRadiusKm: radius, polarRadiusKm: radius, sourceId: science.id };
      if (id !== 'makemake') {
        const mu = gm.get(naifId);
        if (!mu || mu <= 0) throw new Error(`Missing BODY${naifId}_GM for ${name}`);
        facts.massKg = {
          value: Number((mu * 1e9 / gravity).toPrecision(4)),
          sourceId: SOURCE_SPECS.naifGm.id, conversionSourceId: parameters.id,
          note: 'Estimated from the DE440 gravitational parameter divided by the gravitational constant.',
        };
      }
    } else {
      facts = sheets[id];
      const sourceId = SOURCE_SPECS.naifPck.id;
      rotation = { sourceId, ...rotationModelFor(pck, naifId) };
      shape = { ...radiiFor(pck, naifId), sourceId };
      const [a, b, c] = pck.get(`BODY${naifId}_RADII`)!;
      if (a !== b) shape.triaxialRadiiKm = [a!, b!, c!];
    }
    return {
      id, name, naifId, regionId: 'solar-system',
      parentId: id === 'charon' ? 'pluto' : 'sun',
      category: id === 'charon' ? 'moon' : id === 'vesta' ? 'asteroid' : 'dwarf-planet',
      facts, shape, rotation, orbit: dwarfOrbit(id, file, check, gm),
      description: checkedDescription(id, page.text),
      imagery: imagery?.bodies[id] ?? null,
      render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 0, bandFlow: false },
      display: { color, note: 'illustrative' },
    };
  });
  return { bodies, sources };
}
