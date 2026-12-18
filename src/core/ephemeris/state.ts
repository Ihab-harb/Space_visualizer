import type { Body } from '../catalog/schema';
import { planetApproxState, selectTable } from './planetApprox';
import type { BodyState } from './types';

export function bodyState(body: Body, jdTdb: number): BodyState {
  switch (body.orbit.type) {
    case 'fixed':
      return { positionKm: body.orbit.positionKm, inValidRange: true, tableId: null };
    case 'planet-approx':
      return planetApproxState(body.orbit, jdTdb);
    case 'satellite':
      throw new Error('use systemState for satellite bodies');
    case 'table':
      throw new Error('use systemState for table bodies');
  }
}

/** Whether any model gives this body a position at the date. Matches systemState, without evaluating the tables. */
export function hasPosition(body: Body, bodyById: ReadonlyMap<string, Body>, jdTdb: number): boolean {
  const { orbit } = body;
  if (orbit.type !== 'satellite' && orbit.type !== 'table') return true;
  const inTable = jdTdb >= orbit.table.validFromJdTdb && jdTdb <= orbit.table.validToJdTdb;
  if (orbit.type === 'table') return inTable;
  const parent = body.parentId === null ? undefined : bodyById.get(body.parentId);
  return (inTable || !!orbit.meanElements) && (!parent || hasPosition(parent, bodyById, jdTdb));
}

export type ValidityStatus = 'high' | 'extended' | 'out-of-range';

/**
 * 'high' = every body uses its preferred table; 'extended' = some planets use a fallback table;
 * 'out-of-range' = some planet is extrapolated, or a satellite is outside its table and on mean elements.
 * Bodies with no position at all are not drawn, so they do not count here (see hasPosition).
 */
export function validityStatus(bodies: readonly Body[], jdTdb: number): ValidityStatus {
  let status: ValidityStatus = 'high';
  for (const body of bodies) {
    if (body.orbit.type === 'satellite') {
      const o = body.orbit;
      if (!o.meanElements) continue;
      if (jdTdb >= o.table.validFromJdTdb && jdTdb <= o.table.validToJdTdb) continue;
      // A satellite on its mean elements (outside its table) is far less accurate than 'extended' implies (spec §3.2).
      return 'out-of-range';
    }
    if (body.orbit.type !== 'planet-approx') continue;
    const selected = selectTable(body.orbit.tables, jdTdb);
    if (!selected.inValidRange) return 'out-of-range';
    if (selected.index > 0) status = 'extended';
  }
  return status;
}
