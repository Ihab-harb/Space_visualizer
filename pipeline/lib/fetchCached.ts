import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { publishCache, readCacheEntry } from './publishCache';

export interface FetchedText {
  text: string;
  retrievedAt: string;
  fromCache: boolean;
}

export interface FetchOptions {
  offline: boolean;
  rawDir: string;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  log?: (message: string) => void;
  /** Give up on a request (headers and body) after this long, then use the cached copy if there is one. */
  timeoutMs?: number;
  cacheFirst?: boolean;
  /** A non-null reason makes a network or cached body unusable. */
  accept?: (text: string) => string | null;
  retry?: { delaysMs: readonly number[]; sleep?: (ms: number) => Promise<void> };
}

/**
 * A request that takes longer is abandoned. Without a limit a service that accepts the connection and never answers stalled
 * `npm run data` for about 5 minutes per file (NRCan, 2026-11-19). Two minutes still covers the largest file
 * (the LINZ gazetteer, about 21 MB) on a slow line.
 */
export const FETCH_TIMEOUT_MS = 120_000;

const USER_AGENT = 'Mozilla/5.0 (compatible; solar-system-visualizer-data-pipeline)';
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A cached copy may be used only when it was fetched from the URL now asked for. */
export function cacheMatches(meta: { url?: string }, url: string): boolean {
  return meta.url === url;
}

async function fetchText(url: string, options: FetchOptions): Promise<string> {
  const delays = options.retry?.delaysMs ?? [];
  for (let attempt = 0; ; attempt++) {
    let res: Response | undefined;
    try {
      res = await (options.fetchImpl ?? fetch)(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS),
      });
      if (res.ok) return await res.text();
      await res.body?.cancel();
      const suffix = options.retry ? ` after ${attempt} retries` : '';
      throw new Error(`HTTP ${res.status} for ${url}${suffix}`);
    } catch (error) {
      // Rejections before headers or while reading a successful body are transport errors.
      if (attempt >= delays.length || (res && !res.ok && !RETRYABLE_STATUS.has(res.status))) throw error;
      const retryAfter = res?.headers.get('Retry-After')?.trim();
      const delay = retryAfter && /^\d+$/.test(retryAfter) ? Math.min(300, Number(retryAfter)) * 1000 : delays[attempt];
      await (options.retry?.sleep ?? sleep)(delay);
    }
  }
}

export async function fetchCached(url: string, cacheName: string, options: FetchOptions): Promise<FetchedText> {
  const file = path.join(options.rawDir, cacheName);

  const readCache = async (requireValid: boolean): Promise<FetchedText | null> => {
    const entry = await readCacheEntry(file);
    if (!entry) return null;
    const { meta, body } = entry;
    try {
      const text = await readFile(body, 'utf8');
      if (!cacheMatches(meta, url)) {
        if (requireValid) throw new Error(`Cached copy of ${url} at ${file} was fetched from ${meta.url}; fetch it again online`);
        return null;
      }
      const reason = options.accept?.(text);
      if (reason != null) {
        if (requireValid) throw new Error(`Rejected cached copy of ${url} at ${file}: ${reason}`);
        return null;
      }
      return { text, retrievedAt: meta.retrievedAt, fromCache: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  };

  if (options.offline || options.cacheFirst) {
    const cached = await readCache(options.offline);
    if (cached) return cached;
    if (options.offline) throw new Error(`Offline mode: no cached copy of ${url} at ${file}`);
  }

  try {
    const text = await fetchText(url, options);
    // An empty body with HTTP 200 happened on 2026-11-19 (two JPL news pages); caching it erased the good copy.
    if (text.trim() === '') throw new Error(`empty response for ${url}`);
    const reason = options.accept?.(text);
    if (reason != null) throw new Error(reason);
    const retrievedAt = (options.now ?? (() => new Date()))().toISOString().slice(0, 10);
    await mkdir(path.dirname(file), { recursive: true });
    const staged = await mkdtemp(`${file}.part-`);
    try {
      const body = path.join(staged, 'body');
      const meta = path.join(staged, 'meta');
      await writeFile(body, text, 'utf8');
      await publishCache(file, body, meta, { url, retrievedAt }, createHash('sha256').update(text, 'utf8').digest('hex'));
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
    return { text, retrievedAt, fromCache: false };
  } catch (error) {
    const cached = await readCache(!options.cacheFirst);
    if (cached) {
      options.log?.(`WARN fetch failed for ${url} (${String(error)}); using cached copy from ${cached.retrievedAt}`);
      return cached;
    }
    throw new Error(`Could not fetch ${url} and no cached copy exists at ${file}: ${String(error)}`, { cause: error });
  }
}
