import { SphereGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { rotZ, transpose } from '../../core/math/mat3';
import { add, normalize, scale, ZERO } from '../../core/math/vec3';
import { eclipseLight, occluderVisibility } from './eclipseMath';
import { computeBodyFrameUniforms, retainPossibleShadows, uvForLonLat } from './bodyUniforms';
import { EARTHSHINE } from './illustrative';

const base = { bodyPosKm: [10, 0, 0] as const, cameraPosKm: [10, 0, 5] as const, sunPosKm: [0, 0, 0] as const, renderRadiusKm: 1, trueRadiusKm: 1, sunRadiusKm: 0.1, occluders: [] };

describe('computeBodyFrameUniforms', () => {
  it('expresses the sun direction and camera in object space', () => {
    const u = computeBodyFrameUniforms(base);
    u.sunDirObj.forEach((v, i) => expect(v).toBeCloseTo([-1, 0, 0][i]!, 12));
    u.camObj.forEach((v, i) => expect(v).toBeCloseTo([0, 0, 5][i]!, 12));
    expect(u.sunDistTrue).toBeCloseTo(10, 12);
  });
  it('rotates into the body-fixed frame', () => {
    const orientation = transpose(rotZ(Math.PI / 2)); // body x axis = ecliptic +y
    const u = computeBodyFrameUniforms({ ...base, orientation });
    u.sunDirObj.forEach((v, i) => expect(v).toBeCloseTo([0, 1, 0][i]!, 12));
  });
  it('uses render units for the camera and true units for shadows', () => {
    const u = computeBodyFrameUniforms({ ...base, renderRadiusKm: 2, trueRadiusKm: 0.5, occluders: [{ posKm: [11, 0, 0], radiusKm: 0.25 }] });
    expect(u.camObj[2]).toBeCloseTo(2.5, 12);
    expect(u.occluders[0]!.posTrue[0]).toBeCloseTo(2, 12);
    expect(u.occluders[0]!.radiusTrue).toBeCloseTo(0.5, 12);
  });
});

describe('texture convention', () => {
  it('matches the rotated SphereGeometry uv layout (lon 0 at +X, east = +Y, north = +Z)', () => {
    const g = new SphereGeometry(1, 64, 32);
    g.rotateX(Math.PI / 2);
    const pos = g.attributes.position!;
    const uv = g.attributes.uv!;
    const find = (target: Vector3) => {
      let best = 0;
      for (let i = 1; i < pos.count; i++) if (new Vector3().fromBufferAttribute(pos, i).distanceTo(target) < new Vector3().fromBufferAttribute(pos, best).distanceTo(target)) best = i;
      return [uv.getX(best), uv.getY(best)];
    };
    const [u0, v0] = find(new Vector3(1, 0, 0));
    expect(u0).toBeCloseTo(uvForLonLat(0, 0)[0], 2);
    expect(v0).toBeCloseTo(uvForLonLat(0, 0)[1], 2);
    expect(find(new Vector3(0, 1, 0))[0]).toBeCloseTo(uvForLonLat(90, 0)[0], 2);
    expect(find(new Vector3(0, 0, 0.999))[1]).toBeCloseTo(1, 2);
  });
});

describe('earthshine (Moon night side)', () => {
  // Sun at the origin, Earth 1 AU out on +x; the Moon 384,400 km from Earth.
  const earth = [1.496e8, 0, 0] as const;
  const moon = (pos: readonly [number, number, number], orientation?: ReturnType<typeof rotZ>) =>
    computeBodyFrameUniforms({ ...base, bodyPosKm: pos, cameraPosKm: [pos[0], pos[1], pos[2] + 1e4], earthPosKm: earth, ...(orientation ? { orientation } : {}) });

  it('is strongest at new Moon, when Earth turns its whole day side to the Moon', () => {
    expect(moon([earth[0] - 384400, 0, 0]).earthshine!.strength).toBeCloseTo(EARTHSHINE.max, 9);
  });
  it('is zero at full Moon, when Earth turns its night side to the Moon', () => {
    expect(moon([earth[0] + 384400, 0, 0]).earthshine!.strength).toBeCloseTo(0, 9);
  });
  it('is half the maximum at quarter Moon', () => {
    expect(moon([earth[0], 384400, 0]).earthshine!.strength).toBeCloseTo(EARTHSHINE.max / 2, 9);
  });
  it('points from the Moon to Earth in object space', () => {
    const u = moon([earth[0], 384400, 0], transpose(rotZ(Math.PI / 2))); // body x axis = ecliptic +y
    u.earthshine!.dirObj.forEach((v, i) => expect(v).toBeCloseTo([-1, 0, 0][i]!, 9));
  });
  it('is absent for bodies Earth does not light', () => {
    expect(computeBodyFrameUniforms(base).earthshine).toBeNull();
  });
});

describe('occluder atmosphere flag', () => {
  it('passes each occluder’s atmosphere flag through to the shader uniforms', () => {
    const u = computeBodyFrameUniforms({ ...base, occluders: [{ posKm: [11, 0, 0], radiusKm: 0.25, atmosphere: true }, { posKm: [12, 0, 0], radiusKm: 0.25, atmosphere: false }] });
    expect(u.occluders.map((o) => o.atmosphere)).toEqual([true, false]);
  });
});

describe('shadow bounds', () => {
  const frame = (offsets: number[]) => computeBodyFrameUniforms({
    ...base, bodyPosKm: [0, 0, 0], sunPosKm: [1000, 0, 0], sunRadiusKm: 20, renderRadiusKm: 200,
    occluders: offsets.map(y => ({ posKm: [10, y, 0], radiusKm: 1, atmosphere: y === 0 })),
  });

  it('preserves candidate order and atmospheric flags, including partial shadows at the limb', () => {
    const u = frame([5, 2.1, 0, -5]);
    const [, limb, centre] = u.occluders;
    retainPossibleShadows(u, 1);
    expect(u.occluders).toEqual([limb, centre]);
    expect(u.occluders[1]!.atmosphere).toBe(true);
  });

  it('includes the extra reach of an atmosphere and rings in true equatorial radii', () => {
    for (const [radius, count] of [[1, 0], [1.035, 1], [3, 2]] as const) {
      const u = frame([2.23, 4]);
      retainPossibleShadows(u, radius);
      expect(u.occluders).toHaveLength(count);
    }
  });

  it('preserves the reference lighting with several occluders and arbitrary viewing directions', () => {
    let seed = 9870;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const direction = () => normalize([random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]);
    for (let i = 0; i < 2048; i++) {
      const radius = [1, 1.006, 1.035, 2.5][i % 4]!;
      const sun = scale(direction(), 1000 + random() * 100000);
      const sample = scale(direction(), radius * random() ** 0.25);
      const occluders = Array.from({ length: 4 }, (_, j) => {
        // Place candidates around the line of sight. Bias the first toward actual shadows.
        const axis = direction(), t = random() * 0.95, radiusKm = 0.02 + random() * 2;
        const offset = random() * (i % 2 === 0 && j === 0 ? 1 : 20) * (radiusKm + 100 * t);
        const centre = add(scale(sample, 1 - t), scale(sun, t));
        return { posKm: add(centre, scale(axis, offset)), radiusKm, atmosphere: j === 0 };
      });
      const u = computeBodyFrameUniforms({ ...base, bodyPosKm: ZERO, sunPosKm: sun, sunRadiusKm: 100, occluders });
      const expected = eclipseLight(sample, sun, 100, u.occluders);
      retainPossibleShadows(u, radius);
      expect(eclipseLight(sample, sun, 100, u.occluders)).toEqual(expected);
    }
  });

  it('keeps every candidate that shades a sample in the reference eclipse model', () => {
    let rejected = 0;
    for (let i = -120; i <= 120; i++) {
      const u = frame([i / 40]);
      const occ = u.occluders[0]!;
      retainPossibleShadows(u, 1);
      if (u.occluders.length) continue;
      rejected++;
      for (let j = 0; j < 128; j++) {
        const x = Math.cos(j * Math.PI / 64), y = Math.sin(j * Math.PI / 64);
        const sample = occluderVisibility([x, y, 0], [1000 - x, -y, 0], Math.hypot(1000 - x, y), 20, occ);
        expect(sample).toEqual({ visible: 1, umbra: 0 });
      }
    }
    expect(rejected).toBeGreaterThan(50);
  });
});
