import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MISSION_OUTCOMES, MISSION_TYPES } from '../../src/core/details/schema';
import { readCacheEntry } from '../lib/publishCache';
import { normaliseQuote, pageText, verifyMissions, type MissionsFile } from '../sources/quotedReference';
import { DWARF_SYSTEM_IDS } from '../build/dwarfOrbits';
import { MOON_SPECS } from '../build/moonSpecs';

const file = JSON.parse(readFileSync('pipeline/reference/missions.json', 'utf8')) as MissionsFile;

const PLANETS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const MOONS = MOON_SPECS.map((m) => m.id);
const BODIES = [...PLANETS, ...MOONS, ...DWARF_SYSTEM_IDS];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const RAW_DIR = 'pipeline/raw';

describe('curated missions', () => {
  it('covers the published catalogue, and nothing else', () => {
    expect(Object.keys(file.bodies).sort()).toEqual([...BODIES].sort());
  });
  it('uses schema types and outcomes, ISO dates in order, and unique kebab-case ids', () => {
    for (const [body, { missions }] of Object.entries(file.bodies)) {
      const ids = new Set<string>();
      for (const m of missions) {
        const where = `${body}/${m.id}`;
        expect(m.id, where).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(ids.has(m.id), `${where} duplicated`).toBe(false);
        ids.add(m.id);
        expect(MISSION_TYPES as readonly string[], where).toContain(m.type);
        expect(MISSION_OUTCOMES as readonly string[], where).toContain(m.outcome);
        expect(m.launchDate, where).toMatch(ISO);
        if (m.arrivalDate !== null) {
          expect(m.arrivalDate, where).toMatch(ISO);
          expect(m.launchDate <= m.arrivalDate, `${where} launch after arrival`).toBe(true);
        }
        if (m.endDate !== null) {
          expect(m.endDate, where).toMatch(ISO);
          expect(m.launchDate <= m.endDate, `${where} launch after end`).toBe(true);
          if (m.arrivalDate !== null) expect(m.arrivalDate <= m.endDate, `${where} arrival after end`).toBe(true);
        }
      }
    }
  });
  it('gives every planet but the Earth and the Sun a discovery entry of the right kind', () => {
    for (const id of ['mercury', 'venus', 'mars', 'jupiter', 'saturn']) expect(file.bodies[id]!.discovery?.kind, id).toBe('antiquity');
    expect(file.bodies['uranus']!.discovery?.kind).toBe('discovered');
    expect(file.bodies['neptune']!.discovery?.kind).toBe('discovered');
    expect(file.bodies['earth']!.discovery).toBeNull();
    expect(file.bodies['sun']!.discovery).toBeNull();
  });
  it('gives the Moon an antiquity entry and every major moon a dated discovery', () => {
    expect(file.bodies['moon']!.discovery?.kind).toBe('antiquity');
    for (const id of MOONS) expect(file.bodies[id]?.discovery?.kind, id).toBe('discovered');
  });
  it('keeps partial or disputed discovery accounts in the wording of the source', () => {
    for (const id of DWARF_SYSTEM_IDS) {
      const reported = id === 'makemake' || id === 'haumea';
      expect(file.bodies[id]?.discovery?.kind, id).toBe(reported ? 'reported' : 'discovered');
    }
  });
  it('lists a mission under a moon only when one of its quotes names that moon (Call 13)', () => {
    for (const spec of [...MOON_SPECS, { id: 'charon', name: 'Charon' }]) {
      const name = new RegExp(`\\b${spec.name}\\b`, 'i');
      for (const m of file.bodies[spec.id]?.missions ?? []) {
        expect(m.quotes.some((q) => name.test(normaliseQuote(q))), `${spec.id}/${m.id} names ${spec.name}`).toBe(true);
      }
    }
  });
  it('passes the quote and date checks against the cached pages', async () => {
    if (!existsSync(RAW_DIR)) return; // CI without the cache: run.ts performs the same check at build time
    const pages = new Map<string, string>();
    for (const s of file.sources) {
      const cached = path.join(RAW_DIR, `ref-${s.id}.html`);
      const entry = await readCacheEntry(cached);
      expect(entry, `page cache missing: ${cached}`).not.toBeNull();
      pages.set(s.id, pageText(await readFile(entry!.body, 'utf8')));
    }
    expect(pages.size).toBeGreaterThan(0);
    expect(verifyMissions(file, pages)).toEqual([]);
  });
});
