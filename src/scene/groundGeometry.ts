import { SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEG } from '../core/math/angles';

/** Subdivide the visible horizon around a two-metre observer. Use the same projection as the globe. */
export function groundGeometry(radius: number, latitude: number, longitude: number) {
  const globe = new SphereGeometry(1, 96, 64);
  const half = Math.min(Math.PI / 2, 4 * Math.sqrt(2 * .002 / radius));
  const lat = latitude * DEG;
  const south = Math.max(-Math.PI / 2, lat - half), north = Math.min(Math.PI / 2, lat + half);
  const phi = (longitude + 180) * DEG;
  const full = 2 * Math.PI;
  const width = Math.abs(lat) + half >= Math.PI / 2 ? Math.PI : Math.asin(Math.min(1, Math.sin(half) / Math.cos(lat)));
  // Split on the map seam so triangles always interpolate UVs on the same side.
  const parts = [globe];
  for (const offset of [-full, 0, full]) {
    const start = Math.max(0, phi - width + offset), end = Math.min(full, phi + width + offset);
    if (end - start < 1e-12) continue;
    const patch = new SphereGeometry(1, 128, 64, start, end - start, Math.PI / 2 - north, north - south);
    const uv = patch.attributes.uv!;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (start + uv.getX(i) * (end - start)) / full, .5 + (south + uv.getY(i) * (north - south)) / Math.PI);
    }
    parts.push(patch);
  }
  const combined = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return combined.rotateX(Math.PI / 2);
}
