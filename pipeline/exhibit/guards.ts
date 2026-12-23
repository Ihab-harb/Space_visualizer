import { decodeInt16, decodeUint8 } from '../../src/core/exhibit/codec';
import { faceAt, faceCentroidLonLat, vertexLonLat, type Icosphere } from '../../src/core/exhibit/icosphere';
import type { ExhibitModelFile } from '../../src/core/exhibit/schema';
import { sampleBilinear } from './grids';
import { hexToOklab } from './oklab';

export type Transform = 'none' | 'mirror' | 'halfTurn' | 'flip';

export const COLOUR_GUARD = { trueMin: 0.85, transformedMax: 0.5 };
export const RELIEF_GUARD = { trueMin: 0.5, transformedMax: 0.2 };

export function transformLonLat(t: Transform, latDeg: number, lonDeg: number): { latDeg: number; lonDeg: number } {
  if (t === 'flip') return { latDeg: -latDeg, lonDeg };
  if (t === 'none') return { latDeg, lonDeg };
  const turned = t === 'mirror' ? -lonDeg : lonDeg + 180;
  const wrapped = ((turned % 360) + 360) % 360;
  return { latDeg, lonDeg: wrapped > 180 ? wrapped - 360 : wrapped };
}

export function modelSampler(model: ExhibitModelFile, sphere: Icosphere, t: Transform) {
  const faces = decodeUint8(model.faces, sphere.faces.length / 3);
  const heights = model.heightsM === null ? null : decodeInt16(model.heightsM, sphere.positions.length / 3);
  const palette = model.palette.map(hex => hexToOklab(hex)[0]);
  function locate(latDeg: number, lonDeg: number) {
    const point = transformLonLat(t, latDeg, lonDeg);
    return faceAt(sphere, point.latDeg, point.lonDeg);
  }
  return {
    height(latDeg: number, lonDeg: number): number {
      if (heights === null) return 0;
      const { face, bary } = locate(latDeg, lonDeg);
      const i = face * 3;
      return bary[0] * heights[sphere.faces[i]!]!
        + bary[1] * heights[sphere.faces[i + 1]!]!
        + bary[2] * heights[sphere.faces[i + 2]!]!;
    },
    lightness(latDeg: number, lonDeg: number): number {
      return palette[faces[locate(latDeg, lonDeg).face]!]!;
    },
    noData(latDeg: number, lonDeg: number): boolean {
      return model.noDataIndex !== null && faces[locate(latDeg, lonDeg).face] === model.noDataIndex;
    },
  };
}

type Sampler = ReturnType<typeof modelSampler>;

export function pearson(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error('Pearson samples must have the same length');
  if (a.length < 2) return NaN;
  let meanA = 0, meanB = 0;
  for (let i = 0; i < a.length; i++) {
    meanA += a[i]!;
    meanB += b[i]!;
  }
  meanA /= a.length;
  meanB /= b.length;
  let product = 0, squareA = 0, squareB = 0;
  for (let i = 0; i < a.length; i++) {
    const da = a[i]! - meanA;
    const db = b[i]! - meanB;
    product += da * db;
    squareA += da * da;
    squareB += db * db;
  }
  return product / Math.sqrt(squareA * squareB);
}

export function colourAgreement(
  sampler: Pick<Sampler, 'lightness' | 'noData'>,
  { width, height, luma }: { width: number; height: number; luma: Float32Array },
  sphere: Icosphere,
): number {
  const model: number[] = [];
  const reference: number[] = [];
  for (let face = 0; face < sphere.faces.length / 3; face++) {
    const { latDeg, lonDeg } = faceCentroidLonLat(sphere, face);
    if (sampler.noData(latDeg, lonDeg)) continue;
    model.push(sampler.lightness(latDeg, lonDeg));
    reference.push(sampleBilinear(luma, width, height, lonDeg, latDeg));
  }
  return pearson(model, reference);
}

export function reliefAgreement(
  sampler: Pick<Sampler, 'height'>,
  { width, height, rgb }: { width: number; height: number; rgb: Uint8Array },
  sphere: Icosphere,
): number {
  const slopes: number[] = [];
  const reference: number[] = [];
  for (let vertex = 0; vertex < sphere.positions.length / 3; vertex++) {
    const { latDeg, lonDeg } = vertexLonLat(sphere, vertex);
    const north = Math.min(90, latDeg + 0.5);
    const south = Math.max(-90, latDeg - 0.5);
    const lonScale = Math.max(0.01, Math.cos(latDeg * Math.PI / 180));
    // Match the texture generator's distances and the sign of its encoded normal components.
    slopes.push((sampler.height(latDeg, lonDeg + 0.5) - sampler.height(latDeg, lonDeg - 0.5)) / lonScale);
    slopes.push((sampler.height(north, lonDeg) - sampler.height(south, lonDeg)) / (north - south));
    reference.push(127.5 - sampleBilinear(rgb, width, height, lonDeg, latDeg, 3, 0));
    reference.push(127.5 - sampleBilinear(rgb, width, height, lonDeg, latDeg, 3, 1));
  }
  return pearson(slopes, reference);
}
