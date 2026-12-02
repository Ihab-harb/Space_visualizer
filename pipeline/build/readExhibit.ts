import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ExhibitIndexSchema } from '../../src/core/exhibit/schema';

/** A missing or partially published index must stop regeneration before the catalogue is written. */
export async function readExhibit(dataDir: string) {
  const indexPath = path.join(dataDir, 'solar-system/exhibit/index.json');
  const text = await readFile(indexPath, 'utf8');
  const index = ExhibitIndexSchema.parse(JSON.parse(text));
  const files = new Map<string, Buffer>();
  for (const ref of Object.values(index.bodies)) {
    files.set(ref.file, await readFile(path.join(dataDir, ref.file)));
  }
  return { index, files };
}
