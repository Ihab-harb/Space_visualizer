import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { desaturateRgb, imageInfo, readBandFloat, readRgb8, writeWebp } from './rasters';

async function gradientPng(dir: string): Promise<string> {
  const w = 8, h = 4;
  const raw = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * w + x] = x * 32;
  const file = path.join(dir, 'g.png');
  await sharp(raw, { raw: { width: w, height: h, channels: 1 } }).png().toFile(file);
  return file;
}

/** Minimal uncompressed little-endian TIFF with one row per strip and one signed 16-bit band. */
async function signedTiff(dir: string, w: number, h: number, values: number[], opts: { truncateBytes?: number; sampleFormat?: number; magic?: number; bigEndian?: boolean; rowsPerStrip?: number } = {}): Promise<string> {
  const rows = opts.rowsPerStrip ?? 1;
  const strips = Math.ceil(h / rows);
  const entries = 11;
  const ifdOffset = 8;
  const ifdSize = 2 + entries * 12 + 4;
  const arraysAt = ifdOffset + ifdSize;
  const stripOffsetsAt = arraysAt;
  const stripCountsAt = arraysAt + strips * 4;
  const dataAt = stripCountsAt + strips * 4;
  const buf = Buffer.alloc(dataAt + w * h * 2);
  const u16 = opts.bigEndian ? buf.writeUInt16BE.bind(buf) : buf.writeUInt16LE.bind(buf);
  const i16 = opts.bigEndian ? buf.writeInt16BE.bind(buf) : buf.writeInt16LE.bind(buf);
  const u32 = opts.bigEndian ? buf.writeUInt32BE.bind(buf) : buf.writeUInt32LE.bind(buf);
  buf.write(opts.bigEndian ? 'MM' : 'II', 0, 'ascii');
  u16(opts.magic ?? 42, 2);
  u32(ifdOffset, 4);
  u16(entries, ifdOffset);
  let o = ifdOffset + 2;
  const tag = (id: number, type: number, count: number, value: number) => {
    u16(id, o);
    u16(type, o + 2);
    u32(count, o + 4);
    if (type === 3 && count === 1) u16(value, o + 8);
    else u32(value, o + 8);
    o += 12;
  };
  tag(256, 3, 1, w);
  tag(257, 3, 1, h);
  tag(258, 3, 1, 16);
  tag(259, 3, 1, 1);
  tag(262, 3, 1, 1);
  tag(273, 4, strips, strips === 1 ? dataAt : stripOffsetsAt);
  tag(277, 3, 1, 1);
  tag(278, 3, 1, rows);
  tag(279, 4, strips, strips === 1 ? w * h * 2 : stripCountsAt);
  tag(284, 3, 1, 1);
  tag(339, 3, 1, opts.sampleFormat ?? 2);
  for (let y = 0; y < strips; y++) {
    u32(dataAt + y * rows * w * 2, stripOffsetsAt + y * 4);
    u32(w * Math.min(rows, h - rows * y) * 2, stripCountsAt + y * 4);
  }
  for (let i = 0; i < w * h; i++) {
    if (opts.sampleFormat === 1) u16(values[i]!, dataAt + i * 2);
    else i16(values[i]!, dataAt + i * 2);
  }
  const file = path.join(dir, 'signed.tif');
  await writeFile(file, opts.truncateBytes ? buf.subarray(0, buf.length - opts.truncateBytes) : buf);
  return file;
}

describe('rasters', () => {
  const dir = () => mkdtemp(path.join(os.tmpdir(), 'ssv-r-'));
  const values8 = [-8000, -6000, 100, 200, -4000, -2000, 300, 400];

  it('reads big-endian multi-row strips including the shorter last strip', async () => {
    const file = await signedTiff(await dir(), 2, 3, [-17, 4, -80, 70, 12, 5], { bigEndian: true, rowsPerStrip: 2 });
    expect(Array.from(await readBandFloat(file, 2, 3))).toEqual([-17, 4, -80, 70, 12, 5]);
  });

  it('rejects truncated TIFF directory entries and unsigned reads of another band', async () => {
    const file = await signedTiff(await dir(), 2, 2, [0, 0, 0, 0], { truncateBytes: 64 });
    await expect(readBandFloat(file, 1, 1)).rejects.toThrow(/truncated TIFF directory/);
    await expect(readBandFloat(file, 1, 1, 1, { unsigned16: true })).rejects.toThrow(/band zero/);
  });

  it('detects a signed sample after an unsigned first band, inline and out of line', async () => {
    const file = await signedTiff(await dir(), 2, 2, [0, 0, 0, 0]);
    const buf = await readFile(file);
    const formatTag = 10 + 10 * 12;
    for (const count of [2, 3]) {
      const mixed = Buffer.concat([buf, Buffer.alloc(6)]);
      mixed.writeUInt32LE(count, formatTag + 4);
      const at = count === 2 ? formatTag + 8 : buf.length;
      if (count === 3) mixed.writeUInt32LE(at, formatTag + 8);
      for (let i = 0; i < count; i++) mixed.writeUInt16LE(i === count - 1 ? 2 : 1, at + 2 * i);
      await writeFile(file, mixed);
      await expect(readBandFloat(file, 1, 1)).rejects.toThrow(/SampleFormat 1,(1,)?2/);
    }
  });

  it('throws when a signed TIFF is truncated mid-strip instead of reusing stale rows', async () => {
    const file = await signedTiff(await dir(), 4, 2, values8, { truncateBytes: 4 });
    await expect(readBandFloat(file, 2, 1)).rejects.toThrow(/strip|truncated|file/i);
  });

  it('throws when the target is larger than the signed source (no upsampling)', async () => {
    const file = await signedTiff(await dir(), 4, 2, values8);
    await expect(readBandFloat(file, 8, 4)).rejects.toThrow(/larger than the source|upsampl/i);
  });

  it('throws for a BigTIFF header rather than letting sharp drop the sign', async () => {
    const file = await signedTiff(await dir(), 4, 2, values8, { magic: 43 });
    await expect(readBandFloat(file, 2, 1)).rejects.toThrow(/BigTIFF/);
  });

  it('keeps the sign of signed 16-bit TIFF elevations when averaging down', async () => {
    const file = await signedTiff(await mkdtemp(path.join(os.tmpdir(), 'ssv-r-')), 4, 2, [-8000, -6000, 100, 200, -4000, -2000, 300, 400]);
    const v = await readBandFloat(file, 2, 1);
    expect(Array.from(v)).toEqual([-5000, 250]);
  });

  it('leaves signed TIFF NoData out before averaging', async () => {
    const file = await signedTiff(await dir(), 4, 2, [-32768, -32768, -32768, 200, -32768, -32768, 300, 400]);
    expect(Array.from(await readBandFloat(file, 2, 1, 0, { noData: -32768 }))).toEqual([NaN, 300]);
    expect(Array.from(await readBandFloat(file, 2, 1))).toEqual([-32768, -7967]);
  });

  it('leaves unsigned TIFF NoData out before averaging', async () => {
    const file = await signedTiff(await dir(), 4, 2, [65535, 65535, 65535, 200, 65535, 65535, 300, 400], { sampleFormat: 1 });
    expect(Array.from(await readBandFloat(file, 2, 1, 0, { unsigned16: true, noData: 65535 }))).toEqual([NaN, 300]);
  });

  it('keeps the full 0..65535 range of an unsigned 16-bit TIFF when asked (sharp would rescale it to 0..255)', async () => {
    const file = await signedTiff(await mkdtemp(path.join(os.tmpdir(), 'ssv-r-')), 4, 2, [60000, 40000, 100, 200, 20000, 2000, 300, 400], { sampleFormat: 1 });
    const v = await readBandFloat(file, 2, 1, 0, { unsigned16: true });
    expect(Array.from(v)).toEqual([30500, 250]);
  });

  it('refuses the unsigned reader for a signed TIFF and vice versa', async () => {
    const file = await signedTiff(await mkdtemp(path.join(os.tmpdir(), 'ssv-r-')), 4, 2, values8);
    await expect(readBandFloat(file, 2, 1, 0, { unsigned16: true })).rejects.toThrow(/not unsigned 16-bit/);
  });

  it('excludes zero fill before downsampling single-band imagery and keeps dark observations', async () => {
    const root = await dir();
    try {
      const file = path.join(root, 'coverage.tif');
      const row = [0, 0, 0, 120, 1, 1, 50, 150];
      await sharp(Buffer.from([...row, ...row]), { raw: { width: 8, height: 2, channels: 1 } })
        .toColourspace('b-w').tiff({ compression: 'none' }).toFile(file);
      expect(Array.from(await readBandFloat(file, 4, 1, 0, { noData: 0 }))).toEqual([NaN, 120, 1, 100]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  it('reads one band as floats at the requested size', async () => {
    const file = await gradientPng(await mkdtemp(path.join(os.tmpdir(), 'ssv-r-')));
    const v = await readBandFloat(file, 4, 2);
    expect(v.length).toBe(8);
    expect(v[3]!).toBeGreaterThan(v[0]!);
  });

  it('uses nearest resizing when asked so grayscale pixels are not blended', async () => {
    const file = await gradientPng(await dir());
    const values = await readBandFloat(file, 4, 2, 0, { kernel: 'nearest' });
    expect(new Set(values).size).toBe(4);
    expect(Array.from(values).every((value) => value % 32 === 0)).toBe(true);
  });

  it('writes WebP and reads RGB back', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ssv-r-'));
    const out = path.join(dir, 'o.webp');
    await writeWebp(new Uint8Array(4 * 2 * 3).fill(200), 4, 2, 3, out, { lossless: true });
    expect(await imageInfo(out)).toMatchObject({ width: 4, height: 2 });
    const rgb = await readRgb8(out, 4, 2);
    expect(rgb.length).toBe(24);
    expect(rgb[0]).toBe(200);
  });

  it('desaturates toward grey', () => {
    const out = desaturateRgb(Uint8Array.from([200, 100, 0]), 1);
    expect(out[0]).toBe(out[1]);
    expect(out[1]).toBe(out[2]);
  });
});
