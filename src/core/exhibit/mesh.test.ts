import { describe, expect, it } from 'vitest';
import { EXHIBIT_FACE_COUNT, EXHIBIT_VERTEX_COUNT, exhibitSphere, faceCentroidLonLat } from './icosphere';
import { exhibitMeshArrays, exhibitRadiusAt, placeholderMeshArrays, type ExhibitModel } from './mesh';

function model(height: number): ExhibitModel {
  return {
    bodyId: 'mars', heightsM: new Int16Array(EXHIBIT_VERTEX_COUNT).fill(height),
    faces: new Uint8Array(EXHIBIT_FACE_COUNT), palette: ['#000000', '#ffffff', '#ff0000', '#8008ff'],
    noDataIndex: null, reliefExaggeration: 2,
  };
}

describe('Exhibit mesh arrays', () => {
  it.each([[0, 1], [1000, 1.002]])('writes the displaced radius of each corner for height %i', (height, radius) => {
    const { positions } = exhibitMeshArrays(model(height), 1000);
    expect(positions).toHaveLength(EXHIBIT_FACE_COUNT * 9);
    let maxError = 0;
    for (let i = 0; i < positions.length; i += 3) {
      maxError = Math.max(maxError, Math.abs(Math.hypot(positions[i], positions[i + 1], positions[i + 2]) - radius));
    }
    expect(maxError).toBeLessThan(1e-6);
    expect(Array.from(positions.slice(0, 3))).toEqual([0, 0, Math.fround(radius)]);
  });

  it('writes the same linear RGB value at the three corners of each face', () => {
    const m = model(0);
    m.faces[7] = 3;
    const { colours } = exhibitMeshArrays(m, 1000);
    expect(colours).toHaveLength(EXHIBIT_FACE_COUNT * 9);
    for (let i = 7 * 9; i < 8 * 9; i += 3) {
      expect(colours[i]).toBeCloseTo(0.2158605, 6);
      expect(colours[i + 1]).toBeCloseTo(0.00242822, 6);
      expect(colours[i + 2]).toBe(1);
    }
    expect(colours[8 * 9]).toBe(0);
  });

  it('uses the same geometry for the placeholder and honours the display colour', () => {
    const placeholder = placeholderMeshArrays('#0080ff');
    const m = model(0);
    expect(placeholder.positions).toEqual(exhibitMeshArrays(m, 1000).positions);
    expect(placeholder.colours.slice(-3)).toEqual(Float32Array.of(0, Math.fround(0.21586050011389926), 1));
  });

  it('interpolates the same radii at the pole, at a centroid, and across the date line', () => {
    const m = model(0);
    const sphere = exhibitSphere();
    const heights = m.heightsM!;
    const face = 345;
    const [a, b, c] = sphere.faces.slice(face * 3, face * 3 + 3);
    heights[a] = -5000; heights[b] = 2000; heights[c] = 9000;
    heights[0] = 3200;
    expect(exhibitRadiusAt(m, 1000, 90, 117)).toBeCloseTo(1.0064, 9);
    const { latDeg, lonDeg } = faceCentroidLonLat(sphere, face);
    expect(exhibitRadiusAt(m, 1000, latDeg, lonDeg)).toBeCloseTo(1.004, 9);
    for (let i = 0; i < 200; i++) {
      const lat = (i * 37.17 % 180) - 90, lon = (i * 53.71 % 360) - 180;
      expect(Number.isFinite(exhibitRadiusAt(m, 1000, lat, lon))).toBe(true);
    }
    expect(exhibitRadiusAt(m, 1000, -6, -180)).toBe(exhibitRadiusAt(m, 1000, -6, 180));
    expect(exhibitRadiusAt({ ...m, heightsM: null, reliefExaggeration: null }, 1000, 45, 0)).toBe(1);
  });
});
