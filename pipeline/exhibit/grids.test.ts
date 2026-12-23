import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { icosphere, vertexNeighbours } from '../../src/core/exhibit/icosphere';
import { boxAverage, ELEVATION_INPUTS, fillMissing, GRID, readRadarGrid, sampleBilinear } from './grids';

describe('Exhibit grids', () => {
  it('averages valid source pixels and keeps fully unmapped cells missing', () => {
    const values = Float32Array.of(
      0, 0, 0, 4,
      0, 0, 6, 8,
      2, 4, 1, 3,
      6, 8, 5, 7,
    );
    expect(Array.from(boxAverage(values, 4, 4, 2, 2, (v) => v === 0))).toEqual([NaN, 6, 5, 4]);
  });

  it('uses north-first rows and eastward columns at pixel centres and clamps at the poles', () => {
    const values = Float32Array.of(10, 20, 30, 40, 50, 60, 70, 80);
    expect(sampleBilinear(values, 4, 2, -135, 45)).toBe(10);
    expect(sampleBilinear(values, 4, 2, -90, 45)).toBe(15);
    expect(sampleBilinear(values, 4, 2, -135, 90)).toBe(10);
    expect(sampleBilinear(values, 4, 2, -135, -90)).toBe(50);
  });

  it('blends across the longitude seam', () => {
    const values = Float32Array.of(10, 20, 30, 40);
    expect(sampleBilinear(values, 4, 1, 179.9, 0)).toBeCloseTo(25 + 30 / 900);
    expect(sampleBilinear(values, 4, 1, -180.1, 0)).toBeCloseTo(25 + 30 / 900);
  });

  it('renormalises weights around a missing corner', () => {
    expect(sampleBilinear(Float32Array.of(2, NaN, 6, 10), 2, 2, -45, 0)).toBeCloseTo(34 / 7);
    expect(sampleBilinear(Float32Array.of(NaN, 2, 6, 10), 2, 2, -90, 45)).toBe(6);
    expect(sampleBilinear(new Float32Array(4).fill(NaN), 2, 2, 0, 0)).toBeNaN();
  });

  it('reads channels separately from interleaved grids', () => {
    expect(sampleBilinear(Uint8Array.of(10, 20, 30, 40, 50, 60), 2, 1, 0, 0, 3, 1)).toBe(35);
  });

  it('fills missing elevations from the icosphere neighbours and counts them', () => {
    const neighbours = vertexNeighbours(icosphere(1));
    const heights = new Float64Array(neighbours.length).fill(10);
    heights[0] = NaN;
    expect(fillMissing(heights, neighbours)).toBe(1);
    expect(heights[0]).toBe(10);
    expect(() => fillMissing(heights.fill(NaN), neighbours)).toThrow(/missing/i);
  });

  it('reads a radar grid without letting unmapped pixels dilute measured brightness', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ssv-radar-'));
    try {
      const file = path.join(dir, 'radar.png');
      const width = GRID.width * 4;
      const height = GRID.height * 4;
      const pixels = Buffer.alloc(width * height);
      pixels[4] = 64;
      pixels[5] = 192;
      await sharp(pixels, { raw: { width, height, channels: 1 } }).png().toFile(file);
      const grid = await readRadarGrid(file);
      expect(grid[0]).toBeNaN();
      expect(grid[1]).toBeCloseTo(128 / 255);
      expect(grid[2]).toBeNaN();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('converts the Moon DEM datum to metres', () => {
    const { scale, offset } = ELEVATION_INPUTS.moon;
    expect(20000 * scale + offset).toBe(0);
  });
});
