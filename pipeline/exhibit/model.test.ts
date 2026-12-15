import { describe, expect, it } from 'vitest';
import { exhibitSphere, faceCentroidLonLat, vertexLonLat } from '../../src/core/exhibit/icosphere';
import { buildRockyModel, reliefExaggeration, vertexHeights } from './model';

const sphere = exhibitSphere();
const elevation = Float32Array.from({ length: 360 * 180 }, (_, i) => {
  const lon = (i % 360) - 179.5;
  const lat = 89.5 - Math.floor(i / 360);
  return 5000 * Math.max(0, 1 - Math.hypot(lon - 40, lat - 10) / 6);
});
const rgb = Uint8Array.from({ length: 3 * 360 * 180 }, (_, i) =>
  (Math.floor(i / 3) % 360 < 180 ? [32, 64, 128] : [192, 128, 64])[i % 3]!);
const mars = { bodyId: 'mars', radiusKm: 3396.19, elevation, colour: { kind: 'rgb', grid: rgb } } as const;

describe('rocky Exhibit models', () => {
  it('uses the actual stored height span for the relief factor', () => {
    expect(reliefExaggeration([-4000, 21000], 3396.19)).toBe(4);
    expect(reliefExaggeration([0, 5000], 6378.1366)).toBe(38);
    expect(reliefExaggeration([0, 0], 1000)).toBe(1);
    expect(() => buildRockyModel({ ...mars, elevation: new Float32Array(elevation.length) }, sphere)).toThrow(/mars: relief span 0 m is under 100 m/);
  });
  it('places the cone and both colours at the source longitudes', () => {
    const model = buildRockyModel(mars, sphere);
    const high = model.heightRangeM![1];
    expect(model.heightRangeM![0]).toBe(0);
    expect(high).toBeGreaterThan(3000);
    expect(high).toBeLessThan(5000);
    const peak = vertexLonLat(sphere, model.heightsM!.indexOf(high));
    expect(Math.hypot(peak.lonDeg - 40, peak.latDeg - 10)).toBeLessThan(2);
    expect(model.reliefExaggeration).toBe(reliefExaggeration(model.heightsM!, mars.radiusKm));
    for (let f = 0; f < model.faces.length; f++) {
      const { lonDeg } = faceCentroidLonLat(sphere, f);
      if (lonDeg > 1 && lonDeg < 179 && model.palette[model.faces[f]!] !== '#c08040') throw Error('Wrong east colour at face ' + f);
    }
    expect(model.palette).toContain('#204080');
  });
  it('fills missing heights and flattens the sea', () => {
    const grid = new Float32Array(elevation.length).fill(500);
    for (let y = 88; y <= 90; y++) grid.fill(NaN, y*360+178, y*360+181);
    const sea = Uint8Array.from(grid, (_, i) => i % 360 < 175 ? 255 : 0);
    const filled = vertexHeights(grid, sphere);
    expect(filled.filled).toBeGreaterThan(0);
    expect(new Set(filled.heightsM)).toEqual(new Set([500]));
    const result = vertexHeights(grid, sphere, { sea });
    for(let v = 0; v < result.heightsM.length; v++) {
      if(vertexLonLat(sphere,v).lonDeg < -6 && result.heightsM[v] !== 0) throw Error('Expected flat sea at vertex ' + v);
    }
  });
  it('reserves grey only for unobserved faces on a greyscale mosaic', () => {
    const grid = Float32Array.from(elevation, (_, i) => i >= 120 * 360 ? NaN : 1 + (i % 250));
    const model = buildRockyModel({ bodyId: 'charon', radiusKm: 606, colour: { kind: 'gray', grid } }, sphere);
    expect(model.noDataIndex).toBe(7);
    expect(model.palette[7]).toBe('#4a4a4a');
    expect(model.noDataFaces).toBeGreaterThan(0);
    expect(model.heightsM).toBeNull();
    expect(model.illustrative).toBe(false);
    for (let f = 0; f < model.faces.length; f++) {
      const { latDeg } = faceCentroidLonLat(sphere, f);
      if (latDeg < -32 && model.faces[f] !== 7) throw Error('Missing southern gap at face ' + f);
      if (latDeg > -29 && model.faces[f] === 7) throw Error('Lost observed terrain at face ' + f);
    }
  });
  it('quantizes radar brightness independently of its tint and reserves grey for unmapped faces', () => {
    const grid = Float32Array.from(elevation, (_, i) => Math.floor(i / 360) < 20 ? NaN : (i % 360) / 359);
    const model = buildRockyModel({ ...mars, bodyId: 'venus', colour: { kind: 'radar', grid, baseHex:'#e2c48e' } }, sphere);
    expect(model.noDataIndex).toBe(7);
    expect(model.palette[7]).toBe('#4a4a4a');
    expect(model.noDataFaces).toBeGreaterThan(0);
    for (let f = 0; f < model.faces.length; f++) {
      if (faceCentroidLonLat(sphere, f).latDeg > 72 && model.faces[f] !== 7) throw Error('Missing radar gap at face ' + f);
    }
    const endpoints = Float32Array.from(elevation, (_, i) => i%360 < 180 ? 0 : 1);
    const tinted = buildRockyModel({ ...mars, bodyId: 'venus', colour: { kind: 'radar', grid:endpoints, baseHex:'#e2c48e' } }, sphere);
    expect(tinted.palette).toContain('#e2c48e');
    expect(tinted.palette).toContain('#79684a');
  });
});
