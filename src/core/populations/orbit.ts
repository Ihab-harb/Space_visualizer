import type { Vec3 } from '../math/vec3';

/**
 * Per record: semi-major axis and perihelion distance (AU), mean anomaly at the epoch, inclination, longitude of the ascending
 * node and argument of perihelion (radians, ecliptic J2000). The perihelion distance stands in for the eccentricity, because
 * 32 bits cannot hold the eccentricity of a nearly parabolic comet: 0.99999 and 1 would be a handful of steps apart.
 */
export const FLOATS_PER_OBJECT = 6;
export const BYTES_PER_OBJECT = FLOATS_PER_OBJECT * Float32Array.BYTES_PER_ELEMENT;

/** Gaussian gravitational constant: radians a day for a massless body at 1 AU from the Sun. */
export const GAUSS_K = 0.01720209895;

/** Steps of the solver below. From its starting value two already leave no visible error, for any ellipse. */
export const KEPLER_STEPS = 3;

const TWO_PI = 2 * Math.PI;
const wrap = (x: number) => x - TWO_PI * Math.floor((x + Math.PI) / TWO_PI);

/** E - sin E. Near zero the two terms almost cancel, so the series is used there. */
function lessSine(E: number): number {
  if (Math.abs(E) > 0.5) return E - Math.sin(E);
  const x = E * E;
  return (E * x / 6) * (1 - (x / 20) * (1 - (x / 42) * (1 - x / 72)));
}

/**
 * The vertex shader's solver, so it can be tested without a GPU. It starts from Mikkola's cubic approximation (Celestial
 * Mechanics 40, 329, 1987), which stays close even for nearly parabolic orbits, and takes Halley steps from there.
 * `w` is 1 - e, the perihelion distance over the semi-major axis. No step subtracts numbers that are almost equal.
 */
export function eccentricAnomaly(meanAnomaly: number, w: number): number {
  const m = wrap(meanAnomaly);
  const e = 1 - w;
  const alpha = w / (4 * e + 0.5);
  const beta = (0.5 * Math.abs(m)) / (4 * e + 0.5);
  const z = Math.cbrt(beta + Math.sqrt(beta * beta + alpha * alpha * alpha));
  let s = z === 0 ? 0 : z - alpha / z;
  s -= (0.078 * s ** 5) / (1 + e);
  let E = (m < 0 ? -1 : 1) * (Math.abs(m) + e * (3 * s - 4 * s * s * s));
  for (let i = 0; i < KEPLER_STEPS; i++) {
    const half = Math.sin(E / 2);
    const f = w * E + e * lessSine(E) - m;
    const slope = w + 2 * e * half * half;
    E -= f / (slope - (0.5 * f * e * Math.sin(E)) / slope);
  }
  return E;
}

/** Heliocentric ecliptic J2000 position in AU, `days` after the epoch, on the object's fixed ellipse. */
export function populationPositionAu(orbits: ArrayLike<number>, index: number, days: number): Vec3 {
  return ellipsePointAu(orbits, index, eccentricAt(orbits, index, days));
}

/** Eccentric anomaly of a record, `days` after its epoch. */
export function eccentricAt(orbits: ArrayLike<number>, index: number, days: number): number {
  const at = index * FLOATS_PER_OBJECT;
  const a = orbits[at]!;
  return eccentricAnomaly(orbits[at + 2]! + GAUSS_K * a ** -1.5 * days, orbits[at + 1]! / a);
}

/** The point of a record's ellipse at an eccentric anomaly. */
export function ellipsePointAu(orbits: ArrayLike<number>, index: number, E: number): Vec3 {
  const at = index * FLOATS_PER_OBJECT;
  const a = orbits[at]!, q = orbits[at + 1]!, i = orbits[at + 3]!, node = orbits[at + 4]!, peri = orbits[at + 5]!;
  const half = Math.sin(E / 2);
  const x = q - 2 * a * half * half; // a (cos E - e)
  const y = Math.sqrt(q * (2 * a - q)) * Math.sin(E); // the semi-minor axis times sin E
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
