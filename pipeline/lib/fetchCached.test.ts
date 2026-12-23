import { mkdtemp, readdir, unlink, writeFile } from 'node:fs/promises';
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

  it('resumes a three-chunk download with exactly one request per missing chunk', async () => {
    const rawDir = await tempDir();
    const fetchImpl = vi.fn(okFetch('chunk'));
    const run = async () => {
      for (const name of ['first', 'second', 'third']) {
        await fetchCached(`https://example.org/${name}`, name, { offline: false, rawDir, fetchImpl, cacheFirst: true });
      }
    };
    await run();
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    fetchImpl.mockClear();
    await run();
    expect(fetchImpl).toHaveBeenCalledTimes(0);
    await unlink(path.join(rawDir, 'second.current.json'));
    await run();
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual(['https://example.org/second']);
  });

  it('refetches and replaces a chunk from a different URL', async () => {
    const rawDir = await tempDir();
    const fetchImpl = vi.fn(okFetch('new data'));
    const options = { offline: false, cacheFirst: true, rawDir, fetchImpl };
    await fetchCached('https://example.org/old', 'chunk', { ...options, fetchImpl: okFetch('old data') });
    expect((await fetchCached('https://example.org/new', 'chunk', options)).fromCache).toBe(false);
    expect(await fetchCached('https://example.org/new', 'chunk', options)).toMatchObject({ text: 'new data', fromCache: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('validates both new and cached answers before use', async () => {
    const rawDir = await tempDir();
    const url = 'https://example.org/validate';
    const fetchImpl = vi.fn(okFetch('complete')).mockResolvedValueOnce(new Response('short'));
    const options = { rawDir, offline: false, cacheFirst: true, fetchImpl, accept: (text: string) => text === 'complete' ? null : 'short answer' };
    await expect(fetchCached(url, 'chunk', options)).rejects.toThrow(/short answer/);
    expect(await readdir(rawDir)).toEqual([]);
    await fetchCached(url, 'chunk', { ...options, fetchImpl: okFetch('previously cached error'), accept: undefined });
    await expect(fetchCached(url, 'chunk', { ...options, offline: true })).rejects.toThrow(/short answer/);
    expect((await fetchCached(url, 'chunk', options)).text).toBe('complete');
    expect((await fetchCached(url, 'chunk', options)).fromCache).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('waits as requested by the server and then follows the retry schedule', async () => {
    const fetchImpl = vi.fn(okFetch('complete'))
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '2' } }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    const sleep = vi.fn(async (_ms: number) => {});
    const options = { offline: false, rawDir: await tempDir(), fetchImpl, retry: { delaysMs: [5000, 10000], sleep } };
    expect((await fetchCached('https://example.org/retry', 'chunk', options)).text).toBe('complete');
    expect(sleep.mock.calls).toEqual([[2000], [10000]]);
  });

  it('caps Retry-After and stops on the final 503', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 503, headers: { 'Retry-After': '999' } }));
    const sleep = vi.fn(async (_ms: number) => {});
    const url = 'https://example.org/retry';
    const options = { offline: false, rawDir: await tempDir(), fetchImpl, retry: { delaysMs: [5, 10, 20, 40, 80, 160], sleep } };
    await expect(fetchCached(url, 'chunk', options)).rejects.toThrow(`HTTP 503 for ${url} after 6 retries`);
    expect(sleep.mock.calls).toEqual(Array.from({ length: 6 }, () => [300000]));
    expect(fetchImpl).toHaveBeenCalledTimes(7);
  });

  it('retries a network failure and a timed-out body, then stops on a permanent HTTP error', async () => {
    const fetchImpl = vi.fn(okFetch('unused'))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(new Response(new ReadableStream({ start(controller) { controller.error(new DOMException('timeout', 'TimeoutError')); } })))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    const sleep = vi.fn(async (_ms: number) => {});
    const options = { offline: false, rawDir: await tempDir(), fetchImpl, retry: { delaysMs: [5, 10, 20], sleep } };
    await expect(fetchCached('https://example.org/retry', 'chunk', options)).rejects.toThrow(/HTTP 404/);
    expect(sleep.mock.calls).toEqual([[5], [10]]);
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
