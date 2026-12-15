import { faceCentroidLonLat, vertexLonLat, vertexNeighbours, type Icosphere } from '../../src/core/exhibit/icosphere';
import { sampleEquirect } from '../textures/derive';
import { fillMissing, GRID, sampleBilinear } from './grids';
import { linearToSrgb8, oklabToHex, srgb8ToLinear, srgb8ToOklab } from './oklab';
import { kmeansPalette } from './palette';

export { UNMAPPED_LAT, rowColours, buildGiantModel, SUN_GRANULE_LEVEL, hash32, buildSunModel, buildIllustrativeModel } from './atmosphericModels';

export const RELIEF_TARGET = 0.03;
export const MIN_ROCKY_SPAN_M = 100;
export const PALETTE_SIZE = 8;
export const NO_DATA_COLOUR = '#4a4a4a';

export interface ModelCore {
  heightsM: Int16Array | null;
  faces: Uint8Array;
  palette: string[];
  noDataIndex: number | null;
  reliefExaggeration: number | null;
  heightRangeM: [number, number] | null;
  filledVertices: number;
  noDataFaces: number;
  illustrative: boolean;
}

function heightRange(heights: ArrayLike<number>): [number, number] {
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < heights.length; i++) {
    low = Math.min(low, heights[i]!);
    high = Math.max(high, heights[i]!);
  }
  return [low, high];
}

export function reliefExaggeration(heightsM: ArrayLike<number>, radiusKm: number): number {
  const [low, high] = heightRange(heightsM);
  return high > low ? Math.max(1, Math.floor(RELIEF_TARGET * radiusKm * 1000 / (high - low))) : 1;
}

export function vertexHeights(grid: Float32Array, sphere: Icosphere, opts: { sea?: Uint8Array } = {}) {
  const { width, height } = GRID;
  const samples = new Float64Array(sphere.positions.length / 3);
  for (let i = 0; i < samples.length; i++) {
    const { lonDeg, latDeg } = vertexLonLat(sphere, i);
    const water = opts.sea && sampleEquirect(opts.sea, width, height, lonDeg, latDeg) === 255;
    samples[i] = water ? 0 : sampleBilinear(grid, width, height, lonDeg, latDeg);
  }
  const filled = samples.some(Number.isNaN) ? fillMissing(samples, vertexNeighbours(sphere)) : 0;
  const heightsM = Int16Array.from(samples, m => Math.max(-32768, Math.min(32767, Math.round(m))));
  return { heightsM, filled };
}

type Triple = [number, number, number];

function quantize(samples: Float64Array, noData: Uint8Array, k: number,
  toHex: (colour: Triple) => string, weights?: Float64Array) {
  const valid = Array.from(noData.keys()).filter(i => !noData[i]);
  const hasGaps = valid.length < noData.length;
  const points = new Float64Array(valid.length * 3);
  valid.forEach((i, j) => points.set(samples.subarray(3 * i, 3 * i + 3), 3 * j));
  const { centres, assignment } = kmeansPalette(points, hasGaps ? k - 1 : k, {
    weights: weights && Float64Array.from(valid, i => weights[i]!),
  });
  const palette: string[] = [];
  for (let i = 0; i < centres.length; i += 3) {
    palette.push(toHex([centres[i]!, centres[i + 1]!, centres[i + 2]!]));
  }
  const noDataIndex = hasGaps ? palette.length : null;
  if (hasGaps) palette.push(NO_DATA_COLOUR);
  const faces = new Uint8Array(noData.length).fill(noDataIndex ?? 0);
  valid.forEach((i, j) => { faces[i] = assignment[j]!; });
  return { faces, palette, noDataIndex };
}

export function quantizeFaces(lab: Float64Array, noData: Uint8Array, k: number, weights?: Float64Array) {
  return quantize(lab, noData, k, oklabToHex, weights);
}

interface RockyInput {
  bodyId: string;
  radiusKm: number;
  elevation?: Float32Array;
  colour: { kind: 'rgb'; grid: Uint8Array } | { kind: 'gray'; grid: Float32Array } | { kind: 'radar'; grid: Float32Array; baseHex: string };
  sea?: Uint8Array;
}

function radarTint(baseHex: string) {
  if (!/^#[a-f0-9]{6}$/i.test(baseHex)) throw Error('Invalid radar base colour: ' + baseHex);
  const base = [1, 3, 5].map(i => srgb8ToLinear(parseInt(baseHex.slice(i, i + 2), 16)));
  return ([g]: Triple) => '#' + base.map(c =>
    linearToSrgb8(c * (0.25 + 0.75 * g)).toString(16).padStart(2, '0')).join('');
}

export function buildRockyModel(input: RockyInput, sphere: Icosphere): ModelCore {
  const terrain = input.elevation ? vertexHeights(input.elevation, sphere, { sea: input.sea }) : null;
  const range = terrain && heightRange(terrain.heightsM);
  if (range && range[1] - range[0] < MIN_ROCKY_SPAN_M) {
    throw Error(`${input.bodyId}: relief span ${range[1] - range[0]} m is under ${MIN_ROCKY_SPAN_M} m; the elevation was probably misread`);
  }
  const { width, height } = GRID;
  const samples = new Float64Array(sphere.faces.length);
  const noData = new Uint8Array(sphere.faces.length / 3);
  const { colour } = input;
  for (let f = 0; f < noData.length; f++) {
    const { lonDeg, latDeg } = faceCentroidLonLat(sphere, f);
    if (colour.kind !== 'rgb') {
      const g = sampleBilinear(colour.grid, width, height, lonDeg, latDeg);
      if (Number.isNaN(g)) noData[f] = 1;
      else if (colour.kind === 'gray') samples.set(srgb8ToOklab(g, g, g), 3 * f);
      else samples[3 * f] = g;
    } else {
      const channel = (i: number) => sampleBilinear(colour.grid, width, height, lonDeg, latDeg, 3, i);
      samples.set(srgb8ToOklab(channel(0), channel(1), channel(2)), 3 * f);
    }
  }
  return {
    ...quantize(samples, noData, PALETTE_SIZE, colour.kind === 'radar' ? radarTint(colour.baseHex) : oklabToHex),
    heightsM: terrain?.heightsM ?? null, heightRangeM: range, reliefExaggeration: range && reliefExaggeration(range, input.radiusKm),
    filledVertices: terrain?.filled ?? 0, noDataFaces: noData.reduce((sum, n) => sum + n, 0), illustrative: colour.kind === 'radar',
  };
}
