import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

interface CacheMetadata {
  url: string;
  retrievedAt: string;
  bytes?: number;
}

interface CacheEntry {
  meta: CacheMetadata;
  body: string;
}

function hasCode(error: unknown, code: string): boolean {
  return (error as NodeJS.ErrnoException).code === code;
}

function generationPath(file: string, generation: string): string {
  return path.join(`${file}.generations`, `${generation}${path.extname(file)}`);
}

/** A published pointer selects one immutable body. Legacy pairs still use their untouched flat names. */
export async function readCacheEntry(file: string): Promise<CacheEntry | null> {
  let pointer: string;
  try {
    pointer = await readFile(`${file}.current.json`, 'utf8');
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error;
    try {
      return { meta: JSON.parse(await readFile(`${file}.meta.json`, 'utf8')) as CacheMetadata, body: file };
    } catch (legacyError) {
      if (hasCode(legacyError, 'ENOENT')) return null;
      throw legacyError;
    }
  }
  const meta = JSON.parse(pointer) as CacheMetadata & { generation: string };
  if (typeof meta.generation !== 'string' || !/^[a-f0-9]{64}(?:-[a-f0-9-]{36})?$/.test(meta.generation)) {
    throw new Error(`Invalid cache generation for ${file}`);
  }
  return { meta, body: generationPath(file, meta.generation) };
}

/** The body must be complete before publication. The metadata rename is the only commit point. */
export async function publishCache(file: string, stagedBody: string, stagedMeta: string, meta: CacheMetadata, digest: string): Promise<string> {
  let generation = digest;
  let body = generationPath(file, generation);
  await mkdir(path.dirname(body), { recursive: true });
  try {
    // A hard link installs the staged bytes without replacing an identical concurrent publication.
    await link(stagedBody, body);
  } catch (error) {
    if (hasCode(error, 'EEXIST')) {
      const [existing, staged] = await Promise.all([stat(body), stat(stagedBody)]);
      if (!existing.isFile() || existing.size !== staged.size) {
        // A size mismatch indicates damage. Preserve the earlier pathname and publish a fresh one.
        generation = `${digest}-${randomUUID()}`;
        body = generationPath(file, generation);
        await rename(stagedBody, body);
      }
    } else if (['ENOTSUP', 'EOPNOTSUPP', 'EPERM', 'ENOSYS'].some((code) => hasCode(error, code))) {
      // Use a unique atomic rename on filesystems that lack hard links.
      generation = `${digest}-${randomUUID()}`;
      body = generationPath(file, generation);
      await rename(stagedBody, body);
    } else {
      throw error;
    }
  }
  await writeFile(stagedMeta, JSON.stringify({ ...meta, generation }, null, 2), 'utf8');
  // Windows can briefly lock the destination while another process replaces the pointer.
  // Retry only this atomic rename. Never unlink the old pointer or rewrite immutable bytes.
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(stagedMeta, `${file}.current.json`);
      break;
    } catch (error) {
      if (attempt >= 4 || !(hasCode(error, 'EPERM') || hasCode(error, 'EBUSY'))) throw error;
      await delay(10 * 2 ** attempt);
    }
  }
  return body;
}
