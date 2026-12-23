import { createHash } from 'node:crypto';
import { createWriteStream, statSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { cacheMatches } from '../lib/fetchCached';
import { publishCache, readCacheEntry } from '../lib/publishCache';

export interface BinaryFetchOptions {
  offline: boolean;
  rawDir: string;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  log?: (message: string) => void;
}

export interface FetchedFile {
  path: string;
  retrievedAt: string;
  fromCache: boolean;
  bytes: number;
}

async function readCompleteCache(file: string) {
  try {
    const entry = await readCacheEntry(file);
    if (!entry) return null;
    const { meta, body } = entry;
    if (typeof meta.bytes !== 'number') return null;
    const info = statSync(body);
    if (!info.isFile() || info.size !== meta.bytes) return null;
    const found: FetchedFile = { path: body, retrievedAt: meta.retrievedAt, fromCache: true, bytes: meta.bytes };
    return { meta, found };
  } catch {
    return null;
  }
}

export async function fetchBinaryCached(url: string, cacheName: string, options: BinaryFetchOptions): Promise<FetchedFile> {
  const file = path.join(options.rawDir, cacheName);

  const cached = await readCompleteCache(file);
  if (cached && cacheMatches(cached.meta, url)) return cached.found;
  if (cached && options.offline) throw new Error(`Cached copy of ${url} at ${file} was fetched from ${cached.meta.url}; fetch it again online`);
  if (options.offline) throw new Error(`Offline mode: no complete cached copy of ${url} at ${file}`);

  await mkdir(path.dirname(file), { recursive: true });
  const staged = await mkdtemp(`${file}.part-`);
  const partFile = path.join(staged, 'body');
  const metaPartFile = path.join(staged, 'meta');
  try {
    const res = await (options.fetchImpl ?? fetch)(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; solar-system-visualizer-texture-pipeline)' } });
    if (!res.ok || !res.body) {
      await res.body?.cancel();
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    const expected = res.headers.get('content-length');
    options.log?.(`downloading ${url}${expected ? ` (${(Number(expected) / 1e6).toFixed(0)} MB)` : ''}`);
    const hash = createHash('sha256');
    const hashBytes = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        hash.update(chunk);
        done(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(res.body as import('node:stream/web').ReadableStream), hashBytes, createWriteStream(partFile));
    const bytes = statSync(partFile).size;
    // With a content-encoding the header counts the compressed bytes, not the decoded ones written here.
    const encoding = res.headers.get('content-encoding');
    const identity = encoding === null || encoding === '' || encoding.toLowerCase() === 'identity';
    if (identity && expected !== null && Number(expected) !== bytes) throw new Error(`Download of ${url} incomplete: expected ${expected} bytes, got ${bytes}`);
    const retrievedAt = (options.now ?? (() => new Date()))().toISOString().slice(0, 10);
    const body = await publishCache(file, partFile, metaPartFile, { url, retrievedAt, bytes }, hash.digest('hex'));
    return { path: body, retrievedAt, fromCache: false, bytes };
  } finally {
    await rm(staged, { recursive: true, force: true });
  }
}
