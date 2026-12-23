import { filterCatalog } from '../core/catalog/bodyFilters';
import { describe, expect, it } from 'vitest';
import { orbitPolylineInto } from '../core/ephemeris/conic';
import { hasSolarOrbit, solarOrbitAt } from '../core/ephemeris/solarOrbit';
import { evaluateTable, tableRange } from '../core/ephemeris/tables';
import { DEG } from '../core/math/angles';
import { add, distance, sub } from '../core/math/vec3';
import { AU_KM } from '../core/units';
import { makeDwarfCatalog } from '../test/dwarfCatalog';
import { labelSafeRect, topFit, topSystemFit } from './topDown';

const catalog = makeDwarfCatalog();
const tables = catalog.ephemerisTables;
const solar = catalog.bodies.filter(hasSolarOrbit);
const paths = solar.filter(b => b.orbit.type === 'table');
const { fromJdTdb, toJdTdb } = tableRange(tables.get('eris')!);
const jd = 2461317.5;
const square = { left: 0, top: 0, width: 720, height: 720 };
const fov = 50 * DEG;
const fitDistance = (id: string, date: number, orbits: boolean, moons: boolean) =>
  topSystemFit(catalog, id, date, orbits, moons, fov, square, square).distance;
const radiusFit = (id: string) => topFit(catalog.bodyById.get(id)!.shape.equatorialRadiusKm, fov, square, square).distance;

it('includes the six Sun-centred tables alongside planets, with Charon on the moon layer', () => {
  expect(solar.map(b => b.id)).toEqual(['earth', 'jupiter', 'pluto', 'ceres', 'vesta', 'eris', 'makemake', 'haumea']);
  expect(fitDistance('sun', jd, false, true)).toBe(radiusFit('sun'));
  expect(fitDistance('pluto', jd, false, true)).toBeGreaterThan(topFit(19000, fov, square, square).distance);
  expect(fitDistance('pluto', jd, true, false)).toBe(radiusFit('pluto'));
  expect(fitDistance('pluto', toJdTdb + 1, true, true)).toBe(radiusFit('pluto'));
});

it('drops missing and expired paths and retains the planet fit', () => {
  for (const b of paths) {
    expect(solarOrbitAt(b, new Map(), jd)).toBeNull();
    expect(solarOrbitAt(b, tables, fromJdTdb - 1)).toBeNull();
    expect(solarOrbitAt(b, tables, toJdTdb + 1)).toBeNull();
  }
  for (const t of [fromJdTdb - 1, toJdTdb + 1]) {
    const au = fitDistance('sun', t, true, true) / topFit(AU_KM, fov, square, square).distance;
    expect(au).toBeGreaterThan(5);
    expect(au).toBeLessThan(6);
  }
});

describe.each([fromJdTdb, 2451545, jd, toJdTdb])('solar orbits at JD %f', date => {
  const vertices = new Float32Array(361 * 3);
  it('starts each line on its table position even in a close camera frame', () => {
    for (const b of paths) {
      const p = evaluateTable(tables.get(b.id)!, date)!;
      const camera = add(p, [123, 456, 7890]);
      const at = solarOrbitAt(b, tables, date)!;
      orbitPolylineInto(at.conic, at.eccentricAnomalyRad, 360, vertices, camera);
      expect(distance([vertices[0]!, vertices[1]!, vertices[2]!], sub(p, camera)), b.id).toBeLessThan(0.001);
    }
  });

  it.each([
    { width: 1280, height: 720, free: { left: 16, top: 180, width: 860, height: 380 } },
    { width: 390, height: 844, free: { left: 12, top: 210, width: 366, height: 390 } },
  ])('fits every orbit vertex between panels at $width px', viewport => {
    const safe = labelSafeRect(viewport.free);
    const fit = topSystemFit(catalog, 'sun', date, true, false, fov, viewport, safe);
    expect(fit.distance).toBeLessThan(topFit(90 * AU_KM, fov, viewport, safe).distance);
    expect(topSystemFit(catalog, 'sun', date, true, false, fov, viewport, safe, 5000).distance).toBe(5000);
    const focal = viewport.height / (2 * Math.tan(fov / 2));
    for (const b of paths) {
      const at = solarOrbitAt(b, tables, date)!;
      orbitPolylineInto(at.conic, at.eccentricAnomalyRad, 360, vertices, [fit.x, fit.y, fit.distance]);
      let margin = Infinity;
      for (let i = 0; i < vertices.length; i += 3) {
        const depth = -vertices[i + 2]!;
        const x = viewport.width / 2 + vertices[i]! * focal / depth;
        const y = viewport.height / 2 - vertices[i + 1]! * focal / depth;
        margin = Math.min(margin, depth, x - safe.left, safe.left + safe.width - x, y - safe.top, safe.top + safe.height - y);
      }
      expect(margin, b.id).toBeGreaterThan(0);
    }
  });
});

it('fits visible Charon around the hidden Pluto centre even with orbit lines off', () => {
  const visible = filterCatalog(catalog, { parent: 'pluto' }, 'all', jd);
  const fit = topSystemFit(visible, 'pluto', jd, false, false, fov, square, square, undefined,
    new Map([['pluto', [1e9, 0, 0]], ['charon', [1e9 + 19000, 0, 0]]]));
  expect(fit.distance).toBeGreaterThan(topFit(19000, fov, square, square).distance);
  expect(fit.distance).toBeLessThan(topFit(21000, fov, square, square).distance);
});
