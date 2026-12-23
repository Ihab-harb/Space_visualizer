import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pruneDetailsFiles } from './pruneDetails';

describe('pruneDetailsFiles', () => {
  it('removes the details files that are no longer built and returns their ids', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'sv-prune-'));
    try {
      await writeFile(path.join(dir, 'mars.json'), '{}');
      await writeFile(path.join(dir, 'pluto.json'), '{}');
      expect(await pruneDetailsFiles(dir, new Set(['mars']))).toEqual(['pluto']);
      expect(await readdir(dir)).toEqual(['mars.json']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
