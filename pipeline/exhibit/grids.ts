import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { extractZipEntry } from '../lib/zip';
import { EARTH_LAND, EARTH_WATER } from '../textures/build';
import { calibrateMask, rollColumns, thresholdMask } from '../textures/derive';
import { PRODUCTS, type ProductId } from '../textures/manifest';
import { desaturateRgb, readBandFloat, readRgb8 } from '../textures/rasters';

export const GRID = { width: 360, height: 180 } as const;

export type RockyId = 'mercury' | 'venus' | 'earth' | 'moon' | 'mars';
export type GiantId = 'jupiter' | 'saturn' | 'uranus' | 'neptune';

export interface ElevationInput {
  product: ProductId;
  read: 'signed' | 'unsigned16' | 'gray8';
  scale: number;
  offset: number;
  noData: number | null;
}

export interface ColourInput {
  product: ProductId;
  kind: 'rgb' | 'radar';
  desaturate?: number;
}

export const ELEVATION_INPUTS: Record<RockyId, ElevationInput> = {
  mercury: { product: 'mercury-dem', read: 'signed', scale: 1, offset: 0, noData: null },
  venus: { product: 'venus-topography', read: 'signed', scale: 1, offset: 0, noData: -32768 },
  earth: { product: 'earth-topography', read: 'gray8', scale: 6400 / 255, offset: 0, noData: null },
  moon: { product: 'moon-dem', read: 'unsigned16', scale: 0.5, offset: -10000, noData: null },
  mars: { product: 'mars-dem', read: 'signed', scale: 1, offset: 0, noData: null },
};

export const COLOUR_INPUTS: Record<RockyId | GiantId, ColourInput> = {
  mercury: { product: 'mercury-color', kind: 'rgb', desaturate: 0.8 },
  venus: { product: 'venus-radar', kind: 'radar' },
  earth: { product: 'earth-day', kind: 'rgb' },
  moon: { product: 'moon-color', kind: 'rgb' },
  mars: { product: 'mars-color', kind: 'rgb' },
  jupiter: { product: 'jupiter-opal', kind: 'rgb' },
  saturn: { product: 'saturn-opal', kind: 'rgb' },
  uranus: { product: 'uranus-opal', kind: 'rgb' },
  neptune: { product: 'neptune-opal', kind: 'rgb' },
};

export function boxAverage(
  values: Float32Array, w: number, h: number, outW: number, outH: number, isNoData: (v: number) => boolean,
): Float32Array {
  const sum = new Float64Array(outW * outH);
  const count = new Uint32Array(sum.length);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y * outH / h) * outW;
    for (let x = 0; x < w; x++) {
      const value = values[y * w + x]!;
      if (Number.isNaN(value) || isNoData(value)) continue;
      const cell = row + Math.floor(x * outW / w);
      sum[cell] = sum[cell]! + value;
      count[cell] = count[cell]! + 1;
    }
  }
  return Float32Array.from(sum, (value, cell) => value / count[cell]!);
}

/** Samples a north-first equirectangular grid whose outer edges run from -180 to 180 degrees east. */
export function sampleBilinear(
  grid: ArrayLike<number>, w: number, h: number, lonDeg: number, latDeg: number, channels = 1, channel = 0,
): number {
  const x = (lonDeg + 180) * w / 360 - 0.5;
  const y = Math.max(0, Math.min(h - 1, (90 - latDeg) * h / 180 - 0.5));
  const left = Math.floor(x);
  const top = Math.floor(y);
  const dx = x - left;
  const dy = y - top;
  let sum = 0;
  let totalWeight = 0;
  let validSum = 0;
  let validCount = 0;
  for (let row = 0; row < 2; row++) {
    const iy = Math.min(h - 1, top + row);
    for (let col = 0; col < 2; col++) {
      const ix = ((left + col) % w + w) % w;
      const value = grid[(iy * w + ix) * channels + channel]!;
      if (Number.isNaN(value)) continue;
      validSum += value;
      validCount++;
      const weight = (col === 0 ? 1 - dx : dx) * (row === 0 ? 1 - dy : dy);
      sum += value * weight;
      totalWeight += weight;
    }
  }
  // On a grid line, valid corners can all have zero weight. Use those corners if there is no weighted sample.
  return totalWeight > 0 ? sum / totalWeight : validSum / validCount;
}

export function fillMissing(values: Float64Array, neighbours: readonly Uint32Array[]): number {
  let missing: number[] = [];
  for (let i = 0; i < values.length; i++) {
    if (Number.isNaN(values[i])) missing.push(i);
  }
  const initialMissing = missing.length;
  const next = new Float64Array(values.length);
  for (let pass = 0; pass < 64 && missing.length > 0; pass++) {
    for (const i of missing) {
      let sum = 0;
      let count = 0;
      for (const j of neighbours[i]!) {
        const height = values[j]!;
        if (Number.isNaN(height)) continue;
        sum += height;
        count++;
      }
      next[i] = sum / count;
    }
    for (const i of missing) values[i] = next[i]!;
    const remaining = missing.filter((i) => Number.isNaN(values[i]));
    if (remaining.length === missing.length) break;
    missing = remaining;
  }
  if (missing.length > 0) throw new Error(`Cannot fill ${missing.length} missing elevation vertices from their neighbours`);
  return initialMissing;
}

export async function readElevationGrid(file: string, input: ElevationInput): Promise<Float32Array> {
  const { width, height } = GRID;
  const values = await readBandFloat(file, width, height, 0, {
    unsigned16: input.read === 'unsigned16',
    noData: input.noData ?? undefined,
  });
  for (let i = 0; i < values.length; i++) values[i] = values[i]! * input.scale + input.offset;
  return rollColumns(values, width, height, 1, PRODUCTS[input.product].lonOffsetDeg);
}

export async function readColourGrid(file: string, input: ColourInput): Promise<Uint8Array> {
  const { width, height } = GRID;
  const entry = PRODUCTS[input.product].zipEntry;
  let rgb: Uint8Array;
  if (entry) {
    const dir = await mkdtemp(path.join(tmpdir(), 'exhibit-raster-'));
    try {
      const raster = path.join(dir, path.basename(entry));
      await extractZipEntry(await readFile(file), entry, raster);
      rgb = await readRgb8(raster, width, height);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  } else {
    rgb = await readRgb8(file, width, height);
  }
  const colour = input.desaturate === undefined ? rgb : desaturateRgb(rgb, input.desaturate);
  return rollColumns(colour, width, height, 3, PRODUCTS[input.product].lonOffsetDeg);
}

export async function readGrayGrid(file: string, product: ProductId): Promise<Float32Array> {
  const { width, height } = GRID;
  const { grayNoData, lonOffsetDeg } = PRODUCTS[product];
  const values = await readBandFloat(file, width, height, 0, { noData: grayNoData });
  return rollColumns(values, width, height, 1, lonOffsetDeg);
}

export async function readRadarGrid(file: string): Promise<Float32Array> {
  const { width, height } = GRID;
  const samples = await readBandFloat(file, width * 4, height * 4, 0, { kernel: 'nearest' });
  const values = boxAverage(samples, width * 4, height * 4, width, height, (value) => value === 0);
  for (let i = 0; i < values.length; i++) values[i] = values[i]! / 255;
  return rollColumns(values, width, height, 1, PRODUCTS['venus-radar'].lonOffsetDeg);
}

export async function readSeaMask(file: string): Promise<Uint8Array> {
  const { width, height } = GRID;
  const values = rollColumns(await readBandFloat(file, width, height), width, height, 1, PRODUCTS['earth-bathymetry'].lonOffsetDeg);
  const { threshold, waterAbove } = calibrateMask(values, width, height, EARTH_LAND, EARTH_WATER);
  return thresholdMask(values, threshold, waterAbove);
}
