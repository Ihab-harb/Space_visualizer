import type { EphemerisTable, TableOrbit } from '../catalog/schema';
import { cross, dot, length, scale, sub, type Vec3 } from '../math/vec3';
import { SECONDS_PER_DAY } from '../units';
import type { ConicElements } from './conic';
import { evaluateTable, tableRange } from './tables';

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

/** Osculating heliocentric ellipse at this date, using a quarter-day velocity difference. */
export function tableOrbitConic(
  orbit: TableOrbit, tables: ReadonlyMap<string, EphemerisTable>, bodyId: string, jdTdb: number,
) {
  const file = tables.get(bodyId);
  if (!file) return null;
  const range = tableRange(file);
  const from = Math.max(range.fromJdTdb, orbit.table.validFromJdTdb);
  const to = Math.min(range.toJdTdb, orbit.table.validToJdTdb);
  if (!(jdTdb >= from && jdTdb <= to && from < to)) return null;
  const position = (jd: number) => evaluateTable(file, jd)!;
  const r = position(jdTdb);
  const step = 0.25;
  let v: Vec3;
  if (jdTdb - step >= from && jdTdb + step <= to) {
    v = scale(sub(position(jdTdb + step), position(jdTdb - step)), 1 / (2 * step * SECONDS_PER_DAY));
  } else {
    // Second-order one-sided difference, using the side with the longer baseline.
    const remaining = to - jdTdb >= jdTdb - from ? to - jdTdb : from - jdTdb;
    const h = Math.sign(remaining) * Math.min(step, Math.abs(remaining) / 2);
    const d1 = sub(position(jdTdb + h), r);
    const d2 = sub(position(jdTdb + 2 * h), r);
    v = scale(sub(scale(d1, 4), d2), 1 / (2 * h * SECONDS_PER_DAY));
  }
  return stateToConic(r, v, Number(orbit.osculatingGm.value));
}
