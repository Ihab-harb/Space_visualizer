import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BodiesFileSchema, EphemerisTableSchema, type EphemerisTable } from '../../core/catalog/schema';
import { apply, transpose } from '../../core/math/mat3';
import { cross, length, normalize, scale, sub, type Vec3 } from '../../core/math/vec3';
import { rayHitsEllipsoid } from '../../core/shadows/eclipse';
import { createFrameState, updateBodies } from '../frameState';
import { makeEarth, makeJupiter, makeMoon, makeSun } from '../../test/fixtures';
import { computeBodyFrameUniforms, retainPossibleShadows } from './bodyUniforms';
import { createOccluderBuffer, pickOccluders } from './useBodyUniforms';

describe('pickOccluders', () => {
  it('returns only sunward bodies, excluding the receiver and the Sun', () => {
    const bodies = [makeSun(), makeEarth(), makeJupiter()];
    const positions = new Map<string, Vec3>([['sun', [0, 0, 0]], ['earth', [1.5e8, 0, 0]], ['jupiter', [7.8e8, 0, 0]]]);
    expect(pickOccluders('earth', bodies, positions, positions.get('sun')!, new Set()).map((o) => o.id)).toEqual([]);
  });
});

describe('pickOccluders ordering and limits', () => {
  const mk = (id: string, category: 'star' | 'planet' = 'planet') => ({ ...makeEarth(), id, category });
  const bodies = [mk('sun', 'star'), mk('self'), mk('far'), mk('near'), mk('mid'), mk('mid2'), mk('mid3'), mk('nopos')];
  const positions = new Map<string, Vec3>([
    ['sun', [1000000, 1000000, 1000000]],
    ['self', [0, 0, 0]],
    ['far', [900, 0, 0]],
    ['near', [10, 0, 0]],
    ['mid', [30, 0, 0]],
    ['mid2', [0, 50, 0]],
    ['mid3', [0, 0, 70]],
  ]);

  it('orders equal radii by distance, caps at 4 by default, excludes self, Sun and bodies without a position', () => {
    expect(pickOccluders('self', bodies, positions, positions.get('sun')!, new Set()).map((o) => o.id)).toEqual(['near', 'mid', 'mid2', 'mid3']);
  });

  it('honours an explicit smaller max', () => {
    expect(pickOccluders('self', bodies, positions, positions.get('sun')!, new Set(), 2).map((o) => o.id)).toEqual(['near', 'mid']);
  });

  it('returns [] when the body itself has no position', () => {
    expect(pickOccluders('nopos', bodies, positions, positions.get('sun')!, new Set())).toEqual([]);
  });
});

describe('pickOccluders for the Earth–Moon pair', () => {
  // 2024-04-08 geometry, roughly: the Moon between Earth and the Sun.
  const bodies = [makeSun(), makeEarth(), makeMoon(), makeJupiter()];
  const positions = new Map<string, Vec3>([['sun', [0, 0, 0]], ['earth', [1.4e8, 4.9e7, 0]], ['moon', [1.4e8 - 3.4e5, 4.9e7 - 1.2e5, 1e3]], ['jupiter', [7.8e8, 0, 0]]]);

  it('puts Earth first at full Moon, flagged as having an atmosphere', () => {
    const fullMoon = new Map(positions).set('moon', [1.4e8 + 3.4e5, 4.9e7 + 1.2e5, 1e3]);
    const first = pickOccluders('moon', bodies, fullMoon, positions.get('sun')!, new Set())[0]!;
    expect(first.id).toBe('earth');
    expect(first.atmosphere).toBe(true);
    expect(first.radiusKm).toBe(makeEarth().shape.equatorialRadiusKm);
  });
  it('puts the Moon first for Earth, flagged as airless', () => {
    const first = pickOccluders('earth', bodies, positions, positions.get('sun')!, new Set())[0]!;
    expect(first.id).toBe('moon');
    expect(first.atmosphere).toBe(false);
    expect(first.radiusKm).toBe(makeMoon().shape.equatorialRadiusKm);
  });
});

it('ranks Io above a nearer small moon and reuses slots while excluding unknown and antisunward moons', () => {
  const moon = makeMoon();
  const satellite = (id: string, radius: number) => ({ ...moon, id, shape: { ...moon.shape, equatorialRadiusKm: radius } });
  const bodies = [makeJupiter(), satellite('small', 20), satellite('io', 1821), satellite('behind', 2500), satellite('unknown', 3000)];
  const positions = new Map<string, Vec3>([
    ['jupiter', [0, 0, 0]], ['small', [100000, 0, 0]], ['io', [421800, 0, 0]],
    ['behind', [-100000, 0, 0]], ['unknown', [110000, 0, 0]],
  ]);
  expect(pickOccluders('jupiter', bodies, positions, [7e8, 0, 0], new Set(['unknown']), 1)[0]?.id).toBe('io');
  const buffer = createOccluderBuffer(4);
  const pick = () => pickOccluders('jupiter', bodies, positions, [7e8, 0, 0], new Set(['unknown']), 4, buffer);
  const first = pick();
  expect(first.map(o => o.id)).toEqual(['io', 'small']);
  const slot = first[0];
  positions.set('io', [-421800, 0, 0]);
  expect(pick()).toBe(first);
  expect(first.map(o => o.id)).toEqual(['small']);
  expect(first[0]).toBe(slot);
});

// Find the first central Io transit of 2026 on the hourly grid, using the same tables as the scene.
// The 0.32-radius cut leaves enough room around the shadow in the close-up.
it('puts Io first at the reference shadow transit and the Moon first at the 2024 solar eclipse', () => {
  const read = (file: string) => JSON.parse(readFileSync('public/data/' + file, 'utf8'));
  const { bodies } = BodiesFileSchema.parse(read('solar-system/bodies.json'));
  const tables = new Map<string, EphemerisTable>();
  for (const body of bodies) {
    if (body.orbit.type === 'satellite') tables.set(body.id, EphemerisTableSchema.parse(read(body.orbit.table.file)));
  }
  const frame = createFrameState();
  const positions = frame.bodyPositionsKm;
  const first = (id: string) => pickOccluders(id, bodies, positions, positions.get('sun')!, frame.bodyUnknown)[0]?.id;
  const shadows = (id: string) => {
    const radius = (bodyId: string) => bodies.find(b => b.id === bodyId)!.shape.equatorialRadiusKm;
    const u = computeBodyFrameUniforms({
      bodyPosKm: positions.get(id)!, cameraPosKm: [0, 0, 0], sunPosKm: positions.get('sun')!,
      orientation: frame.bodyOrientation.get(id)!, sunRadiusKm: radius('sun'),
      renderRadiusKm: radius(id), trueRadiusKm: radius(id),
      occluders: pickOccluders(id, bodies, positions, positions.get('sun')!, frame.bodyUnknown),
    });
    retainPossibleShadows(u, 1);
    return u.occluders;
  };
  updateBodies(frame, bodies, tables, 2461317.5);
  expect(shadows('earth')).toHaveLength(0);
  updateBodies(frame, bodies, tables, 2460748.79108);
  expect(shadows('moon')[0]?.atmosphere).toBe(true);
  updateBodies(frame, bodies, tables, 2460409.26261);
  expect(first('earth')).toBe('moon');
  expect(shadows('earth')[0]?.atmosphere).toBe(false);

  const shape = bodies.find(body => body.id === 'jupiter')!.shape;
  const radius = shape.equatorialRadiusKm;
  let transit: number | undefined;
  for (let hour = 0; hour < 365 * 24; hour++) {
    const jd = 2461041.5 + hour / 24;
    updateBodies(frame, bodies, tables, jd);
    const toJupiterFrame = transpose(frame.bodyOrientation.get('jupiter')!);
    const io = positions.get('io')!;
    const origin = scale(apply(toJupiterFrame, sub(io, positions.get('jupiter')!)), 1 / radius);
    const direction = apply(toJupiterFrame, normalize(sub(io, positions.get('sun')!)));
    if (rayHitsEllipsoid(origin, direction, shape.polarRadiusKm / radius) && length(cross(origin, direction)) < 0.32) {
      transit = jd;
      break;
    }
  }
  expect(transit).toBeCloseTo(2461044.8333333335, 7);
  expect(first('jupiter')).toBe('io');
  expect(shadows('jupiter')[0]?.radiusTrue).toBeCloseTo(bodies.find(b => b.id === 'io')!.shape.equatorialRadiusKm / radius, 10);
});
