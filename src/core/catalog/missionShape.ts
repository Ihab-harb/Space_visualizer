import type { MissionShape } from './schema';

export const ALBEDO_WIDTH = 1024;
export const ALBEDO_HEIGHT = ALBEDO_WIDTH / 2;

async function sha256(data: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
}

export async function decodeAlbedo(data: ArrayBuffer, ref: NonNullable<MissionShape['albedo']>) {
  if (data.byteLength !== ALBEDO_WIDTH * ALBEDO_HEIGHT ||
      (globalThis.crypto?.subtle && await sha256(data) !== ref.sha256)) {
    throw Error('Invalid albedo data');
  }
  return new Uint8Array(data);
}

// These products share vertex and triangle counts. DSK1 stores the number, then
// xyz (km) and zero-based triangle indices, all little-endian.
const coordinates = 24578 * 3;
const indices = 49152 * 3;
export async function decodeMissionShape(data: ArrayBuffer, model: MissionShape) {
  const header = new DataView(data);
  if (data.byteLength !== 8 + coordinates * 4 + indices * 2 ||
      header.getUint32(0) !== 0x44534b31 || header.getUint32(4, true) !== model.number) {
    throw Error('Wrong shape product');
  }
  // Web Crypto is available on HTTPS and localhost. The offline build always checks the hash.
  if (globalThis.crypto?.subtle) {
    if (await sha256(data) !== model.sha256) {
      throw Error('Damaged shape product');
    }
  }
  const positions = new Float32Array(data, 8, coordinates);
  const triangles = new Uint16Array(data, 8 + coordinates * 4);
  if (!positions.every(Number.isFinite) || triangles.some(i => i >= coordinates / 3)) throw Error('Invalid shape geometry');
  return { positions, indices: triangles };
}

export type ShapeMesh = Awaited<ReturnType<typeof decodeMissionShape>>;
