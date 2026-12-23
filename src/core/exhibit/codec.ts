/** Exhibit files use standard padded base64. Encode only the supplied view, including its byte offset. */
export function encodeUint8(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

export function decodeUint8(base64: string, count: number): Uint8Array {
  if (!Number.isSafeInteger(count) || count < 0 || base64.length !== 4 * Math.ceil(count / 3) ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new Error('Invalid Exhibit base64 or byte count');
  const bytes = typeof Buffer !== 'undefined'
    ? new Uint8Array(Buffer.from(base64, 'base64'))
    : Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  if (bytes.length !== count) throw new Error('Unexpected Exhibit byte count');
  return bytes;
}

export function encodeInt16(values: Int16Array): string {
  const bytes = new Uint8Array(values.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < values.length; i++) view.setInt16(i * 2, values[i]!, true);
  return encodeUint8(bytes);
}

export function decodeInt16(base64: string, count: number): Int16Array {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid Exhibit height count');
  const bytes = decodeUint8(base64, 2 * count);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const values = new Int16Array(count);
  for (let i = 0; i < count; i++) values[i] = view.getInt16(2 * i, true);
  return values;
}
