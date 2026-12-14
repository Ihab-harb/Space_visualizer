import type { Body, EphemerisTable, PlanetApproxOrbit, TableOrbit } from '../catalog/schema';
import { solveKeplerElliptic } from './kepler';
import { tableOrbitConic } from './osculating';
import { elementsAt, selectTable } from './planetApprox';

export const SOLAR_ORBIT_SEGMENTS = 360;

export type SolarOrbitBody = Body & { orbit: PlanetApproxOrbit | TableOrbit };

export function hasSolarOrbit(body: Body): body is SolarOrbitBody {
  return body.orbit.type === 'planet-approx' || body.orbit.type === 'table';
}

/** The same ellipse for the drawn line and Top-down Fit. Pluto's line follows the system barycentre. */
export function solarOrbitAt(body: SolarOrbitBody, tables: ReadonlyMap<string, EphemerisTable>, jdTdb: number) {
  const { orbit } = body;
  if (orbit.type === 'table') return tableOrbitConic(orbit, tables, body.id, jdTdb);
  const conic = elementsAt(selectTable(orbit.tables, jdTdb).table, jdTdb);
  return { conic, eccentricAnomalyRad: solveKeplerElliptic(conic.meanAnomalyRad, conic.e) };
}
