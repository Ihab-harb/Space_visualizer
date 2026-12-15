import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BodiesFileSchema, ChebyshevFileSchema, type Source } from '../../src/core/catalog/schema';
import { SearchIndexSchema, searchCatalog } from '../../src/core/catalog/search';
import { chebyshevRange } from '../../src/core/ephemeris/chebyshev';
import type { BodyDetails } from '../../src/core/details/schema';
import { DWARF_SYSTEM_IDS } from './dwarfOrbits';
import { SMALL_BODIES } from '../sources/smallBodies';
import { MOON_SPECS } from './moonSpecs';

const read = <T>(file: string): T => JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as T;
const sources = read<{ sources: Source[] }>('sources.json').sources;
const catalogue = BodiesFileSchema.parse(read('solar-system/bodies.json')).bodies;
// One details file for every catalogue body (carry-over row 255).
const details = catalogue.map((b) => read<BodyDetails>(`solar-system/details/${b.id}.json`));

describe('generated data', () => {
  it('has a details file for every catalogue body, named for it', () => {
    expect(catalogue.length).toBe(34);
    expect(details.map((d) => d.bodyId)).toEqual(catalogue.map((b) => b.id));
  });

  it('ships every Exhibit model at the path and SHA-256 in the catalogue', () => {
    for (const body of BodiesFileSchema.parse(read('solar-system/bodies.json')).bodies) {
      expect(body.exhibit, body.id).toBeDefined();
      const bytes = readFileSync('public/data/' + body.exhibit!.file);
      expect(createHash('sha256').update(bytes).digest('hex'), body.id).toBe(body.exhibit!.sha256);
    }
  });
  it('has no body with the id sky', () => {
    const { bodies } = read<{ bodies: Array<{ id: string }> }>('solar-system/bodies.json');
    expect(bodies.some((b) => b.id === 'sky')).toBe(false);
  });

  it('lists each page once in sources.json: no two sources share a URL', () => {
    const byUrl = new Map<string, string[]>();
    for (const s of sources) byUrl.set(s.url, [...(byUrl.get(s.url) ?? []), s.id]);
    expect([...byUrl].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });

  it('links the Gazetteer citations to web pages, not to the downloaded zip', () => {
    const gazetteer = sources.filter((s) => s.id.startsWith('usgs-gazetteer-'));
    expect(gazetteer.length).toBeGreaterThan(0);
    for (const s of gazetteer) {
      expect(s.url).toMatch(/^https:\/\/planetarynames\.wr\.usgs\.gov\//);
      expect(s.url).not.toMatch(/\.zip$/);
    }
  });

  it('lists missions in launch order and every details sourceId resolves', () => {
    const ids = new Set(sources.map((s) => s.id));
    for (const d of details) {
      const launches = d.missions.map((m) => m.launchDate);
      expect(launches, d.bodyId).toEqual([...launches].sort());
      for (const m of d.missions) expect(ids.has(m.sourceId), `${d.bodyId}/${m.id}`).toBe(true);
    }
  });

  it('keeps Apollo 8 out of the Earth missions and types the Sun orbiters from their pages', () => {
    expect(details.find((d) => d.bodyId === 'earth')!.missions.map((m) => m.id)).not.toContain('apollo-8');
    const sun = details.find((d) => d.bodyId === 'sun')!.missions;
    for (const id of ['parker-solar-probe', 'solar-orbiter']) expect(sun.find((m) => m.id === id)!.type).toBe('orbiter');
  });

  it('has the Moon as a satellite of Earth whose table range is the committed ephemeris file, and Earth carries a centre check', () => {
    const bodies = BodiesFileSchema.parse(read('solar-system/bodies.json')).bodies;
    const moon = bodies.find((b) => b.id === 'moon')!;
    if (moon.orbit.type !== 'satellite') throw new Error('Moon must be a satellite');
    const table = ChebyshevFileSchema.parse(read(`${moon.orbit.table.file}`));
    const range = chebyshevRange(table);
    expect([moon.orbit.table.validFromJdTdb, moon.orbit.table.validToJdTdb]).toEqual([range.fromJdTdb, range.toJdTdb]);
    expect(moon.orbit.table.horizonsCheck.maxDistanceErrorKm).toBeLessThanOrEqual(1);
    const earth = bodies.find((b) => b.id === 'earth')!;
    expect(earth.orbit.type === 'planet-approx' && earth.orbit.centreCheck?.sampleCount).toBeGreaterThan(0);
    expect(bodies.length).toBe(10 + MOON_SPECS.length + DWARF_SYSTEM_IDS.length + SMALL_BODIES.length);
  });
  it('gives every major moon at least one quoted landmark, unless it is listed with a reason', () => {
    for (const { id } of MOON_SPECS) {
      const d = details.find((x) => x.bodyId === id)!;
      if (id in NO_LANDMARK) expect(d.landmarks, `${id}: ${NO_LANDMARK[id]}`).toEqual([]);
      else expect(d.landmarks.length, `${id} has no landmark`).toBeGreaterThan(0);
    }
  });
  it('publishes all seven additions with discovery sources, encounters and searchable landmarks', () => {
    const index = SearchIndexSchema.parse(read('solar-system/search.json'));
    for (const id of DWARF_SYSTEM_IDS) {
      const group = id === 'vesta' ? 'Asteroids' : id === 'charon' ? 'Moons' : 'Dwarf planets';
      expect(searchCatalog(index, id)[0]).toMatchObject({ bodyId: id, group });
      const d = details.find(x => x.bodyId === id)!;
      expect(sources.some(s => s.id === d.discovery?.sourceId), id).toBe(true);
      const mission = ['pluto', 'charon'].includes(id) ? 'new-horizons' : ['ceres', 'vesta'].includes(id) ? 'dawn' : null;
      expect(d.missions.map(m => m.id), id).toEqual(mission ? [mission] : []);
      if (mission) {
        expect(d.features?.items.length, id).toBeGreaterThan(0);
        expect(d.landmarks.length, id).toBeGreaterThan(0);
      }
    }
    const pluto = catalogue.find(b => b.id === 'pluto')!;
    expect(pluto.orbit.type === 'table' && pluto.orbit.centreCheck?.sampleCount).toBe(6);
    expect(catalogue.find(b => b.id === 'vesta')?.category).toBe('asteroid');
  });
  it('publishes six corrected small bodies without duplicating Vesta', () => {
    const index = SearchIndexSchema.parse(read('solar-system/search.json'));
    expect(catalogue.filter(b => b.id === 'vesta')).toHaveLength(1);
    for (const spec of SMALL_BODIES) {
      const b = catalogue.find(x => x.id === spec.id);
      expect(b, spec.id).toBeDefined();
      expect(searchCatalog(index, spec.des)[0]?.bodyId).toBe(spec.id);
      if (b?.orbit.type !== 'table') throw Error(spec.id);
      expect(b.orbit.smallBody).toMatchObject({ group: spec.group, designation: spec.des });
      expect(b.shape.equatorialRadiusKm * 2).toBe(b.facts.diameterKm!.value);
      expect(b.exhibit?.illustrative).toBe(true);
      expect(b.orbit.table.horizonsCheck.maxDistanceErrorKm).toBeLessThanOrEqual(10);
    }
  });
  it('lists every landmark in the search index', () => {
    const { places } = read<{ places: Array<{ name: string; bodyId: string }> }>('solar-system/search.json');
    for (const d of details) for (const l of d.landmarks) expect(places.some((p) => p.bodyId === d.bodyId && p.name === l.name), `${d.bodyId}/${l.name}`).toBe(true);
  });
});

/** Moons with no landmark, each with the reason. */
const NO_LANDMARK: Record<string, string> = {
  triton: 'No official page found that names a Gazetteer feature of Triton in a sentence (searched NASA Science, JPL, Photojournal and the NSSDCA image pages).',
};

