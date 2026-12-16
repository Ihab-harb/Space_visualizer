import type { MissionShape } from './schema';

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
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    if (Array.from(digest, n => n.toString(16).padStart(2, '0')).join('') !== model.sha256) {
      throw Error('Damaged shape product');
    }
  }
  const positions = new Float32Array(data, 8, coordinates);
  const triangles = new Uint16Array(data, 8 + coordinates * 4);
  if (!positions.every(Number.isFinite) || triangles.some(i => i >= coordinates / 3)) throw Error('Invalid shape geometry');
  return { positions, indices: triangles };
}

export type ShapeMesh = Awaited<ReturnType<typeof decodeMissionShape>>;
