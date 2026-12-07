import { cross, dot, length, scale, sub, type Vec3 } from '../math/vec3';
import type { ConicElements } from './conic';

/** Convert a centre-relative Cartesian state (km, km/s) to its instantaneous Kepler ellipse. */
export function stateToConic(rKm: Vec3, vKmS: Vec3, gmKm3S2: number): {
  conic: ConicElements;
  eccentricAnomalyRad: number;
} {
  const radius = length(rKm);
  const h = cross(rKm, vKmS);
  const hLength = length(h);
  if (!(radius > 0 && hLength > 0 && gmKm3S2 > 0)) throw new RangeError('invalid orbital state or GM');
  const normal = scale(h, 1 / hLength);
  const eVector = sub(scale(cross(vKmS, h), 1 / gmKm3S2), scale(rKm, 1 / radius));
  const e = length(eVector);
  const aKm = 1 / (2 / radius - dot(vKmS, vKmS) / gmKm3S2);
  if (!(e < 1 && aKm > 0 && Number.isFinite(aKm))) throw new RangeError(`not an ellipse (e = ${e})`);

  // At an equatorial orbit the positive x axis defines the otherwise arbitrary node.
  const sinI = Math.hypot(normal[0], normal[1]);
  const nodeRad = sinI > 1e-14 ? Math.atan2(normal[0], -normal[1]) : 0;
  const node: Vec3 = [Math.cos(nodeRad), Math.sin(nodeRad), 0];
  const acrossNode = cross(normal, node);
  const circular = e < 1e-14;
  const peri = circular ? node : scale(eVector, 1 / e);
  const argPeriRad = circular ? 0 : Math.atan2(dot(peri, acrossNode), dot(peri, node));
  const x = dot(rKm, peri);
  const y = dot(rKm, cross(normal, peri));
  const eccentricAnomalyRad = Math.atan2(y / Math.sqrt(1 - e * e), x + aKm * e);
  return {
    conic: { aKm, e: circular ? 0 : e, iRad: Math.atan2(sinI, normal[2]), nodeRad, argPeriRad },
    eccentricAnomalyRad,
  };
}
