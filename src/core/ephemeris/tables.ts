import type { EllipseSegmentsFile, EphemerisTable, SatelliteOrbit, TableOrbit } from '../catalog/schema';
import type { Vec3 } from '../math/vec3';
import { chebyshevRange, evaluateChebyshev } from './chebyshev';
import { ellipseSegmentsRange, evaluateEllipseSegments } from './ellipseSegments';

export function isEllipseSegments(table: EphemerisTable): table is EllipseSegmentsFile {
  return 'kind' in table && table.kind === 'ellipse-segments';
}

export function tableRange(table: EphemerisTable): { fromJdTdb: number; toJdTdb: number } {
  return isEllipseSegments(table) ? ellipseSegmentsRange(table) : chebyshevRange(table);
}

export function evaluateTable(table: EphemerisTable, jdTdb: number): Vec3 | null {
  return isEllipseSegments(table) ? evaluateEllipseSegments(table, jdTdb) : evaluateChebyshev(table, jdTdb);
}

/** Identity, reference frame and provenance checks shared by the catalogue loader and data build. */
export function tableReferenceError(
  body: { id: string; parentId: string | null },
  orbit: SatelliteOrbit | TableOrbit,
  table: EphemerisTable,
): string | null {
  if (table.bodyId !== body.id) return `bodyId '${table.bodyId}' does not match '${body.id}'`;
  const expectedKind = orbit.type === 'satellite' ? orbit.table.kind : 'chebyshev';
  const kind = isEllipseSegments(table) ? 'ellipse-segments' : 'chebyshev';
  if (kind !== expectedKind) return `kind '${kind}' does not match '${expectedKind}'`;
  const centre = orbit.type === 'satellite' ? body.parentId : 'sun';
  if (table.centreId !== centre) return `centreId '${table.centreId}' does not match '${centre}'`;
  if (table.sourceId !== orbit.table.sourceId) return `sourceId '${table.sourceId}' does not match '${orbit.table.sourceId}'`;
  return null;
}
