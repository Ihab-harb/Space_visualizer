import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCacheEntry } from '../lib/publishCache';
import { pageText, verifyInteriors, type InteriorsFile } from '../sources/quotedReference';
import { MOON_SPECS } from '../build/moonSpecs';

const file = JSON.parse(readFileSync('pipeline/reference/interiors.json', 'utf8')) as InteriorsFile;
const PLANETS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const MOONS = MOON_SPECS.map((m) => m.id);

describe('curated interiors', () => {
  it('covers the Sun, the Moon, the eight planets and the major moons, or lists the omission', () => {
    const ids = Object.keys(file.bodies);
    for (const id of ids) expect([...PLANETS, ...MOONS]).toContain(id);
    expect(ids).toEqual(expect.arrayContaining(['sun', 'mercury', 'earth', 'moon', 'mars'])); // the other five have no official numeric source: interior null
  });
  it('gives a quoted atmosphere to the moons whose official pages state one, and to no other body', () => {
    const withAtmosphere = Object.entries(file.bodies).filter(([, b]) => b.atmosphere).map(([id]) => id).sort();
    expect(withAtmosphere).toEqual(['callisto', 'europa', 'ganymede', 'io', 'titan', 'triton']);
    expect(file.bodies.callisto?.atmosphere?.kind).toBe('exosphere');
  });
  it('keeps field sentences to the Moon (M3.1) and, among the major moons, to Ganymede, Europa and Callisto (Call 13 ruling)', () => {
    const withField = Object.entries(file.bodies).filter(([, b]) => b.magneticField).map(([id]) => id).sort();
    expect(withField).toEqual(['callisto', 'europa', 'ganymede', 'moon']);
  });
  it('passes the quote, kilometre and percent checks against the cached pages', async () => {
    const pages = new Map<string, string>();
    for (const s of file.sources) {
      const cached = path.join('pipeline/raw', `ref-${s.id}.html`);
      const entry = await readCacheEntry(cached);
      if (entry) pages.set(s.id, pageText(await readFile(entry.body, 'utf8')));
    }
    if (pages.size === 0) return; // CI without the cache: run.ts performs the same check at build time
    expect(verifyInteriors(file, pages)).toEqual([]);
  });
});
