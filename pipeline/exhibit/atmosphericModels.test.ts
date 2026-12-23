import { expect, it } from 'vitest';
import { exhibitSphere, faceAt, faceCentroidLonLat, icosphere } from '../../src/core/exhibit/icosphere';
import { surfaceDirection } from '../../src/core/frames/surfacePoint';
import { MAP_COVERAGE } from '../../src/scene/materials/mapGaps';
import { buildGiantModel, buildSunModel, hash32, rowColours, SUN_GRANULE_LEVEL, UNMAPPED_LAT } from './atmosphericModels';
import { GRID } from './grids';
import { hexToOklab } from './oklab';

const sphere = exhibitSphere();

it('uses latitude bands for the giant colours', () => {
  const outer = [64, 112, 160];
  const inner = [160, 112, 64];
  const equator = [216, 192, 160];
  const colour = Uint8Array.from({ length: GRID.width * GRID.height * 3 }, (_, i) => {
    const lat = 89.5 - Math.floor(i / (GRID.width * 3));
    return (Math.abs(lat) > 45 ? outer : Math.abs(lat) > 15 ? inner : equator)[i % 3]!;
  });
  const model = buildGiantModel({ bodyId: 'jupiter', colour }, sphere);
  expect(new Set(model.palette)).toEqual(new Set(['#4070a0', '#a07040', '#d8c0a0']));
  expect(model.heightsM).toBeNull();
  expect(model.reliefExaggeration).toBeNull();
  expect(model.noDataIndex).toBeNull();
  expect(model.faces[faceAt(sphere, 60, 10).face]).toBe(model.faces[faceAt(sphere, -60, -50).face]);
  expect(model.palette[model.faces[faceAt(sphere, 0, 10).face]!]).toBe('#d8c0a0');
});

it('uses only pixels with luma at least eight and requires at least half a row', () => {
  const grid = new Uint8Array(GRID.width * GRID.height * 3).fill(8);
  grid.fill(0, 0, GRID.width * 3 * 0.6);
  const second = GRID.width * 3;
  grid.fill(7, second, second + GRID.width * 3 / 2);
  const { lab, noData } = rowColours(grid);
  expect(noData[0]).toBe(1);
  expect(noData[1]).toBe(0);
  expect(noData[2]).toBe(0);
  hexToOklab('#080808').forEach((channel, index) => expect(lab[3 + index]).toBeCloseTo(channel, 12));
});

it('uses the no-data colour across the unmapped half of Uranus', () => {
  const colour = new Uint8Array(GRID.width * GRID.height * 3).fill(128);
  const model = buildGiantModel({ bodyId: 'uranus', colour }, sphere);
  expect(model.noDataIndex).toBe(model.palette.length - 1);
  expect(model.palette[model.noDataIndex!]).toBe('#4a4a4a');
  let gaps = 0;
  model.faces.forEach((index, face) => {
    const lat = faceCentroidLonLat(sphere, face).latDeg;
    const missing = index === model.noDataIndex;
    if (lat < -1 && !missing || lat > 1 && missing) throw new Error('Wrong coverage at latitude ' + lat);
    if (missing) gaps++;
  });
  expect(model.noDataFaces).toBe(gaps);
});

it('matches the OPAL coverage range used by the Explore materials', () => {
  for (const [body, edge] of [['uranus', 0], ['neptune', 32.4]] as const) {
    const [low, high] = MAP_COVERAGE[body]!;
    for (const lat of [edge - 1, edge + 1]) {
      const v = 0.5 + lat / 180;
      expect(UNMAPPED_LAT[body]!(lat)).toBe(v < low || v > high);
    }
    expect(UNMAPPED_LAT[body]!(edge)).toBe(false);
  }
});

it('mixes the granule index in unsigned 32-bit arithmetic', () => {
  const mix = (x: number) => Math.imul((x >>> 16) ^ x, 0x45d9f3b);
  const x = mix(mix(1));
  expect(hash32(0)).toBe(0);
  expect(hash32(1)).toBe(((x >>> 16) ^ x) >>> 0);
});

it('uses eight shades with a repeatable index for each Sun granule', () => {
  const base = '#ffd27a';
  const model = buildSunModel(base, sphere);
  const [lightness] = hexToOklab(base);
  expect(model.palette).toHaveLength(8);
  expect(Math.abs(hexToOklab(model.palette[0]!)[0] - lightness * 0.72)).toBeLessThan(1e-3);
  expect(Math.abs(hexToOklab(model.palette[7]!)[0] - lightness)).toBeLessThan(1e-3);
  expect(model.illustrative).toBe(true);
  expect(model.noDataIndex).toBeNull();
  expect(model.faces).toEqual(buildSunModel(base, sphere).faces);
  expect(model.faces.every(index => index < 8)).toBe(true);

  const { positions } = icosphere(SUN_GRANULE_LEVEL);
  expect(positions.length / 3).toBe(162);
  const seen = new Set<number>();
  model.faces.forEach((shade, face) => {
    const { latDeg, lonDeg } = faceCentroidLonLat(sphere, face);
    const [x, y, z] = surfaceDirection(latDeg, lonDeg);
    let nearest = 0, best = -Infinity, next = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const dot = x * positions[i]! + y * positions[i + 1]! + z * positions[i + 2]!;
      if (dot > best) {
        next = best;
        best = dot;
        nearest = i / 3;
      } else {
        next = Math.max(next, dot);
      }
    }
    // Converting via latitude and longitude can round differently at exact boundaries.
    if (best - next < 1e-12) return;
    if (shade !== hash32(nearest) % 8) throw new Error('Wrong shade for Sun granule ' + nearest);
    seen.add(nearest);
  });
  expect(seen.size).toBe(162);
});
