import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { cacheMatches, fetchCached } from './fetchCached';

const okFetch = (text: string) => (async () => new Response(text, { status: 200 })) as unknown as typeof fetch;
const failFetch = (async () => {
  throw new Error('network down');
}) as unknown as typeof fetch;
const now = () => new Date('2026-10-04T10:00:00Z');
const tempDir = () => mkdtemp(path.join(os.tmpdir(), 'ssv-pipeline-'));

describe('fetchCached', () => {
  it('fetches, caches and stamps the retrieval date', async () => {
    const rawDir = await tempDir();
    const result = await fetchCached('https://example.org/a', 'a.html', { offline: false, rawDir, fetchImpl: okFetch('hello'), now });
    expect(result).toEqual({ text: 'hello', retrievedAt: '2026-10-04', fromCache: false });
    expect(await fetchCached('https://example.org/a', 'a.html', { offline: true, rawDir })).toMatchObject({ text: 'hello', fromCache: true });
  });

  it('falls back to the cached copy and logs a warning when the network fails', async () => {
    const rawDir = await tempDir();
    await fetchCached('https://example.org/a', 'a.html', { offline: false, rawDir, fetchImpl: okFetch('cached'), now });
    const log = vi.fn();
    const result = await fetchCached('https://example.org/a', 'a.html', { offline: false, rawDir, fetchImpl: failFetch, log });
    expect(result).toEqual({ text: 'cached', retrievedAt: '2026-10-04', fromCache: true });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('using cached copy'));
  });

  it('gives up on a request that never answers, and uses the cached copy', async () => {
    const rawDir = await tempDir();
    await fetchCached('https://example.org/slow', 'slow.html', { offline: false, rawDir, fetchImpl: okFetch('cached'), now });
    // A server that accepts the request and never answers: only the abort signal ends it.
    const hang = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))) as unknown as typeof fetch;
    const log = vi.fn();
    const result = await fetchCached('https://example.org/slow', 'slow.html', { offline: false, rawDir, fetchImpl: hang, log, timeoutMs: 20 });
    expect(result).toEqual({ text: 'cached', retrievedAt: '2026-10-04', fromCache: true });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('using cached copy'));
  });

  it('reuses the same body for identical online responses while refreshing the date', async () => {
    const rawDir = await tempDir();
    const url = 'https://example.org/repeat';
    await fetchCached(url, 'repeat.html', { offline: false, rawDir, fetchImpl: okFetch('same page'), now });
    const nextDay = () => new Date('2026-10-05T10:00:00Z');
    await fetchCached(url, 'repeat.html', { offline: false, rawDir, fetchImpl: okFetch('same page'), now: nextDay });
    expect(await fetchCached(url, 'repeat.html', { offline: true, rawDir })).toMatchObject({ retrievedAt: '2026-10-05' });
    expect(await readdir(path.join(rawDir, 'repeat.html.generations'))).toHaveLength(1);
  });

  it('treats an empty page as a failure and keeps the cached copy', async () => {
    const rawDir = await tempDir();
    await fetchCached('https://example.org/e', 'e.html', { offline: false, rawDir, fetchImpl: okFetch('good page'), now });
    const result = await fetchCached('https://example.org/e', 'e.html', { offline: false, rawDir, fetchImpl: okFetch(' \t\n '), log: vi.fn() });
    expect(result.text).toBe('good page');
    expect(await fetchCached('https://example.org/e', 'e.html', { offline: true, rawDir })).toMatchObject({ text: 'good page' });
  });

  it('throws when the network fails and nothing is cached', async () => {
    await expect(fetchCached('https://example.org/b', 'b.html', { offline: false, rawDir: await tempDir(), fetchImpl: failFetch })).rejects.toThrow(/no cached copy/);
  });

  it('treats HTTP errors as failures', async () => {
    const notFound = (async () => new Response('nope', { status: 404 })) as unknown as typeof fetch;
    await expect(fetchCached('https://example.org/c', 'c.html', { offline: false, rawDir: await tempDir(), fetchImpl: notFound })).rejects.toThrow(/HTTP 404/);
  });

  it('offline mode reads only the cache', async () => {
    await expect(fetchCached('https://example.org/d', 'd.html', { offline: true, rawDir: await tempDir() })).rejects.toThrow(/Offline mode/);
  });

  describe('cache URL check', () => {
    const seed = async () => {
      const rawDir = await tempDir();
      await writeFile(path.join(rawDir, 'x.html'), 'cached', 'utf8');
      await writeFile(path.join(rawDir, 'x.html.meta.json'), JSON.stringify({ url: 'https://a.example/x', retrievedAt: '2026-10-04' }), 'utf8');
      return rawDir;
    };
    const mismatch = /a\.example\/y.*a\.example\/x/;

    it('cacheMatches is true only for the same url', () => {
      expect(cacheMatches({ url: 'u' }, 'u')).toBe(true);
      expect(cacheMatches({ url: 'v' }, 'u')).toBe(false);
      expect(cacheMatches({}, 'u')).toBe(false);
    });

    it('offline rejects a cache fetched from another url', async () => {
      await expect(fetchCached('https://a.example/y', 'x.html', { offline: true, rawDir: await seed() })).rejects.toThrow(mismatch);
    });

    it('does not fall back to a cache from another url after a failed fetch', async () => {
      await expect(fetchCached('https://a.example/y', 'x.html', { offline: false, rawDir: await seed(), fetchImpl: failFetch })).rejects.toThrow(mismatch);
    });

    it('publishes a refreshed page with its new source URL', async () => {
      const rawDir = await seed();
      await fetchCached('https://a.example/y', 'x.html', { offline: false, rawDir, fetchImpl: okFetch('new page'), now });
      expect((await fetchCached('https://a.example/y', 'x.html', { offline: true, rawDir })).text).toBe('new page');
      await expect(fetchCached('https://a.example/x', 'x.html', { offline: true, rawDir })).rejects.toThrow(/fetched from https:\/\/a\.example\/y/);
    });

    it('still uses a cache from the same url, offline and as a fallback', async () => {
      const rawDir = await seed();
      expect((await fetchCached('https://a.example/x', 'x.html', { offline: true, rawDir })).text).toBe('cached');
      expect((await fetchCached('https://a.example/x', 'x.html', { offline: false, rawDir, fetchImpl: failFetch, log: vi.fn() })).text).toBe('cached');
    });
  });
});
