import type { Body, EphemerisTable, SatelliteOrbit, TableOrbit } from '../catalog/schema';
import { add, scale, sub, ZERO, type Vec3 } from '../math/vec3';
import { orbitPolylineKm, positionAtEccentricAnomaly } from './conic';
import { ellipseAt } from './ellipseSegments';
import { trajectoryPositionKm } from '../spacecraft/path';
import { bodyState } from './state';
import { evaluateTable, isEllipseSegments, tableRange } from './tables';
import { NO_MODEL, type BodyState } from './types';

export interface SatelliteVector {
  /** Position relative to the parent's centre, ecliptic J2000, km. */
  r: Vec3;
  tableId: 'horizons-chebyshev' | 'orbital-harmonics' | 'ellipse-segments' | typeof NO_MODEL;
  inValidRange: boolean;
}

function tableVector(orbit: SatelliteOrbit | TableOrbit, file: EphemerisTable | undefined, jdTdb: number): SatelliteVector | null {
  if (!file || jdTdb < orbit.table.validFromJdTdb || jdTdb > orbit.table.validToJdTdb) return null;
  const r = evaluateTable(file, jdTdb);
  return r && { r, tableId: file.kind && file.kind !== 'chebyshev' ? file.kind : 'horizons-chebyshev', inValidRange: true };
}

export function satelliteGeocentricKm(
  orbit: SatelliteOrbit,
  tables: ReadonlyMap<string, EphemerisTable>,
  bodyId: string,
  jdTdb: number,
): SatelliteVector {
  return tableVector(orbit, tables.get(bodyId), jdTdb) ?? { r: ZERO, tableId: NO_MODEL, inValidRange: false };
}

/**
 * Parent-relative orbit line, km. Ellipse paths start at the satellite. For a
 * sampled path, keep the whole window in the model in force at the date.
 */
export function satelliteOrbitPathKm(
  orbit: SatelliteOrbit,
  tables: ReadonlyMap<string, EphemerisTable>,
  bodyId: string,
  jdTdb: number,
  points: number,
  orbitalPeriodDays?: number,
): Vec3[] {
  if (points < 1) return [];
  const file = tables.get(bodyId);
  const from = orbit.table.validFromJdTdb;
  const to = orbit.table.validToJdTdb;
  if (file && jdTdb >= from && jdTdb <= to) {
    if (isEllipseSegments(file)) {
      const at = ellipseAt(file, jdTdb);
      if (at) {
        if (points === 1) return [positionAtEccentricAnomaly(at.conic, at.eccentricAnomalyRad)];
        return orbitPolylineKm(at.conic, at.eccentricAnomalyRad, points - 1);
      }
    } else {
      const range = tableRange(file);
      const lo = Math.max(from, range.fromJdTdb), hi = Math.min(to, range.toJdTdb);
      if (jdTdb >= lo && jdTdb <= hi) {
        // A ladder moon supplies its catalogue period. With no period available, show one fitted segment.
        const period = orbitalPeriodDays ?? (file.kind === 'orbital-harmonics' ? file.periodDays : file.segmentDays);
        const start = Math.max(lo, Math.min(jdTdb - period / 2, hi - period));
        return Array.from({ length: points }, (_, i) =>
          evaluateTable(file, Math.min(start + period * i / Math.max(points - 1, 1), hi))!);
      }
    }
  }
  return [];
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
    } else if (orbit.type !== 'trajectory') {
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

  // Last, because a flyby is measured from the planet as it is drawn.
  for (const { id, orbit } of bodies) {
    if (orbit.type !== 'trajectory') continue;
    const positionKm = trajectoryPositionKm(orbit, jdTdb, centre => {
      const state = out.get(centre);
      return state && state.tableId !== NO_MODEL ? state.positionKm : undefined;
    });
    out.set(id, { positionKm: positionKm ?? ZERO, tableId: positionKm ? 'horizons-path' : NO_MODEL, inValidRange: !!positionKm });
  }
  return out;
}
