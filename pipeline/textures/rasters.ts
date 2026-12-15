import { open as openFile } from 'node:fs/promises';
import sharp from 'sharp';

sharp.cache(false);

const open = (file: string) => sharp(file, { limitInputPixels: false });

interface SignedTiff {
  width: number;
  height: number;
  rowsPerStrip: number;
  littleEndian: boolean;
  signed: boolean;
  stripOffsets: number[];
}

/**
 * libvips (via sharp) clamps signed 16-bit GeoTIFF elevations to 0 when it converts the grey16 raster, which destroys every
 * below-datum value (Mars and Mercury DEMs). This probes a classic little- or big-endian TIFF header and returns the strip layout
 * only for uncompressed, single-band, signed 16-bit strip data; every other file is left to sharp.
 */
async function probeSignedTiff(file: string, want: 'signed' | 'unsigned' = 'signed'): Promise<SignedTiff | null> {
  const fh = await openFile(file, 'r');
  try {
    const fileSize = (await fh.stat()).size;
    async function bytesAt(at: number, length: number): Promise<Buffer> {
      if (at + length > fileSize) throw new Error(`${file}: truncated TIFF directory at ${at}`);
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await fh.read(buffer, 0, length, at);
      if (bytesRead !== length) throw new Error(`${file}: short TIFF directory read at ${at}`);
      return buffer;
    }
    const head = await bytesAt(0, 8);
    const mark = head.toString('ascii', 0, 2);
    if (mark !== 'II' && mark !== 'MM') return null;
    const le = mark === 'II';
    const u16 = (b: Buffer, o: number) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (b: Buffer, o: number) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const version = u16(head, 2);
    if (version === 43) throw new Error(`${file}: BigTIFF is not supported by the signed-elevation reader; sharp would silently drop the sign`);
    if (version !== 42) throw new Error(`${file}: unrecognised TIFF version ${version}`);
    const ifd = u32(head, 4);
    const countBuf = await bytesAt(ifd, 2);
    const n = u16(countBuf, 0);
    const entries = await bytesAt(ifd + 2, n * 12);
    const tags = new Map<number, { type: number; count: number; valueAt: number }>();
    for (let i = 0; i < n; i++) tags.set(u16(entries, i * 12), { type: u16(entries, i * 12 + 2), count: u32(entries, i * 12 + 4), valueAt: i * 12 + 8 });
    const scalar = (id: number, fallback: number): number => {
      const t = tags.get(id);
      if (!t) return fallback;
      return t.type === 3 ? u16(entries, t.valueAt) : u32(entries, t.valueAt);
    };
    const format = tags.get(339);
    let formats = [1]; // TIFF defaults to unsigned integers.
    if (format) {
      if (format.type !== 3 || !format.count || format.count > 65535) throw new Error(`${file}: invalid SampleFormat`);
      const size = format.count * 2;
      const data = size <= 4 ? entries.subarray(format.valueAt) : await bytesAt(u32(entries, format.valueAt), size);
      formats = Array.from({ length: format.count }, (_, i) => u16(data, 2 * i));
    }
    if (want === 'signed' && !formats.includes(2)) return null;
    if (!formats.every(value => value === (want === 'unsigned' ? 1 : 2)) || scalar(258, 8) !== 16) {
      throw new Error(`${file}: not ${want} 16-bit single-band data (SampleFormat ${formats.join(',')})`);
    }
    if (scalar(259, 1) !== 1 || scalar(277, 1) !== 1 || tags.has(322)) {
      throw new Error(`${file}: 16-bit TIFF is compressed, multi-band or tiled; add a reader before using it`);
    }
    const width = scalar(256, 0);
    const height = scalar(257, 0);
    const rowsPerStrip = Math.min(scalar(278, height), height);
    const offsetsTag = tags.get(273);
    if (!offsetsTag) throw new Error(`${file}: TIFF has no StripOffsets`);
    const stripOffsets: number[] = [];
    const size = offsetsTag.type === 3 ? 2 : 4;
    if (offsetsTag.count * size <= 4) {
      for (let i = 0; i < offsetsTag.count; i++) stripOffsets.push(size === 2 ? u16(entries, offsetsTag.valueAt + i * 2) : u32(entries, offsetsTag.valueAt));
    } else {
      const arr = await bytesAt(u32(entries, offsetsTag.valueAt), offsetsTag.count * size);
      for (let i = 0; i < offsetsTag.count; i++) stripOffsets.push(size === 2 ? u16(arr, i * 2) : u32(arr, i * 4));
    }
    if (width <= 0 || height <= 0 || rowsPerStrip <= 0) throw new Error(`${file}: TIFF has invalid dimensions`);
    const expectedStrips = Math.ceil(height / rowsPerStrip);
    if (stripOffsets.length !== expectedStrips) throw new Error(`${file}: TIFF has ${stripOffsets.length} strips, expected ${expectedStrips}`);
    return { width, height, rowsPerStrip, littleEndian: le, signed: want === 'signed', stripOffsets };
  } finally {
    await fh.close();
  }
}

/** Area-average (box filter) of a signed 16-bit TIFF to width x height, keeping negative values. Rows stream one strip at a time. */
async function readSignedTiffFloat(file: string, tiff: SignedTiff, width: number, height: number, noData?: number): Promise<Float32Array> {
  if (width > tiff.width || height > tiff.height) {
    throw new Error(`${file}: requested ${width}x${height} is larger than the source ${tiff.width}x${tiff.height}; the box filter does not upsample`);
  }
  const sum = new Float64Array(width * height);
  const count = new Uint32Array(width * height);
  const colBin = new Uint32Array(tiff.width);
  for (let x = 0; x < tiff.width; x++) colBin[x] = Math.min(width - 1, Math.floor((x * width) / tiff.width));
  const fh = await openFile(file, 'r');
  try {
    const fileSize = (await fh.stat()).size;
    const buf = Buffer.alloc(tiff.width * tiff.rowsPerStrip * 2);
    for (let s = 0; s < tiff.stripOffsets.length; s++) {
      const rows = Math.min(tiff.rowsPerStrip, tiff.height - s * tiff.rowsPerStrip);
      const wanted = tiff.width * rows * 2;
      const at = tiff.stripOffsets[s]!;
      if (at + wanted > fileSize) throw new Error(`${file}: strip ${s} (${at}+${wanted} bytes) lies beyond the end of the file (${fileSize} bytes); the download is truncated`);
      const { bytesRead } = await fh.read(buf, 0, wanted, at);
      if (bytesRead !== wanted) throw new Error(`${file}: short read on strip ${s}: ${bytesRead} of ${wanted} bytes`);
      for (let r = 0; r < rows; r++) {
        const y = s * tiff.rowsPerStrip + r;
        const rowBase = Math.min(height - 1, Math.floor((y * height) / tiff.height)) * width;
        for (let x = 0; x < tiff.width; x++) {
          const o = (r * tiff.width + x) * 2;
          const v = tiff.signed ? (tiff.littleEndian ? buf.readInt16LE(o) : buf.readInt16BE(o)) : tiff.littleEndian ? buf.readUInt16LE(o) : buf.readUInt16BE(o);
          if (v === noData) continue;
          const i = rowBase + colBin[x]!;
          sum[i] = sum[i]! + v;
          count[i] = count[i]! + 1;
        }
      }
    }
  } finally {
    await fh.close();
  }
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    if (!count[i] && noData === undefined) throw new Error(`${file}: output cell ${i} received no source samples`);
    out[i] = sum[i]! / count[i]!;
  }
  return out;
}

// Average only observed pixels. Resizing first mixes the fill value into genuine dark terrain.
// A wholly missing cell remains NaN for the renderer-specific gap treatment.
async function maskedGray8(file: string, width: number, height: number, noData: number): Promise<Float32Array> {
  const { width: w, height: h, channels, depth } = await imageInfo(file);
  if (channels !== 1 || depth !== 'uchar' || width > w || height > h) {
    throw Error(file + ': expected a single-band 8-bit mosaic at least as large as the output');
  }
  const raw = await open(file).greyscale().raw().toBuffer();
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.round(y * h / height), bottom = Math.round((y + 1) * h / height);
    for (let x = 0; x < width; x++) {
      const left = Math.round(x * w / width), right = Math.round((x + 1) * w / width);
      let sum = 0, count = 0;
      for (let row = top; row < bottom; row++) {
        for (let i = row * w + left; i < row * w + right; i++) {
          const value = raw[i]!;
          if (value !== noData) { sum += value; count++; }
        }
      }
      out[y * width + x] = count ? sum / count : NaN;
    }
  }
  return out;
}

/** One band as floats. Masked mosaics and 16-bit strips use box means. Other rasters use the sharp kernel. */
export async function readBandFloat(file: string, width: number, height: number, band: 0 | 1 | 2 | 3 = 0, opts: { unsigned16?: boolean; noData?: number; kernel?: 'lanczos3' | 'nearest' } = {}): Promise<Float32Array> {
  if (opts.unsigned16 && band !== 0) throw new Error(`${file}: unsigned16 requires band zero`);
  if (band === 0) {
    const layout = await probeSignedTiff(file, opts.unsigned16 ? 'unsigned' : 'signed');
    if (layout) return readSignedTiffFloat(file, layout, width, height, opts.noData);
    if (opts.unsigned16) throw new Error(`${file}: expected an unsigned 16-bit TIFF`);
  }
  if (opts.noData !== undefined) {
    if (band !== 0 || opts.kernel) throw Error(file + ': masked mosaics require band zero and box averaging');
    return maskedGray8(file, width, height, opts.noData);
  }
  const { data, info } = await open(file)
    .extractChannel(band)
    .resize(width, height, { fit: 'fill', kernel: opts.kernel ?? 'lanczos3' })
    .raw({ depth: 'float' })
    .toBuffer({ resolveWithObject: true });
  return new Float32Array(data.buffer, data.byteOffset, info.width * info.height);
}

/** sRGB 8-bit RGB at the requested size (alpha removed, 16-bit sources converted). */
export async function readRgb8(file: string, width: number, height: number): Promise<Uint8Array> {
  const { data } = await open(file)
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw({ depth: 'uchar' })
    .toBuffer({ resolveWithObject: true });
  return new Uint8Array(data.buffer, data.byteOffset, width * height * 3);
}

export async function writeWebp(raw: Uint8Array, width: number, height: number, channels: 1 | 2 | 3 | 4, out: string, opts: { lossless?: boolean; quality?: number }): Promise<void> {
  await sharp(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength), { raw: { width, height, channels } })
    .webp(opts.lossless ? { lossless: true } : { quality: opts.quality ?? 90 })
    .toFile(out);
}

export function desaturateRgb(rgb: Uint8Array, amount: number): Uint8Array {
  const out = new Uint8Array(rgb.length);
  for (let i = 0; i < rgb.length; i += 3) {
    const grey = 0.2126 * rgb[i]! + 0.7152 * rgb[i + 1]! + 0.0722 * rgb[i + 2]!;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(rgb[i + c]! + (grey - rgb[i + c]!) * amount);
  }
  return out;
}

export async function imageInfo(file: string): Promise<{ width: number; height: number; channels: number; depth: string }> {
  const m = await open(file).metadata();
  return { width: m.width ?? 0, height: m.height ?? 0, channels: m.channels ?? 0, depth: String(m.depth) };
}

export function labelLongitude(label: string): { direction: 'east' | 'west'; min: number; max: number } {
  const group = label.match(/^\s*Group\s*=\s*Mapping\s*$([\s\S]*?)^\s*End_Group\b/im)?.[1];
  const field = (key: string) => group?.match(new RegExp('^\\s*' + key + '\\s*=\\s*([^\\s]+)', 'im'))?.[1];
  const direction = field('LongitudeDirection');
  const min = Number(field('MinimumLongitude')), max = Number(field('MaximumLongitude'));
  if (!['SimpleCylindrical', 'Equirectangular'].includes(field('ProjectionName') ?? '') ||
      Number(field('MinimumLatitude')) !== -90 || Number(field('MaximumLatitude')) !== 90 ||
      (direction !== 'PositiveEast' && direction !== 'PositiveWest') || max - min !== 360) {
    throw new Error('Expected a global cylindrical ISIS mapping group');
  }
  return { direction: direction === 'PositiveEast' ? 'east' : 'west', min, max };
}

/** Both map projections have east to the right. A west-positive label describes the right edge as its minimum. */
export function lonOffsetFromLabel({ direction, min, max }: ReturnType<typeof labelLongitude>): number {
  const leftEast = direction === 'east' ? min : -max;
  return ((leftEast + 180) % 360 + 360) % 360;
}
