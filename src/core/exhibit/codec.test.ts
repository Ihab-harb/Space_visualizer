import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeInt16, decodeUint8, encodeInt16, encodeUint8 } from './codec';

afterEach(() => vi.unstubAllGlobals());
describe.each(['Node', 'browser'])('Exhibit binary data in %s', env => {
  it('round-trips signed little-endian metres, byte indices and array slices', () => {
    if (env === 'browser') vi.stubGlobal('Buffer', undefined);
    const heights = Int16Array.from({ length: 10242 }, (_, i) => (i * 40503) & 65535);
    heights.set([-32768, 32767, 256, -1]);
    expect(encodeInt16(heights.subarray(0, 4))).toBe('AID/fwAB//8=');
    expect(decodeInt16(encodeInt16(heights), heights.length)).toEqual(heights);
    const indices = Uint8Array.from({length: 20482}, (_,i) => i).subarray(1,20481);
    expect(decodeUint8(encodeUint8(indices), indices.length)).toEqual(indices);
    expect(() => decodeUint8('AA==', 2)).toThrow();
    expect(() => decodeInt16('AA==', 1)).toThrow();
    expect(() => decodeUint8('!!', 0)).toThrow();
  });
});
