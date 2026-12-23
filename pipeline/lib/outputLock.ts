import { createHash } from 'node:crypto';
import { mkdir, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** The OS releases the SQLite writer lock even when a publisher is interrupted. */
export async function withOutputLock<T>(out: string, family: string, run: () => Promise<T>): Promise<T> {
  await mkdir(path.dirname(out), { recursive: true });
  const canonical = path.join(await realpath(path.dirname(out)), path.basename(out));
  const key = createHash('sha256').update(process.platform === 'win32' ? canonical.toLowerCase() : canonical).digest('hex');
  const lock = new DatabaseSync(path.join(tmpdir(), `space-visualizer-${family}-${key}.lock`));
  try {
    lock.exec('BEGIN EXCLUSIVE');
    return await run();
  } finally {
    lock.close();
  }
}
