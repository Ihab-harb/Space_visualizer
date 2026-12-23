import { lstat, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Refuse to move a directory or link into a file's backup slot. */
async function hasFile(file: string): Promise<boolean> {
  try {
    if (!(await lstat(file)).isFile()) throw new Error(`Expected a regular file at ${file}`);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

// Call under the output lock. The table rename commits the pair. With its stage still
// present, restore the old check. After the rename, install the fully staged new check.
export async function recoverEphemerisPair(tableFile: string, checkFile: string): Promise<void> {
  const tableStage = tableFile + '.part';
  const checkStage = checkFile + '.part';
  const backup = checkFile + '.previous';
  if (await hasFile(tableStage)) {
    if (await hasFile(backup)) await rename(backup, checkFile);
    await rm(checkStage, { force: true });
    await rm(tableStage);
  } else {
    if (await hasFile(checkStage)) await rename(checkStage, checkFile);
    await rm(backup, { force: true });
  }
}

export async function publishEphemerisPair(tableFile: string, table: unknown, checkFile: string, check: unknown): Promise<void> {
  await mkdir(path.dirname(tableFile), { recursive: true });
  await mkdir(path.dirname(checkFile), { recursive: true });
  const hadCheck = await hasFile(checkFile);
  try {
    await writeFile(tableFile + '.part', JSON.stringify(table), { flag: 'wx' });
    await writeFile(checkFile + '.part', JSON.stringify(check), { flag: 'wx' });
    if (hadCheck) await rename(checkFile, checkFile + '.previous');
    await rename(tableFile + '.part', tableFile);
  } finally {
    await recoverEphemerisPair(tableFile, checkFile);
  }
}
