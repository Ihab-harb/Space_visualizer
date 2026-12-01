import { renameSync, rmSync } from 'node:fs';

/** Publish staged files from the same volume. Readers only accept entries with a metadata file. */
export function publishCache(file: string, stagedBody: string, stagedMeta: string): void {
  const meta = `${file}.meta.json`;
  // Keep these short directory operations together, so two refreshes in this process cannot interleave.
  // An interrupted swap may leave an incomplete entry, but never a new body labelled with the old URL.
  rmSync(meta, { force: true });
  renameSync(stagedBody, file);
  renameSync(stagedMeta, meta);
}
