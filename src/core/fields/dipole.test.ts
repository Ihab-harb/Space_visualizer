import { describe, expect, it } from 'vitest';
import { DETAILS_PENDING, realCatalog, realDetails } from '../../test/realData';
import { surfaceDirection } from '../frames/surfacePoint';
import { RAD } from '../math/angles';
import { angleBetween, distance, dot, length, normalize, scale, type Vec3 } from '../math/vec3';
import { auroralOval, fieldLine, magneticAxis, TILT_CONVENTION, tiltLongitudeToEast } from './dipole';

const NORTH: Vec3 = [0, 0, 1];
const SATURN_FLATTENING = 54364 / 60268;

function dipole(id: string) {
  const magnetosphere = realDetails(id).magnetosphere;
  if (magnetosphere.kind !== 'dipole') throw new Error(`Expected a dipole for ${id}`);
  return magnetosphere;
}

/** Ellipsoid norm: 1 on the surface of a body with equatorial radius 1 and polar radius `flattening`. */
function ellipsoidNorm(p: Vec3, flattening: number): number {
  return Math.hypot(p[0], p[1], p[2] / flattening);
}

describe('magneticAxis', () => {
  it('uses the cited Earth dipole pole in east longitude', () => {
    const axis = magneticAxis('earth', realDetails('earth').magnetosphere)!;
    expect(distance(axis, surfaceDirection(80.65, 287.32))).toBeLessThan(1e-9);
  });

  it('puts the Uranus axis through IAU latitude -31.4, longitude 53.6 E (the sheet names the southern end)', () => {
    const axis = magneticAxis('uranus', realDetails('uranus').magnetosphere)!;
    expect(angleBetween(axis, NORTH) * RAD).toBeCloseTo(58.6, 9);
    expect(axis[2]).toBeGreaterThan(0);
    expect(Math.abs(dot(axis, surfaceDirection(-31.4, 53.6)))).toBeCloseTo(1, 9);
  });

  it('has a convention for Jupiter, Neptune and Uranus only', () => {
    expect(Object.keys(TILT_CONVENTION).sort()).toEqual(['jupiter', 'neptune', 'uranus']);
    expect(TILT_CONVENTION.uranus).toEqual({ sense: 'east', pole: 'south' });
  });

  it('puts the Neptune axis through the cited tilt at longitude 288 E', () => {
    const axis = magneticAxis('neptune', realDetails('neptune').magnetosphere)!;
    expect(distance(axis, surfaceDirection(90 - dipole('neptune').tiltDeg!.value, 288))).toBeLessThan(1e-9);
  });

  it('uses the west-positive System III longitude for Jupiter', () => {
    const axis = magneticAxis('jupiter', realDetails('jupiter').magnetosphere)!;
    // Under this convention the reported 200.1° longitude is 159.9° east.
    expect(distance(axis, surfaceDirection(80.6, 159.9))).toBeLessThan(1e-9);
  });

  it.each(['mercury', 'saturn'])('uses the spin axis for aligned %s', (id) => {
    expect(magneticAxis(id, realDetails(id).magnetosphere)).toEqual(NORTH);
  });

  it('uses the spin axis for a missing tilt', () => {
    const magnetosphere = dipole('uranus');
    expect(magneticAxis('uranus', { ...magnetosphere, tiltDeg: null })).toEqual(NORTH);
  });

  it('draws no axis for a tilt with no stated direction', () => {
    // A guessed direction would draw a fact the sources do not give.
    expect(magneticAxis('uranus', { ...dipole('uranus'), tiltLongitudeDeg: null })).toBeNull();
    expect(magneticAxis('earth', { ...dipole('earth'), dipolePole: null, tiltDeg: dipole('jupiter').tiltDeg })).toBeNull();
  });

  it('draws no axis for a tilt longitude with no known convention', () => {
    expect(magneticAxis('pluto', dipole('uranus'))).toBeNull();
  });

  it('uses a cited dipole pole for any body', () => {
    const pole = { latDeg: 60, lonDegE: 30, sourceId: 'test' };
    const axis = magneticAxis('neptune', { ...dipole('neptune'), dipolePole: pole })!;
    expect(distance(axis, surfaceDirection(60, 30))).toBeLessThan(1e-9);
  });

  it.each(['venus', 'mars', 'moon', 'sun'])('returns no axis for %s', (id) => {
    expect(magneticAxis(id, realDetails(id).magnetosphere)).toBeNull();
  });

  it('returns finite unit axes for the committed dipoles', () => {
    for (const { id } of realCatalog().bodies.filter(({ id }) => !DETAILS_PENDING.has(id))) {
      const magnetosphere = realDetails(id).magnetosphere;
      const axis = magneticAxis(id, magnetosphere);
      if (magnetosphere.kind === 'dipole') {
        expect(axis?.every(Number.isFinite), id).toBe(true);
        expect(length(axis!), id).toBeCloseTo(1, 9);
      } else {
        expect(axis, id).toBeNull();
      }
    }
  });
});

describe('tiltLongitudeToEast', () => {
  it('converts west longitude and wraps both senses to [0, 360)', () => {
    expect(tiltLongitudeToEast(200.1, 'west')).toBeCloseTo(159.9, 9);
    expect(tiltLongitudeToEast(53.6, 'east')).toBe(53.6);
    expect(tiltLongitudeToEast(0, 'west')).toBe(0);
    expect(tiltLongitudeToEast(-45, 'east')).toBe(315);
    expect(tiltLongitudeToEast(405, 'west')).toBe(315);
  });
});

describe('fieldLine', () => {
  it.each([64, 7])('runs from the southern foot to the northern foot through the equator in %s segments', (steps) => {
    const axis = surfaceDirection(31.4, 53.6);
    const line = fieldLine(axis, 3, 0.7, steps);
    expect(line).toHaveLength(steps + 1);
    for (const point of line) {
      const radius = length(point);
      const sinLatitude = dot(axis, point) / radius;
      expect(radius).toBeCloseTo(3 * (1 - sinLatitude ** 2), 9);
    }

    const southFoot = line[0]!;
    const northFoot = line[steps]!;
    expect(length(southFoot)).toBeCloseTo(1, 9);
    expect(length(northFoot)).toBeCloseTo(1, 9);
    expect(dot(axis, southFoot)).toBeLessThan(0);
    expect(dot(axis, northFoot)).toBeGreaterThan(0);
    expect(dot(axis, line[Math.floor(steps / 2)]!)).toBeCloseTo(0, 9);
    expect(Math.max(...line.map(length))).toBeCloseTo(3, 9);
  });

  it('defines magnetic longitude for an aligned dipole', () => {
    expect(distance(fieldLine(NORTH, 3, Math.PI / 2, 2)[1]!, [0, 3, 0])).toBeLessThan(1e-9);
  });

  it('omits shells that never leave the surface or have too few steps', () => {
    expect(fieldLine(NORTH, 0.5, 0, 64)).toEqual([]);
    expect(fieldLine(NORTH, 1, 0, 64)).toEqual([]);
    expect(fieldLine(NORTH, 3, 0, 0)).toEqual([]);
  });

  it.each<[string, Vec3]>([
    ['an aligned', NORTH],
    ['a tilted', surfaceDirection(31.4, 53.6)],
  ])('ends both feet on a flattened surface for %s axis', (_, axis) => {
    const line = fieldLine(axis, 3, 0.7, 64, SATURN_FLATTENING);
    expect(line).toHaveLength(65);
    expect(ellipsoidNorm(line[0]!, SATURN_FLATTENING)).toBeCloseTo(1, 9);
    expect(ellipsoidNorm(line[64]!, SATURN_FLATTENING)).toBeCloseTo(1, 9);
    for (const point of line.slice(1, -1)) {
      const radius = length(point);
      const sinLatitude = dot(axis, point) / radius;
      expect(radius).toBeCloseTo(3 * (1 - sinLatitude ** 2), 9);
      expect(ellipsoidNorm(point, SATURN_FLATTENING)).toBeGreaterThan(1);
    }
    expect(dot(axis, line[32]!)).toBeCloseTo(0, 9);
    // The feet reach further toward the poles than on the unit sphere.
    const sphereLine = fieldLine(axis, 3, 0.7, 64);
    expect(dot(axis, normalize(line[64]!))).toBeGreaterThan(dot(axis, normalize(sphereLine[64]!)));
  });
});

describe('auroralOval', () => {
  it.each([1, -1] as const)('closes a unit-sphere ring 23 degrees from pole %s', (hemisphere) => {
    const axis = surfaceDirection(31.4, 53.6);
    const pole = scale(axis, hemisphere);
    const oval = auroralOval(axis, 67, 96, hemisphere);
    expect(oval).toHaveLength(97);
    expect(oval.at(-1)).toEqual(oval[0]);
    for (const point of oval) {
      expect(length(point)).toBeCloseTo(1, 9);
      expect(angleBetween(point, pole) * RAD).toBeCloseTo(23, 9);
    }
  });

  it('lies on a flattened surface at the same magnetic latitude', () => {
    const axis = surfaceDirection(31.4, 53.6);
    for (const point of auroralOval(axis, 75, 96, 1, SATURN_FLATTENING)) {
      expect(ellipsoidNorm(point, SATURN_FLATTENING)).toBeCloseTo(1, 9);
      expect(angleBetween(point, axis) * RAD).toBeCloseTo(15, 9);
    }
  });

  it('omits rings with too few steps', () => {
    expect(auroralOval(NORTH, 67, 0, 1)).toEqual([]);
  });
});
