import { faceCentroidLonLat, icosphere, type Icosphere } from '../../src/core/exhibit/icosphere';
import { GRID, type GiantId } from './grids';
import { PALETTE_SIZE, quantizeFaces, type ModelCore } from './model';
import { hexToOklab, oklabToHex, srgb8ToOklab } from './oklab';

export const UNMAPPED_LAT: Partial<Record<GiantId, (latDeg: number) => boolean>> = {
  uranus: lat => lat < 0,
  neptune: lat => lat > 32.4,
};

function rowLatitude(row: number): number {
  return 90 - (row + 0.5) * 180 / GRID.height;
}

export function rowColours(grid: Uint8Array, unmapped?: (latDeg: number) => boolean): {
  lab: Float64Array; noData: Uint8Array;
} {
  const { width, height } = GRID;
  if (grid.length !== width * height * 3) throw new Error('Expected a 360 x 180 RGB grid');
  const lab = new Float64Array(height * 3);
  const noData = new Uint8Array(height);
  for (let row = 0; row < height; row++) {
    if (unmapped?.(rowLatitude(row))) {
      noData[row] = 1;
      continue;
    }
    let lightness = 0, a = 0, b = 0, valid = 0;
    for (let column = 0; column < width; column++) {
      const pixel = 3 * (row * width + column);
      const r = grid[pixel]!, g = grid[pixel + 1]!, blue = grid[pixel + 2]!;
      // Use integer Rec. 709 coefficients so a luma of exactly 8 stays in the row.
      if (2126 * r + 7152 * g + 722 * blue < 8 * 10000) continue;
      const [pixelL, pixelA, pixelB] = srgb8ToOklab(r, g, blue);
      lightness += pixelL;
      a += pixelA;
      b += pixelB;
      valid++;
    }
    if (valid < width / 2) noData[row] = 1;
    else lab.set([lightness / valid, a / valid, b / valid], row * 3);
  }
  return { lab, noData };
}

export function buildGiantModel(input: { bodyId: GiantId; colour: Uint8Array }, sphere: Icosphere): ModelCore {
  const { lab, noData } = rowColours(input.colour, UNMAPPED_LAT[input.bodyId]);
  const weights = Float64Array.from(noData, (_, row) => Math.cos(rowLatitude(row) * Math.PI / 180));
  const { faces: rows, palette, noDataIndex } = quantizeFaces(lab, noData, PALETTE_SIZE, weights);
  let noDataFaces = 0;
  const faces = Uint8Array.from({ length: sphere.faces.length / 3 }, (_, face) => {
    const { latDeg } = faceCentroidLonLat(sphere, face);
    const row = Math.min(GRID.height - 1, Math.floor((90 - latDeg) * GRID.height / 180));
    const index = rows[row]!;
    if (index === noDataIndex) noDataFaces++;
    return index;
  });
  return {
    heightsM: null, faces, palette, noDataIndex, reliefExaggeration: null, heightRangeM: null,
    filledVertices: 0, noDataFaces, illustrative: false,
  };
}

export const SUN_GRANULE_LEVEL = 2;

export function hash32(x: number): number {
  x = Math.imul((x >>> 16) ^ x, 0x45d9f3b);
  x = Math.imul((x >>> 16) ^ x, 0x45d9f3b);
  return ((x >>> 16) ^ x) >>> 0;
}

function illustrativePalette(baseHex: string): string[] {
  const [lightness, a, b] = hexToOklab(baseHex);
  return Array.from({ length: PALETTE_SIZE }, (_, shade) =>
    oklabToHex([lightness * (0.72 + 0.04 * shade), a, b]));
}

export function buildIllustrativeModel(baseHex: string, sphere: Icosphere): ModelCore {
  const palette = illustrativePalette(baseHex);
  // Colour the level-two facets as units so the illustrative shades do not resemble surface grain.
  const facesPerFacet = 4 ** Math.max(0, sphere.level - 2);
  const faces = Uint8Array.from({ length: sphere.faces.length / 3 }, (_, face) =>
    hash32(Math.floor(face / facesPerFacet)) % palette.length);
  return {
    heightsM: null, faces, palette, noDataIndex: null, reliefExaggeration: null, heightRangeM: null,
    filledVertices: 0, noDataFaces: 0, illustrative: true,
  };
}

export function buildSunModel(baseHex: string, sphere: Icosphere): ModelCore {
  const palette = illustrativePalette(baseHex);
  const { positions } = icosphere(SUN_GRANULE_LEVEL);
  const faces = new Uint8Array(sphere.faces.length / 3);
  for (let face = 0; face < faces.length; face++) {
    const i = face * 3;
    const first = sphere.faces[i]! * 3;
    const second = sphere.faces[i + 1]! * 3;
    const third = sphere.faces[i + 2]! * 3;
    const x = sphere.positions[first]! + sphere.positions[second]! + sphere.positions[third]!;
    const y = sphere.positions[first + 1]! + sphere.positions[second + 1]! + sphere.positions[third + 1]!;
    const z = sphere.positions[first + 2]! + sphere.positions[second + 2]! + sphere.positions[third + 2]!;
    // With unit granule vertices, the largest dot product gives the nearest vertex.
    let granule = 0, best = -Infinity;
    for (let j = 0; j < positions.length; j += 3) {
      const dot = x * positions[j]! + y * positions[j + 1]! + z * positions[j + 2]!;
      if (dot > best) {
        best = dot;
        granule = j / 3;
      }
    }
    faces[face] = hash32(granule) % palette.length;
  }
  return {
    heightsM: null, faces, palette, noDataIndex: null, reliefExaggeration: null, heightRangeM: null,
    filledVertices: 0, noDataFaces: 0, illustrative: true,
  };
}
