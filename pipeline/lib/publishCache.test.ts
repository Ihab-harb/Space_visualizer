import { createHash } from 'node:crypto';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { publishCache, readCacheEntry } from './publishCache';

vi.mock('node:fs/promises', async importOriginal => {
  const fs = await importOriginal<typeof import('node:fs/promises')>();
  return { ...fs, rename: vi.fn(fs.rename) };
});

it('retries a temporary lock on the pointer without removing the previous generation', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ssv-pointer-'));
  const file = path.join(root, 'map.tif');
  const pointer = file + '.current.json';
  const publish = async (text: string) => {
    const body = path.join(root, text);
    await writeFile(body, text);
    return publishCache(file, body, body + '.meta', { url: text, retrievedAt: '2026-12-15' },
      createHash('sha256').update(text).digest('hex'));
  };
  try {
    const old = await publish('old');
    const original = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');
    let attempts = 0;
    vi.mocked(rename).mockImplementation(async (from, to) => {
      if (to === pointer) {
        expect((await readCacheEntry(file))?.body).toBe(old);
        if (++attempts === 1) throw Object.assign(new Error('locked'), { code: 'EPERM' });
      }
      return original.rename(from, to);
    });
    const current = await publish('new');
    expect(attempts).toBe(2);
    expect((await readCacheEntry(file))?.body).toBe(current);
  } finally {
    vi.mocked(rename).mockReset();
    await rm(root, { recursive: true, force: true });
  }
});
