import { hexToLinear } from '../math/colour';
import { decodeInt16, decodeUint8 } from './codec';
import { EXHIBIT_FACE_COUNT, EXHIBIT_VERTEX_COUNT, exhibitSphere, faceAt } from './icosphere';
import type { ExhibitModelFile } from './schema';

export interface ExhibitModel {
  bodyId: string;
  heightsM: Int16Array | null;
  faces: Uint8Array;
  palette: readonly string[];
  noDataIndex: number | null;
  reliefExaggeration: number | null;
}

export function decodeExhibitModel(file: ExhibitModelFile): ExhibitModel {
  const { bodyId, palette, noDataIndex, reliefExaggeration } = file;
  const faces = decodeUint8(file.faces, EXHIBIT_FACE_COUNT);
  if (faces.some(index => index >= palette.length)) throw Error('Face palette index out of bounds');
  const heightsM = file.heightsM === null ? null : decodeInt16(file.heightsM, EXHIBIT_VERTEX_COUNT);
  if ((heightsM === null) !== (reliefExaggeration === null)) throw Error('Inconsistent Exhibit relief');
  return { bodyId, heightsM, faces, palette, noDataIndex, reliefExaggeration };
}

export interface MeshArrays {
  positions: Float32Array;
  colours: Float32Array;
}

function meshArrays(palette: readonly string[], model?: ExhibitModel, radiusKm = 1): MeshArrays {
  const sphere = exhibitSphere();
  const positions = new Float32Array(3 * sphere.faces.length);
  const colours = new Float32Array(positions.length);
  const linear = palette.map(hexToLinear);
  const scale = (model?.reliefExaggeration ?? 1) / (radiusKm * 1000);
  for (let face = 0; face < EXHIBIT_FACE_COUNT; face++) {
    const colour = linear[model?.faces[face] ?? 0];
    for (let corner = 0; corner < 3; corner++) {
      const vertex = sphere.faces[3 * face + corner];
      const radius = 1 + (model?.heightsM?.[vertex] ?? 0) * scale;
      const offset = face * 9 + corner * 3;
      positions[offset] = sphere.positions[vertex * 3] * radius;
      positions[offset + 1] = sphere.positions[vertex * 3 + 1] * radius;
      positions[offset + 2] = sphere.positions[vertex * 3 + 2] * radius;
      colours.set(colour, offset);
    }
  }
  return { positions, colours };
}

export function exhibitMeshArrays(model: ExhibitModel, radiusKm: number): MeshArrays {
  return meshArrays(model.palette, model, radiusKm);
}

export function placeholderMeshArrays(colourHex: string): MeshArrays {
  return meshArrays([colourHex]);
}

/** Radius in equatorial-radius units, before the mesh applies its polar flattening. */
export function exhibitRadiusAt(model: ExhibitModel, radiusKm: number, latDeg: number, lonDegE: number): number {
  if (!model.heightsM) return 1;
  const sphere = exhibitSphere();
  const { face, bary } = faceAt(sphere, latDeg, lonDegE);
  let heightM = 0;
  for (let corner = 0; corner < 3; corner++) {
    heightM += bary[corner] * model.heightsM[sphere.faces[face * 3 + corner]];
  }
  return 1 + (model.reliefExaggeration ?? 1) * heightM / (radiusKm * 1000);
}
