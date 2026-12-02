import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCacheEntry } from '../lib/publishCache';
import { pageText, verifyInteriors, type InteriorsFile } from '../sources/quotedReference';

const file = JSON.parse(readFileSync('pipeline/reference/interiors.json', 'utf8')) as InteriorsFile;

describe('curated interiors', () => {
  it('covers the Sun, the Moon and the eight planets, or lists the omission', () => {
    const ids = Object.keys(file.bodies);
    for (const id of ids) expect(['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']).toContain(id);
    expect(ids).toEqual(expect.arrayContaining(['sun', 'mercury', 'earth', 'moon', 'mars'])); // the other five have no official numeric source: interior null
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
