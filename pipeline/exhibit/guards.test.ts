import { expect, it } from 'vitest';
import { encodeInt16, encodeUint8 } from '../../src/core/exhibit/codec';
import { exhibitSphere } from '../../src/core/exhibit/icosphere';
import type { ExhibitModelFile } from '../../src/core/exhibit/schema';
import { normalMapFromHeight } from '../textures/derive';
import { colourAgreement, modelSampler, pearson, reliefAgreement, transformLonLat, type Transform } from './guards';
import { GRID } from './grids';
import { buildRockyModel, type ModelCore } from './model';
import { srgb8ToOklab } from './oklab';

const sphere = exhibitSphere();
const { width, height } = GRID;
const wrong: Transform[] = ['mirror', 'halfTurn', 'flip'];

function gridAt(sample: (lat: number, lon: number) => number): Float32Array {
  return Float32Array.from({ length: width * height }, (_, i) => sample(89.5 - Math.floor(i / width), i % width - 179.5));
}

function modelFile(model: ModelCore): ExhibitModelFile {
  return {
    schemaVersion: 1, bodyId: 'mars', level: 5,
    heightsM: model.heightsM && encodeInt16(model.heightsM), faces: encodeUint8(model.faces),
    palette: model.palette, noDataIndex: model.noDataIndex,
    heightRangeM: model.heightRangeM, reliefExaggeration: model.reliefExaggeration, illustrative: model.illustrative,
    provenance: {
      elevation: null, colour: { sourceId: null, derivation: 'Fixture' }, inputs: [], grid: GRID,
      filledVertices: model.filledVertices, noDataFaces: model.noDataFaces,
      generator: { version: 1, sharp: 'fixture' },
    },
  };
}

function continent(lat: number, lon: number): number {
  if (Math.hypot((lat - 25) / 17, (lon - 53) / 23) < 1) return 240;
  if (Math.hypot((lat + 35) / 10, (lon - 110) / 27) < 1) return 18;
  return 128;
}

function ridge(lat: number, lon: number): number {
  const north = lat - 34, east = (lon - 70) * 0.83;
  return 6000 * Math.exp(-0.5 * (((north - east) / 6) ** 2 + ((north + east) / 24) ** 2));
}

function build(colour: Float32Array, elevation: Float32Array): ExhibitModelFile {
  const rgb = new Uint8Array(colour.length * 3);
  colour.forEach((gray, i) => rgb.fill(gray, 3 * i, 3 * i + 3));
  return modelFile(buildRockyModel({
    bodyId: 'mars', radiusKm: 3396.19, elevation, colour: { kind: 'rgb', grid: rgb },
  }, sphere));
}

it('wraps a half turn at the antimeridian', () => {
  expect(transformLonLat('halfTurn', 10, 170)).toEqual({ latDeg: 10, lonDeg: -10 });
  expect(transformLonLat('halfTurn', 10, 0)).toEqual({ latDeg: 10, lonDeg: 180 });
});

it('computes Pearson correlation and identifies constant samples', () => {
  expect(pearson([1, 2, 3], [9, 7, 5])).toBe(-1);
  expect(pearson([2, 2, 2], [1, 2, 3])).toBeNaN();
});

it('detects each wrong colour placement in samplers and in rebuilt models', () => {
  const source = gridAt(continent);
  const elevation = gridAt(ridge);
  const reference = { width, height, luma: source.map(value => srgb8ToOklab(value, value, value)[0]) };
  const correct = build(source, elevation);
  expect(colourAgreement(modelSampler(correct, sphere, 'none'), reference, sphere)).toBeGreaterThan(0.95);
  for (const t of wrong) {
    expect(colourAgreement(modelSampler(correct, sphere, t), reference, sphere), t).toBeLessThan(0.5);
    const shifted = build(gridAt((lat, lon) => {
      const point = transformLonLat(t, lat, lon);
      return continent(point.latDeg, point.lonDeg);
    }), elevation);
    expect(colourAgreement(modelSampler(shifted, sphere, 'none'), reference, sphere), t).toBeLessThan(0.5);
  }
});

it('detects each wrong relief placement against the source-derived normal map', () => {
  const elevation = gridAt(ridge);
  const model = build(gridAt(continent), elevation);
  const rgb = normalMapFromHeight(elevation, width, height, { radiusM: 3396190, metersPerUnit: 1, strength: 20 });
  const normal = { width, height, rgb };
  expect(reliefAgreement(modelSampler(model, sphere, 'none'), normal, sphere)).toBeGreaterThan(0.8);
  for (const t of wrong) {
    expect(reliefAgreement(modelSampler(model, sphere, t), normal, sphere), t).toBeLessThan(0.2);
  }
});
