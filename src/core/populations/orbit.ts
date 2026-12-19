import type { Vec3 } from '../math/vec3';

/**
 * Per object: semi-major axis (AU), eccentricity, mean anomaly at the epoch, inclination, longitude of the ascending node and
 * argument of perihelion (radians, ecliptic J2000).
 */
export const FLOATS_PER_OBJECT = 6;
export const BYTES_PER_OBJECT = FLOATS_PER_OBJECT * Float32Array.BYTES_PER_ELEMENT;

/** Gaussian gravitational constant: radians a day for a massless body at 1 AU from the Sun. */
export const GAUSS_K = 0.01720209895;

/** Steps of the solver below. Four misplace the most eccentric orbits near perihelion by up to 1.7°; six leave no visible error. */
export const KEPLER_STEPS = 6;

const TWO_PI = 2 * Math.PI;
const wrap = (x: number) => x - TWO_PI * Math.floor((x + Math.PI) / TWO_PI);

/** The vertex shader's fixed-step solver (Halley, from Danby's starting value), so it can be tested without a GPU. */
export function eccentricAnomaly(meanAnomaly: number, e: number): number {
  const m = wrap(meanAnomaly);
  let E = m + 0.85 * e * (m < 0 ? -1 : 1);
  for (let i = 0; i < KEPLER_STEPS; i++) {
    const s = e * Math.sin(E);
    const f = E - s - m;
    const slope = 1 - e * Math.cos(E);
    E -= f / (slope - (0.5 * f * s) / slope);
  }
  return E;
}

/** Heliocentric ecliptic J2000 position in AU, `days` after the epoch, on the object's fixed ellipse. */
export function populationPositionAu(orbits: ArrayLike<number>, index: number, days: number): Vec3 {
  const at = index * FLOATS_PER_OBJECT;
  const a = orbits[at]!, e = orbits[at + 1]!, m0 = orbits[at + 2]!, i = orbits[at + 3]!, node = orbits[at + 4]!, peri = orbits[at + 5]!;
  const E = eccentricAnomaly(m0 + GAUSS_K * a ** -1.5 * days, e);
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const u = x * Math.cos(peri) - y * Math.sin(peri);
  const v = x * Math.sin(peri) + y * Math.cos(peri);
  return [
    u * Math.cos(node) - v * Math.cos(i) * Math.sin(node),
    u * Math.sin(node) + v * Math.cos(i) * Math.cos(node),
    v * Math.sin(i),
  ];
}

/** Reads the little-endian file whatever the machine's own byte order. */
export function decodeOrbits(buffer: ArrayBuffer, count: number): Float32Array<ArrayBuffer> {
  if (buffer.byteLength !== count * BYTES_PER_OBJECT) {
    throw new Error(`Population file holds ${buffer.byteLength} bytes, expected ${count * BYTES_PER_OBJECT}`);
  }
  const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  if (littleEndian) return new Float32Array(buffer);
  const view = new DataView(buffer);
  return Float32Array.from({ length: count * FLOATS_PER_OBJECT }, (_, i) => view.getFloat32(i * 4, true));
}
