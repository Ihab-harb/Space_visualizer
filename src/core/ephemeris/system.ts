import type { Body, EphemerisTable, SatelliteOrbit, TableOrbit } from '../catalog/schema';
import { add, scale, sub, ZERO, type Vec3 } from '../math/vec3';
import { evaluateChebyshev } from './chebyshev';
import { meanElementsGeocentricKm } from './meanElements';
import { bodyState } from './state';
import { evaluateTable, isEllipseSegments } from './tables';
import { NO_MODEL, type BodyState } from './types';

export interface SatelliteVector {
  /** Position relative to the parent's centre, ecliptic J2000, km. */
  r: Vec3;
  tableId: 'horizons-chebyshev' | 'ellipse-segments' | 'mean-elements' | typeof NO_MODEL;
  inValidRange: boolean;
}

function tableVector(orbit: SatelliteOrbit | TableOrbit, file: EphemerisTable | undefined, jdTdb: number): SatelliteVector | null {
  if (!file || jdTdb < orbit.table.validFromJdTdb || jdTdb > orbit.table.validToJdTdb) return null;
  const r = evaluateTable(file, jdTdb);
  return r && { r, tableId: isEllipseSegments(file) ? 'ellipse-segments' : 'horizons-chebyshev', inValidRange: true };
}

export function satelliteGeocentricKm(
  orbit: SatelliteOrbit,
  tables: ReadonlyMap<string, EphemerisTable>,
  bodyId: string,
  jdTdb: number,
): SatelliteVector {
  const vector = tableVector(orbit, tables.get(bodyId), jdTdb);
  if (vector) return vector;
  const m = orbit.meanElements;
  if (!m) return { r: ZERO, tableId: NO_MODEL, inValidRange: false };
  return {
    r: meanElementsGeocentricKm(m, jdTdb),
    tableId: 'mean-elements',
    inValidRange: jdTdb >= m.validFromJdTdb && jdTdb <= m.validToJdTdb,
  };
}

/**
 * The satellite's path over one sidereal period around a date, sampled with the single model in force at that date,
 * so the line never joins the table and the mean elements. Inside the table the window is slid to stay inside it
 * (clamped when the table is shorter than one period). Parent-relative, km.
 */
export function satelliteOrbitPathKm(
  orbit: SatelliteOrbit,
  tables: ReadonlyMap<string, EphemerisTable>,
  bodyId: string,
  jdTdb: number,
  points: number,
): Vec3[] {
  const m = orbit.meanElements;
  if (!m) return [];
  const period = m.siderealPeriodDays;
  const file = tables.get(bodyId);
  const from = orbit.table.validFromJdTdb;
  const to = orbit.table.validToJdTdb;
  const useTable = file && !isEllipseSegments(file) && jdTdb >= from && jdTdb <= to && evaluateChebyshev(file, jdTdb) !== null;
  let start = jdTdb - period / 2;
  if (useTable) start = Math.max(from, Math.min(start, to - period));
  const out: Vec3[] = [];
  for (let i = 0; i < points; i++) {
    const jd = start + (period * i) / Math.max(points - 1, 1);
    const r = useTable ? evaluateChebyshev(file!, Math.min(Math.max(jd, from), to)) : null;
    out.push(r ?? meanElementsGeocentricKm(m, jd));
  }
  return out;
}

/** Resolve barycentres first, then compose parent-relative vectors outward through each satellite system. */
export function systemState(
  bodies: readonly Body[],
  tables: ReadonlyMap<string, EphemerisTable>,
  jdTdb: number,
  out = new Map<string, BodyState>(),
): Map<string, BodyState> {
  out.clear();
  const satellites = new Map<string, { parentId: string | null; relative: SatelliteVector }>();
  const offsets = new Map<string, Vec3>();
  for (const body of bodies) {
    const orbit = body.orbit;
    if (orbit.type === 'satellite') {
      const relative = satelliteGeocentricKm(orbit, tables, body.id, jdTdb);
      satellites.set(body.id, { parentId: body.parentId, relative });
      if (body.parentId && orbit.barycentre && relative.tableId !== NO_MODEL) {
        const share = scale(relative.r, Number(orbit.barycentre.massRatio.value));
        offsets.set(body.parentId, add(offsets.get(body.parentId) ?? ZERO, share));
      }
    } else if (orbit.type === 'table') {
      const v = tableVector(orbit, tables.get(body.id), jdTdb);
      out.set(body.id, { positionKm: v?.r ?? ZERO, tableId: v?.tableId ?? NO_MODEL, inValidRange: !!v });
    } else {
      out.set(body.id, bodyState(body, jdTdb));
    }
  }

  for (const body of bodies) {
    const orbit = body.orbit;
    if (!('represents' in orbit) || (orbit.represents !== 'earth-moon-barycenter' && orbit.represents !== 'system-barycentre')) continue;
    const shift = offsets.get(body.id);
    const state = out.get(body.id)!;
    if (shift && state.tableId !== NO_MODEL) out.set(body.id, { ...state, positionKm: sub(state.positionKm, shift) });
  }

  const visiting = new Set<string>();
  function placeSatellite(id: string): BodyState {
    const placed = out.get(id);
    if (placed) return placed;
    if (visiting.has(id)) throw Error(`satellite "${id}" is part of a parent cycle`);
    const { parentId, relative } = satellites.get(id)!;
    if (parentId === null || (!out.has(parentId) && !satellites.has(parentId))) {
      throw Error(`satellite "${id}" has no parent "${parentId}" in the catalogue`);
    }
    visiting.add(id);
    const parent = placeSatellite(parentId);
    const state = parent.tableId === NO_MODEL || relative.tableId === NO_MODEL
      ? { positionKm: parent.positionKm, tableId: NO_MODEL, inValidRange: false }
      : { positionKm: add(parent.positionKm, relative.r), tableId: relative.tableId, inValidRange: relative.inValidRange };
    out.set(id, state);
    visiting.delete(id);
    return state;
  }
  for (const id of satellites.keys()) placeSatellite(id);
  return out;
}
