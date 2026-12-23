import type { Vec3 } from '../math/vec3';

export interface ConicElements {
  aKm: number;
  e: number;
  iRad: number;
  /** Longitude of the ascending node. */
  nodeRad: number;
  /** Argument of perihelion. */
  argPeriRad: number;
}

/** Rotate orbital-plane coordinates (x toward perihelion) into the ecliptic frame (JPL approx_pos formula). */
export function perifocalToEcliptic(el: ConicElements, xp: number, yp: number): Vec3 {
  const cw = Math.cos(el.argPeriRad);
  const sw = Math.sin(el.argPeriRad);
  const cO = Math.cos(el.nodeRad);
  const sO = Math.sin(el.nodeRad);
  const cI = Math.cos(el.iRad);
  const sI = Math.sin(el.iRad);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}

export function positionAtEccentricAnomaly(el: ConicElements, E: number): Vec3 {
  const xp = el.aKm * (Math.cos(E) - el.e);
  const yp = el.aKm * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  return perifocalToEcliptic(el, xp, yp);
}

/** Closed polyline of the ellipse starting at eccentric anomaly startE. */
export function orbitPolylineKm(el: ConicElements, startE: number, segments: number): Vec3[] {
  const points: Vec3[] = [];
  for (let k = 0; k <= segments; k++) {
    points.push(positionAtEccentricAnomaly(el, startE + (2 * Math.PI * k) / segments));
  }
  return points;
}

/**
 * The same points as orbitPolylineKm, each minus `offset`, written into `out` as x, y, z per point (segments + 1 points).
 * Allocates nothing; the rotation is the one in perifocalToEcliptic with its sines and cosines taken once.
 */
export function orbitPolylineInto(el: ConicElements, startE: number, segments: number, out: Float64Array | Float32Array, offset: Vec3): void {
  const cw = Math.cos(el.argPeriRad);
  const sw = Math.sin(el.argPeriRad);
  const cO = Math.cos(el.nodeRad);
  const sO = Math.sin(el.nodeRad);
  const cI = Math.cos(el.iRad);
  const sI = Math.sin(el.iRad);
  const xx = cw * cO - sw * sO * cI;
  const xy = -sw * cO - cw * sO * cI;
  const yx = cw * sO + sw * cO * cI;
  const yy = -sw * sO + cw * cO * cI;
  const zx = sw * sI;
  const zy = cw * sI;
  const b = el.aKm * Math.sqrt(1 - el.e * el.e);
  for (let k = 0; k <= segments; k++) {
    const E = startE + (2 * Math.PI * k) / segments;
    const xp = el.aKm * (Math.cos(E) - el.e);
    const yp = b * Math.sin(E);
    out[k * 3] = xx * xp + xy * yp - offset[0];
    out[k * 3 + 1] = yx * xp + yy * yp - offset[1];
    out[k * 3 + 2] = zx * xp + zy * yp - offset[2];
  }
}

export function orbitNormal(el: ConicElements): Vec3 {
  return [Math.sin(el.iRad) * Math.sin(el.nodeRad), -Math.sin(el.iRad) * Math.cos(el.nodeRad), Math.cos(el.iRad)];
}
