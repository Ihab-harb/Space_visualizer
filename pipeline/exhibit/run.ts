import { buildExhibit } from './build';

const outDir = 'public/data/solar-system/exhibit';
try {
  const index = await buildExhibit({
    offline: process.argv.includes('--offline'), rawDir: 'pipeline/raw/textures', outDir,
    bodiesFile: 'public/data/solar-system/bodies.json', imageryFile: 'public/textures/imagery.json', log: console.log,
  });
  const refs = Object.values(index.bodies);
  const bytes = refs.reduce((sum, ref) => sum + ref.bytes, 0);
  console.log(`Exhibit models for ${refs.length} bodies (${Math.round(bytes / 1000)} KB) written to ${outDir}`);
} catch (error) {
  console.error(`Exhibit build failed; ${outDir} was NOT changed.`, error);
  process.exitCode = 1;
}
