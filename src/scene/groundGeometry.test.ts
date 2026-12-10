import { describe, expect, it } from 'vitest';
import { surfaceDirection } from '../core/frames/surfacePoint';
import { groundGeometry, groundMeshOffset } from './groundGeometry';
import { IDENTITY } from '../core/math/mat3';

const EARTH_KM = 6378.137;

describe('ground cap', () => {
  for (const [lat, lon] of [[-89, 0], [-89, 180], [35, -120], [0, 179.99], [-90, 0]] as const) {
    it(`holds only the fine cap, stored relative to the site, at ${lat}, ${lon}`, () => {
      const g = groundGeometry(EARTH_KM, lat, lon);
      const site = surfaceDirection(lat, lon);
      const position = g.attributes.position!;
      const uv = g.attributes.uv!;
      // No globe under the cap: every vertex lies within the cap (a latitude-longitude box four horizon distances wide, from a 2 m eye).
      const capRad = 4 * Math.sqrt(2 * 0.002 / EARTH_KM);
      for (let i = 0; i < position.count; i++) {
        const p = [position.getX(i), position.getY(i), position.getZ(i)];
        expect(Math.hypot(p[0]!, p[1]!, p[2]!)).toBeLessThan(capRad * Math.SQRT2 * 1.1);
        // The shader rebuilds the unit vector as position + site; float32 relative storage keeps it to well under a millimetre.
        const unit = [p[0]! + site[0], p[1]! + site[1], p[2]! + site[2]];
        const latitude = Math.asin(Math.max(-1, Math.min(1, unit[2]!)));
        const longitude = Math.atan2(unit[1]!, unit[0]!);
        const errorM = Math.abs(Math.hypot(unit[0]!, unit[1]!, unit[2]!) - 1) * EARTH_KM * 1e3;
        const fromSiteM = Math.hypot(p[0]!, p[1]!, p[2]!) * EARTH_KM * 1e3;
        // A millimetre at the site, growing by a micrometre per metre outward (unit vectors in float32 would be about 0.4 m off).
        expect(errorM).toBeLessThan(1e-3 + 1e-6 * fromSiteM);
        // The globe's own texture projection: u from the longitude (0 at 180° W), v from the latitude.
        const u = uv.getX(i), v = uv.getY(i);
        expect(Math.abs(v - (0.5 + latitude / Math.PI))).toBeLessThan(1e-6);
        if (Math.cos(latitude) > 1e-6) {
          const du = Math.abs(u - (longitude + Math.PI) / (2 * Math.PI));
          expect(Math.min(du, Math.abs(du - 1))).toBeLessThan(1e-6);
        }
      }
      g.dispose();
    });
  }

  it('offsets the mesh to the site in float64 so the drawn translation is the small remainder', () => {
    const site = surfaceDirection(-89, 0);
    const offset = groundMeshOffset(IDENTITY, [EARTH_KM, EARTH_KM, 6356.752], -89, 0);
    expect(offset[0]).toBeCloseTo(site[0] * EARTH_KM, 12);
    expect(offset[2]).toBeCloseTo(site[2] * 6356.752, 12);
  });
});
