import { lstat, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { withOutputLock } from '../lib/outputLock';

async function exists(file: string): Promise<boolean> {
  return lstat(file).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return false;
    throw error;
  });
}

type Publish = (files: ReadonlyMap<string, string>) => Promise<void>;

/** A stopped process releases SQLite's native file lock on Windows, macOS and Linux.
 * The empty per-output lock file stays in the system temp directory so contenders always lock the same inode.
 * The model files themselves stay on one volume for directory renames.
 */
export async function withExhibitPublication<T>(outDir: string, build: (publish: Publish) => Promise<T>, log: (message: string) => void): Promise<T> {
  const work = outDir + '.tmp';
  const staged = path.join(work, 'new');
  const previous = path.join(work, 'previous');

  async function recover(): Promise<void> {
    if (!await exists(work)) return;
    const entries = await readdir(work, { withFileTypes: true });
    if (!(await lstat(work)).isDirectory() ||
        entries.some(entry => !entry.isDirectory() || (entry.name !== 'new' && entry.name !== 'previous'))) {
      throw Error('Unrecognised Exhibit staging directory at ' + work);
    }
    // A backup without a live directory means the second rename did not take place.
    // Once the new directory is live, it is complete and the backup is obsolete.
    if (!await exists(outDir) && await exists(previous)) await rename(previous, outDir);
    await rm(work, { recursive: true, force: true });
  }

  return withOutputLock(outDir, 'exhibit', async () => {
    // Repair a previous run even when the incoming build subsequently fails during input validation.
    await recover();
    return await build(async files => {
      await mkdir(staged, { recursive: true });
      let promoted = false;
      try {
        for (const [name, contents] of files) await writeFile(path.join(staged, name), contents);
        if (await exists(outDir)) {
          if (!(await lstat(outDir)).isDirectory()) throw Error('Expected an Exhibit output directory at ' + outDir);
          await rename(outDir, previous);
        }
        await rename(staged, outDir);
        promoted = true;
      } finally {
        try {
          await recover();
        } catch (error) {
          if (!promoted) throw error;
          log(`Exhibit published. Cleanup of ${work} will retry on the next build: ${error}`);
        }
      }
    });
  });
}
