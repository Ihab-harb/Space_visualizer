import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { orbitPose } from '../camera/orbitController';
import { BodiesFileSchema, EphemerisTableSchema, type EphemerisTable } from '../core/catalog/schema';
import { ellipsoidScale } from '../core/frames/surfacePoint';
import { DEG } from '../core/math/angles';
import { column } from '../core/math/mat3';
import { add, dot, normalize, sub, type Vec3 } from '../core/math/vec3';
import { createFrameState, updateBodies, updateBodyDisplay } from './frameState';

const read = (file: string) => JSON.parse(readFileSync('public/data/' + file, 'utf8'));
const { bodies } = BodiesFileSchema.parse(read('solar-system/bodies.json'));
const byId = new Map(bodies.map(body => [body.id, body]));
const moons = bodies.filter(body => body.category === 'moon' && body.id !== 'moon');
const tables = new Map<string, EphemerisTable>();
for (const body of bodies) {
  if (body.orbit.type === 'satellite' || body.orbit.type === 'table') tables.set(body.id, EphemerisTableSchema.parse(read(body.orbit.table.file)));
}
const frame = createFrameState();
updateBodies(frame, bodies, tables, 2461317.5);
const overview = orbitPose({
  targetId: 'sun', distanceKm: 2.2e9, azimuthRad: -90 * DEG, elevationRad: 30 * DEG, panOffsetKm: [0, 0, 0],
}, [0, 0, 0]).positionKm;

function draw(camera: Vec3, selected?: string, mode: 'readable' | 'true' = 'readable') {
  frame.cameraPositionKm = camera;
  for (const moon of moons) {
    const relative = sub(frame.bodyPositionsKm.get(moon.id)!, camera);
    updateBodyDisplay(frame, moon, byId.get(moon.parentId!), relative, mode, selected === moon.id, false);
  }
}

describe('major moon display with the published orbit tables', () => {
  it('resolves the Galileans near Jupiter and Charon near Pluto', () => {
    draw(overview);
    expect(frame.bodyUnknown.size).toBe(0);
    expect(frame.bodyHidden).toEqual(new Set(moons.map(moon => moon.id)));
    draw(add(frame.bodyPositionsKm.get('jupiter')!, [0, 0, 4e6]));
    for (const id of ['io', 'europa', 'ganymede', 'callisto']) expect(frame.bodyHidden.has(id), id).toBe(false);
    draw(add(frame.bodyPositionsKm.get('pluto')!, [0, 0, 8e4]));
    expect(frame.bodyHidden.has('charon')).toBe(false);
  });

  it('preserves selection and true scale, and hides a missing position even when selected', () => {
    draw(overview, 'phobos');
    expect(frame.bodyHidden.has('phobos')).toBe(false);
    draw(overview, undefined, 'true');
    expect(frame.bodyHidden.size).toBe(0);
    frame.bodyUnknown.add('io');
    try {
      draw(overview, 'io');
      expect(frame.bodyHidden.has('io')).toBe(true);
    } finally {
      frame.bodyUnknown.delete('io');
    }
  });

  it('scales along body-fixed axes with the long axis of Phobos facing Mars', () => {
    expect(ellipsoidScale(byId.get('phobos')!.shape, 2)).toEqual([26, 22.8, 18.2]);
    expect(ellipsoidScale(byId.get('ganymede')!.shape, 2)).toEqual([5262.4, 5262.4, 5262.4]);
    const towardMars = normalize(sub(frame.bodyPositionsKm.get('mars')!, frame.bodyPositionsKm.get('phobos')!));
    const longAxis = column(frame.bodyOrientation.get('phobos')!, 0);
    expect(dot(longAxis, towardMars)).toBeGreaterThan(Math.cos(5 * DEG));
  });
});
