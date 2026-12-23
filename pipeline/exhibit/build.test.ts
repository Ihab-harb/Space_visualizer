import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { ExhibitIndexSchema, ExhibitModelSchema } from '../../src/core/exhibit/schema';
import { LAYER_JOBS } from '../textures/build';
import { PRODUCTS } from '../textures/manifest';
import { buildExhibit, checkBudget, serializeModel, type ExhibitReaders } from './build';
import { COLOUR_INPUTS, ELEVATION_INPUTS, GRID } from './grids';

it('enforces the per-file and total byte budgets', () => {
  const sizes = new Map<string, number>(Array.from({ length: 19 }, (_, i) => [i + '.json', 65_536]));
  sizes.set('io.json', 32_768);
  sizes.set('deimos.json', 32_768);
  expect(() => checkBudget(sizes)).not.toThrow();
  expect(() => checkBudget(new Map(sizes).set('mars.json', 70_000))).toThrow('mars.json is 70000 bytes, over the 65536-byte budget');
  expect(() => checkBudget(sizes.set('io.json', 32_769))).toThrow(/total.*1310721/i);
});

it('publishes a deterministic model for every catalogue body and preserves the last complete build after failure', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'exhibit-build-'));
  try {
    const rawDir = path.join(root, 'raw');
    await mkdir(rawDir);
    const products = [...Object.values(ELEVATION_INPUTS), ...Object.values(COLOUR_INPUTS), ...LAYER_JOBS.filter(job => job.layer === 'color'), { product: 'earth-bathymetry' as const }];
    for (const { product } of products) {
      const { cacheName, url } = PRODUCTS[product];
      await writeFile(path.join(rawDir, cacheName), product);
      await writeFile(path.join(rawDir, cacheName + '.meta.json'), JSON.stringify({ url, bytes: product.length, retrievedAt: '2026-11-28' }));
    }
    const n = GRID.width * GRID.height;
    const heights = Float32Array.from({ length: n }, (_, i) => i % GRID.width * 3);
    const readers: ExhibitReaders = {
      elevation: async () => heights,
      colour: async () => Uint8Array.from({ length: n * 3 }, (_, i) => 32 + Math.floor(i / (3 * GRID.width)) % 180),
      gray: async () => Float32Array.from({ length: n }, (_, i) => i >= 120 * GRID.width ? NaN : 1 + i % 254),
      sea: async () => new Uint8Array(n),
      radar: async () => Float32Array.from({ length: n }, (_, i) => (i % 9) / 8),
    };
    const outDir = path.join(root, 'out');
    // The texture manifest can be newer than bodies.json between the texture and catalogue builds.
    const catalogue = JSON.parse(await readFile('public/data/solar-system/bodies.json', 'utf8'));
    catalogue.bodies.find((b: { id: string }) => b.id === 'io').imagery = null;
    // A new small body needs an Exhibit model before the catalogue will publish it.
    catalogue.bodies = catalogue.bodies.filter((b: { id: string }) => b.id !== 'ryugu');
    const bodiesFile = path.join(root, 'bodies.json');
    await writeFile(bodiesFile, JSON.stringify(catalogue));
    const opts = { readers, rawDir, outDir, offline: true, bodiesFile, imageryFile: 'public/textures/imagery.json', log() {} };
    const snapshot = async () => Promise.all((await readdir(outDir)).sort().map(async name => [name, await readFile(path.join(outDir, name), 'utf8')]));
    const index = await buildExhibit(opts);
    const first = await snapshot();
    expect(first).toHaveLength(36); // 35 models and the index
    expect(ExhibitIndexSchema.parse(JSON.parse(await readFile(path.join(outDir, 'index.json'), 'utf8')))).toEqual(index);
    expect(index.bodies.io).toMatchObject({ reliefExaggeration: null, elevation: null, illustrative: false, colour: { sourceId: 'usgs-io-ssi-voyager-color' } });
    expect(index.bodies.io!.paletteSize).toBeLessThanOrEqual(8);
    for (const id of ['deimos', 'eris', 'haumea', 'makemake', 'ryugu']) {
      expect(index.bodies[id], id).toMatchObject({
        reliefExaggeration: null, illustrative: true, noData: 'This model uses shades of an illustrative colour without a surface map.',
      });
    }
    for (const [id, ref] of Object.entries(index.bodies)) {
      const data = await readFile(path.join(outDir, id + '.json'));
      expect(createHash('sha256').update(data).digest('hex')).toBe(ref.sha256);
      expect(data.length).toBe(ref.bytes);
      const model = ExhibitModelSchema.parse(JSON.parse(data.toString()));
      expect(serializeModel(model)).toBe(data.toString());
      expect(serializeModel(model)).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
      for (const input of model.provenance.inputs) {
        expect(input.sha256).toBe(createHash('sha256').update(input.product).digest('hex'));
        expect(index.sources.some(source => source.id === input.sourceId)).toBe(true);
      }
    }
    // Publishing Ryugu in the catalogue must not change the next build or index order.
    await buildExhibit({ ...opts, bodiesFile: 'public/data/solar-system/bodies.json' });
    expect(await snapshot()).toEqual(first);
    readers.elevation = async (_, input) => input.product === 'mars-dem' ? new Float32Array(n) : heights;
    await expect(buildExhibit(opts)).rejects.toThrow(/mars: relief span/);
    expect(await snapshot()).toEqual(first);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 60_000);
