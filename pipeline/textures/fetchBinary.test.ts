import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rmdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fetchBinaryCached } from './fetchBinary';

const tempDir = () => mkdtemp(path.join(os.tmpdir(), 'ssv-bin-'));
const now = () => new Date('2026-10-04T10:00:00Z');
const bytes = (n: number) => new Uint8Array(n).map((_, i) => i % 251);

function okFetch(body: Uint8Array, contentLength: number | null = body.length) {
  return vi.fn(async () =>
    new Response(body as BodyInit, { status: 200, headers: contentLength === null ? {} : { 'content-length': String(contentLength) } }),
  ) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

function brokenFetch() {
  return (async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes(1000));
        controller.error(new Error('connection reset'));
      },
    });
    return new Response(stream, { status: 200, headers: { 'content-length': '5000' } });
  }) as unknown as typeof fetch;
}

describe('fetchBinaryCached', () => {
  it('downloads to the cache with metadata', async () => {
    const rawDir = await tempDir();
    const result = await fetchBinaryCached('https://example.org/a.bin', 'a.bin', { offline: false, rawDir, fetchImpl: okFetch(bytes(4096)), now });
    expect(result).toMatchObject({ fromCache: false, bytes: 4096, retrievedAt: '2026-10-04' });
    expect((await readFile(result.path)).length).toBe(4096);
  });

  it('uses the cache without fetching again', async () => {
    const rawDir = await tempDir();
    await fetchBinaryCached('https://example.org/a.bin', 'a.bin', { offline: false, rawDir, fetchImpl: okFetch(bytes(10)), now });
    const second = okFetch(bytes(10));
    const result = await fetchBinaryCached('https://example.org/a.bin', 'a.bin', { offline: false, rawDir, fetchImpl: second });
    expect(result.fromCache).toBe(true);
    expect(second).not.toHaveBeenCalled();
  });

  it('leaves nothing behind when the stream fails part-way', async () => {
    const rawDir = await tempDir();
    await expect(fetchBinaryCached('https://example.org/b.bin', 'b.bin', { offline: false, rawDir, fetchImpl: brokenFetch() })).rejects.toThrow(/connection reset/);
    expect(await readdir(rawDir)).toEqual([]);
  });

  it('rejects a short download that does not match Content-Length', async () => {
    const rawDir = await tempDir();
    await expect(fetchBinaryCached('https://example.org/c.bin', 'c.bin', { offline: false, rawDir, fetchImpl: okFetch(bytes(100), 200) })).rejects.toThrow(/expected 200 bytes, got 100/);
    expect(existsSync(path.join(rawDir, 'c.bin'))).toBe(false);
    expect(existsSync(path.join(rawDir, 'c.bin.part'))).toBe(false);
  });

  it('offline mode requires a complete cached copy', async () => {
    await expect(fetchBinaryCached('https://example.org/d.bin', 'd.bin', { offline: true, rawDir: await tempDir() })).rejects.toThrow(/Offline mode: no complete cached copy/);
  });

  it('re-fetches when cached file size differs from meta.bytes', async () => {
    const rawDir = await tempDir();
    const file = path.join(rawDir, 'e.bin');
    const metaFile = `${file}.meta.json`;

    // Create cache with wrong size
    await writeFile(file, bytes(100));
    await writeFile(metaFile, JSON.stringify({ url: 'https://example.org/e.bin', retrievedAt: '2026-10-04', bytes: 50 }));

    // Should re-fetch because size mismatch
    const fetchFn = okFetch(bytes(100));
    const result = await fetchBinaryCached('https://example.org/e.bin', 'e.bin', { offline: false, rawDir, fetchImpl: fetchFn });

    expect(result.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalled();
  });

  it('re-fetches when cached file has no meta file', async () => {
    const rawDir = await tempDir();
    const file = path.join(rawDir, 'f.bin');

    // Create cache without meta file
    await writeFile(file, bytes(100));

    // Should re-fetch because no meta file
    const fetchFn = okFetch(bytes(100));
    const result = await fetchBinaryCached('https://example.org/f.bin', 'f.bin', { offline: false, rawDir, fetchImpl: fetchFn });

    expect(result.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalled();
  });

  it('re-fetches when meta file is corrupt', async () => {
    const rawDir = await tempDir();
    const file = path.join(rawDir, 'g.bin');
    const metaFile = `${file}.meta.json`;

    // Create cache with corrupt meta (truncated JSON)
    await writeFile(file, bytes(100));
    await writeFile(metaFile, '{"bytes":');

    // Should re-fetch because meta is corrupt
    const fetchFn = okFetch(bytes(100));
    const result = await fetchBinaryCached('https://example.org/g.bin', 'g.bin', { offline: false, rawDir, fetchImpl: fetchFn });

    expect(result.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalled();
  });

  it('throws not-cached error for corrupt meta in offline mode', async () => {
    const rawDir = await tempDir();
    const file = path.join(rawDir, 'h.bin');
    const metaFile = `${file}.meta.json`;

    // Create cache with corrupt meta (truncated JSON)
    await writeFile(file, bytes(100));
    await writeFile(metaFile, '{"bytes":');

    // Should throw "not cached" error because meta is corrupt
    await expect(fetchBinaryCached('https://example.org/h.bin', 'h.bin', { offline: true, rawDir })).rejects.toThrow(/Offline mode: no complete cached copy/);
  });

  describe('hardening', () => {
    const seed = async (url: string) => {
      const rawDir = await tempDir();
      await writeFile(path.join(rawDir, 'm.bin'), bytes(10));
      await writeFile(path.join(rawDir, 'm.bin.meta.json'), JSON.stringify({ url, retrievedAt: '2026-10-04', bytes: 10 }));
      return rawDir;
    };

    it('offline rejects a cache fetched from another url', async () => {
      const rawDir = await seed('https://example.org/old.bin');
      await expect(fetchBinaryCached('https://example.org/new.bin', 'm.bin', { offline: true, rawDir })).rejects.toThrow(/new\.bin.*old\.bin/);
    });

    it('online, a cache from another url is fetched again once', async () => {
      const rawDir = await seed('https://example.org/old.bin');
      const fetchFn = okFetch(bytes(20));
      const result = await fetchBinaryCached('https://example.org/new.bin', 'm.bin', { offline: false, rawDir, fetchImpl: fetchFn, now });
      expect(result).toMatchObject({ fromCache: false, bytes: 20 });
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    it('keeps old bytes with their source if a same-size replacement cannot save its metadata', async () => {
      const oldUrl = 'https://example.org/old.bin';
      const rawDir = await seed(oldUrl);
      const replacement = bytes(10).fill(255);
      await expect(fetchBinaryCached('https://example.org/new.bin', 'm.bin', {
        offline: false, rawDir, fetchImpl: okFetch(replacement), now: () => new Date(NaN),
      })).rejects.toThrow();
      const cached = await fetchBinaryCached(oldUrl, 'm.bin', { offline: true, rawDir });
      expect(new Uint8Array(await readFile(cached.path))).toEqual(bytes(10));
    });

    it('preserves the legacy path and its metadata after a new generation is published', async () => {
      const oldUrl = 'https://example.org/old.bin';
      const newUrl = 'https://example.org/new.bin';
      const rawDir = await seed(oldUrl);
      const legacy = await fetchBinaryCached(oldUrl, 'm.bin', { offline: true, rawDir });
      const fresh = await fetchBinaryCached(newUrl, 'm.bin', { offline: false, rawDir, fetchImpl: okFetch(bytes(10).fill(255)) });
      expect(fresh.path).not.toBe(legacy.path);
      expect(new Uint8Array(await readFile(legacy.path))).toEqual(bytes(10));
      expect(JSON.parse(await readFile(path.join(rawDir, 'm.bin.meta.json'), 'utf8')).url).toBe(oldUrl);
      expect(new Uint8Array(await readFile(fresh.path))).toEqual(bytes(10).fill(255));
      expect((await fetchBinaryCached(newUrl, 'm.bin', { offline: true, rawDir })).path).toBe(fresh.path);
    });

    it('preserves legacy data if replacing the current metadata fails', async () => {
      const oldUrl = 'https://example.org/old.bin';
      const rawDir = await seed(oldUrl);
      const pointer = path.join(rawDir, 'm.bin.current.json');
      await mkdir(pointer);
      await expect(fetchBinaryCached('https://example.org/new.bin', 'm.bin', {
        offline: false, rawDir, fetchImpl: okFetch(bytes(10).fill(255)),
      })).rejects.toThrow();
      await rmdir(pointer);
      const cached = await fetchBinaryCached(oldUrl, 'm.bin', { offline: true, rawDir });
      expect(new Uint8Array(await readFile(cached.path))).toEqual(bytes(10));
    });

    it('returns stable generations for two overlapping same-size fetches', async () => {
      const rawDir = await tempDir();
      const fetchWith = (i: number) => fetchBinaryCached('https://example.org/' + i, 'race.bin', {
        offline: false, rawDir, fetchImpl: okFetch(bytes(10).fill(i)),
      });
      const [first, second] = await Promise.all([fetchWith(1), fetchWith(2)]);
      expect(first.path).not.toBe(second.path);
      expect(new Uint8Array(await readFile(first.path))).toEqual(bytes(10).fill(1));
      expect(new Uint8Array(await readFile(second.path))).toEqual(bytes(10).fill(2));
    });

    it("keeps each process's bytes paired with its metadata across concurrent publications", async () => {
      const rawDir = await tempDir();
      const childCode = `
        import { existsSync } from 'node:fs';
        import { writeFile } from 'node:fs/promises';
        import path from 'node:path';
        import { setTimeout } from 'node:timers/promises';
        import { fetchBinaryCached } from './pipeline/textures/fetchBinary.ts';
        const [rawDir, value, other] = process.argv.slice(1);
        const url = 'https://example.org/' + value;
        const result = await fetchBinaryCached(url, 'race.bin', {
          rawDir,
          offline: false,
          now: () => new Date('2026-10-0' + value + 'T10:00:00Z'),
          fetchImpl: async () => {
            await writeFile(path.join(rawDir, 'ready-' + value), '');
            while (!existsSync(path.join(rawDir, 'ready-' + other))) await setTimeout(10);
            return new Response(new Uint8Array(10).fill(Number(value)));
          }
        });
        console.log(JSON.stringify(result));
      `;
      const start = async (value: number, other: number) => {
        const child = await promisify(execFile)(process.execPath, [
          '--import', 'tsx', '--input-type=module', '--eval', childCode, '--', rawDir, String(value), String(other),
        ], { timeout: 10_000 });
        return JSON.parse(child.stdout) as { path: string; retrievedAt: string };
      };
      const [first, second] = await Promise.all([start(1, 2), start(2, 1)]);
      expect(new Uint8Array(await readFile(first.path))).toEqual(bytes(10).fill(1));
      expect(new Uint8Array(await readFile(second.path))).toEqual(bytes(10).fill(2));
      const pointer = JSON.parse(await readFile(path.join(rawDir, 'race.bin.current.json'), 'utf8')) as { url: string };
      const current = await fetchBinaryCached(pointer.url, 'race.bin', { rawDir, offline: true });
      const expected = pointer.url.endsWith('/1') ? first : second;
      expect(current.path).toBe(expected.path);
      expect(current.retrievedAt).toBe(expected.retrievedAt);
    }, 15_000);

    it('writes a cache name inside a sub-directory', async () => {
      const rawDir = await tempDir();
      const result = await fetchBinaryCached('https://example.org/s.bin', 'sub/dir/x.bin', { offline: false, rawDir, fetchImpl: okFetch(bytes(8)), now });
      expect(path.dirname(path.dirname(result.path))).toBe(path.join(rawDir, 'sub', 'dir'));
      expect((await readFile(result.path)).length).toBe(8);
      expect(result.bytes).toBe(8);
    });

    it('skips the Content-Length check when the body is content-encoded', async () => {
      const rawDir = await tempDir();
      const fetchFn = (async () =>
        new Response(bytes(20) as BodyInit, { status: 200, headers: { 'content-encoding': 'gzip', 'content-length': '10' } })) as unknown as typeof fetch;
      const result = await fetchBinaryCached('https://example.org/z.bin', 'z.bin', { offline: false, rawDir, fetchImpl: fetchFn, now });
      expect(result.bytes).toBe(20);
    });

    it('cancels the body of a failed response', async () => {
      const cancel = vi.fn();
      const stream = new ReadableStream<Uint8Array>({ cancel });
      const fetchFn = (async () => new Response(stream, { status: 404 })) as unknown as typeof fetch;
      await expect(fetchBinaryCached('https://example.org/n.bin', 'n.bin', { offline: false, rawDir: await tempDir(), fetchImpl: fetchFn })).rejects.toThrow(
        /HTTP 404 for https:\/\/example\.org\/n\.bin/,
      );
      expect(cancel).toHaveBeenCalledTimes(1);
    });
  });
});
