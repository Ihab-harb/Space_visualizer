import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { BodiesFileSchema, ImageryFileSchema } from '../../src/core/catalog/schema';
import { encodeInt16, encodeUint8 } from '../../src/core/exhibit/codec';
import { exhibitSphere } from '../../src/core/exhibit/icosphere';
import { EXHIBIT_BUDGET, ExhibitIndexSchema, ExhibitModelSchema, type ExhibitIndex, type ExhibitModelFile } from '../../src/core/exhibit/schema';
import { SMALL_BODY_COLOURS, SMALL_BODIES } from '../sources/smallBodies';
import { LAYER_JOBS } from '../textures/build';
import { toSource } from '../sources/registry';
import { fetchBinaryCached } from '../textures/fetchBinary';
import { imagerySpec, PRODUCTS, type ProductId } from '../textures/manifest';
import { COLOUR_INPUTS, ELEVATION_INPUTS, GRID, readColourGrid, readElevationGrid, readGrayGrid, readRadarGrid, readSeaMask, type ColourInput, type GiantId, type RockyId } from './grids';
import { buildGiantModel, buildIllustrativeModel, buildRockyModel, buildSunModel, type ModelCore } from './model';
import { withExhibitPublication } from './publish';

type Provenance = ExhibitModelFile['provenance'];
type RawInput = Provenance['inputs'][number];

export const DERIVATIONS = {
  relief: (k: number) => `Heights resampled to a 1° grid and sampled at 10,242 points; relief ×${k}.`,
  map: '8 colours quantized from the map (k-means in OKLab).',
  radar: 'Shades of Magellan radar brightness in an illustrative warm tint.',
  giant: 'One colour per latitude, 8 colours from the Hubble map.',
  sun: '8 shades of the illustrative display colour; no official colour map.',
  illustrative: 'This model uses shades of an illustrative colour without a surface map.',
  noData: {
    pluto: 'Flat grey marks southern areas unseen by New Horizons.',
    charon: 'Flat grey marks southern areas unseen by New Horizons.',
    ceres: 'Flat grey marks polar gaps in the Dawn mosaic.',
    vesta: 'Flat grey marks gaps in the Dawn mosaic.',
    venus: 'Grey: areas Magellan did not map.',
    jupiter: "Grey: polar latitudes without imagery in the Hubble map.",
    uranus: 'Grey: latitudes Hubble could not see.',
    neptune: 'Grey: latitudes Hubble could not see.',
    saturn: "Grey: gaps in the map's equatorial band and polar imagery.",
  } as Partial<Record<string, string>>,
};

export async function sha256File(file: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

export function toModelFile(bodyId: string, core: ModelCore, provenance: Provenance): ExhibitModelFile {
  return {
    schemaVersion: 1, bodyId, level: 5, heightsM: core.heightsM && encodeInt16(core.heightsM),
    faces: encodeUint8(core.faces), palette: core.palette, noDataIndex: core.noDataIndex,
    reliefExaggeration: core.reliefExaggeration, heightRangeM: core.heightRangeM, illustrative: core.illustrative,
    provenance,
  };
}

export function serializeModel(model: ExhibitModelFile): string {
  // Parsing emits the schema's stable property order, including nested provenance.
  return JSON.stringify(ExhibitModelSchema.parse(model)) + '\n';
}

export function checkBudget(sizes: ReadonlyMap<string, number>): void {
  let total = 0;
  for (const [file, size] of sizes) {
    if (size > EXHIBIT_BUDGET.fileBytes) throw Error(`${file} is ${size} bytes, over the ${EXHIBIT_BUDGET.fileBytes}-byte budget`);
    total += size;
  }
  if (total > EXHIBIT_BUDGET.totalBytes) throw Error(`Exhibit total is ${total} bytes, over the ${EXHIBIT_BUDGET.totalBytes}-byte budget`);
}

export interface ExhibitReaders {
  elevation: typeof readElevationGrid;
  colour: typeof readColourGrid;
  gray: typeof readGrayGrid;
  radar: typeof readRadarGrid;
  sea: typeof readSeaMask;
}
export const DEFAULT_READERS: ExhibitReaders = { elevation: readElevationGrid, colour: readColourGrid, gray: readGrayGrid, radar: readRadarGrid, sea: readSeaMask };

interface Options {
  offline: boolean;
  rawDir: string;
  outDir: string;
  bodiesFile: string;
  imageryFile: string;
  readers?: ExhibitReaders;
  log: (message: string) => void;
}

const isRocky = (id: string): id is RockyId => Object.hasOwn(ELEVATION_INPUTS, id);

const isGiant = (id: string): id is GiantId => Object.hasOwn(COLOUR_INPUTS, id) && !isRocky(id);

export async function buildExhibit(opts: Options): Promise<ExhibitIndex> {
  return withExhibitPublication(path.resolve(opts.outDir), publish => buildModels(opts, publish), opts.log);
}

async function buildModels(opts: Options, publish: (files: ReadonlyMap<string, string>) => Promise<void>): Promise<ExhibitIndex> {
  const { bodies } = BodiesFileSchema.parse(JSON.parse(await readFile(opts.bodiesFile, 'utf8')));
  // Use the current texture build even when the catalogue still references the previous one.
  const imagery = ImageryFileSchema.parse(JSON.parse(await readFile(opts.imageryFile, 'utf8')));
  const readers = opts.readers ?? DEFAULT_READERS;
  const sphere = exhibitSphere();
  const index: ExhibitIndex = { schemaVersion: 1, sources: [], bodies: {} };
  const sourceDates = new Map<string, string>();
  const files = new Map<string, string>();
  const sizes = new Map<string, number>();
  const fetched = new Map<ProductId, { path: string; input: RawInput }>();

  async function fetchProduct(product: ProductId) {
    const cached = fetched.get(product);
    if (cached) return cached;
    const { url, sourceId, cacheName } = PRODUCTS[product];
    const file = await fetchBinaryCached(url, cacheName, opts);
    const input = { product, sourceId, cacheName, bytes: file.bytes, sha256: await sha256File(file.path), retrievedAt: file.retrievedAt };
    const entry = { path: file.path, input };
    fetched.set(product, entry);
    const date = sourceDates.get(sourceId);
    if (!date || date > file.retrievedAt) sourceDates.set(sourceId, file.retrievedAt);
    return entry;
  }

  // A new curated object has no published body until this build supplies its
  // Exhibit reference. Its illustrative model needs only the shared colour.
  const existing = new Map(bodies.map(b => [b.id, b]));
  const curated = SMALL_BODIES.map(({ id }) =>
    existing.get(id) ?? { id, display: { color: SMALL_BODY_COLOURS[id] } });
  const others = bodies.filter(b => !Object.hasOwn(SMALL_BODY_COLOURS, b.id));
  for (const body of [...others, ...curated]) {
    const { id } = body;
    opts.log(`Building Exhibit model for ${id}`);
    const inputs: RawInput[] = [];
    let elevation: Provenance['elevation'] = null;
    let colour: Provenance['colour'];
    let core: ModelCore;
    const noMap = id !== 'sun' && !imagery.bodies[id]?.color && !imagery.bodies[id]?.radar;
    if (id === 'sun') {
      core = buildSunModel(body.display.color, sphere);
      colour = { sourceId: null, derivation: DERIVATIONS.sun };
    } else if (noMap) {
      core = buildIllustrativeModel(body.display.color, sphere);
      colour = { sourceId: null, derivation: DERIVATIONS.illustrative };
    } else {
      if (!('shape' in body)) throw Error('Mapped model requires catalogue radii for ' + id);
      const job = LAYER_JOBS.find(layer => layer.body === id && layer.layer === 'color');
      const c: ColourInput | undefined = isRocky(id) || isGiant(id) ? COLOUR_INPUTS[id]
        : job && { product: job.product, kind: 'rgb', desaturate: job.desaturate };
      if (!c) throw Error(`Missing Exhibit colour recipe for ${id}`);
      const map = await fetchProduct(c.product);
      if (isRocky(id)) {
        const e = ELEVATION_INPUTS[id];
        const dem = await fetchProduct(e.product);
        inputs.push(dem.input);
        const heights = await readers.elevation(dem.path, e);
        let sea: Uint8Array | undefined;
        if (id === 'earth') {
          const mask = await fetchProduct('earth-bathymetry');
          inputs.push(mask.input);
          sea = await readers.sea(mask.path);
        }
        core = buildRockyModel({
          bodyId: id, radiusKm: body.shape.equatorialRadiusKm, elevation: heights, sea,
          colour: c.kind === 'radar'
            ? { kind: 'radar', grid: await readers.radar(map.path), baseHex: body.display.color }
            : { kind: 'rgb', grid: await readers.colour(map.path, c) },
        }, sphere);
        elevation = { sourceId: dem.input.sourceId, derivation: DERIVATIONS.relief(core.reliefExaggeration!) };
        colour = { sourceId: map.input.sourceId, derivation: c.kind === 'radar' ? DERIVATIONS.radar : DERIVATIONS.map };
      } else if (isGiant(id)) {
        core = buildGiantModel({ bodyId: id, colour: await readers.colour(map.path, c) }, sphere);
        colour = { sourceId: map.input.sourceId, derivation: DERIVATIONS.giant };
      } else if (PRODUCTS[c.product].grayNoData !== undefined) {
        const grid = await readers.gray(map.path, c.product);
        core = buildRockyModel({ bodyId: id, radiusKm: body.shape.equatorialRadiusKm, colour: { kind: 'gray', grid } }, sphere);
        const shades = core.palette.length - Number(core.noDataIndex !== null);
        colour = { sourceId: map.input.sourceId, derivation: shades + ' shades from the greyscale mosaic (k-means in OKLab).' };
      } else {
        core = buildRockyModel({ bodyId: id, radiusKm: body.shape.equatorialRadiusKm,
          colour: { kind: 'rgb', grid: await readers.colour(map.path, c) } }, sphere);
        colour = { sourceId: map.input.sourceId, derivation: DERIVATIONS.map };
      }
      inputs.push(map.input);
    }
    const model = toModelFile(id, core, {
      elevation, colour, inputs, grid: GRID, filledVertices: core.filledVertices, noDataFaces: core.noDataFaces,
      generator: { version: 1, sharp: sharp.versions.sharp },
    });
    const contents = serializeModel(model);
    const bytes = Buffer.byteLength(contents);
    const name = id + '.json';
    files.set(name, contents);
    sizes.set(name, bytes);
    const noData = noMap ? DERIVATIONS.illustrative : core.noDataIndex === null ? null : DERIVATIONS.noData[id];
    if (noData === undefined) throw Error(`Unexpected unmapped faces on ${id}`);
    index.bodies[id] = {
      file: 'solar-system/exhibit/' + name, sha256: createHash('sha256').update(contents).digest('hex'), bytes,
      paletteSize: core.palette.length, reliefExaggeration: core.reliefExaggeration, elevation, colour, illustrative: core.illustrative, noData,
    };
  }
  checkBudget(sizes);
  index.sources = [...sourceDates].map(([id, date]) => toSource(imagerySpec(id), date));
  ExhibitIndexSchema.parse(index);
  files.set('index.json', JSON.stringify(index, null, 2) + '\n');
  await publish(files);
  return index;
}
