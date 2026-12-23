import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

/** Removes every `<id>.json` in `dir` whose id is not in `keep` (a body that is no longer built). Returns the removed ids. */
export async function pruneDetailsFiles(dir: string, keep: ReadonlySet<string>): Promise<string[]> {
  const removed: string[] = [];
  for (const name of (await readdir(dir)).sort()) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -'.json'.length);
    if (keep.has(id)) continue;
    await rm(path.join(dir, name));
    removed.push(id);
  }
  return removed;
}
