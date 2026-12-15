import { evaluateOrbitalHarmonics } from './orbitalHarmonics';
export { tableRange } from './segmentIndex';
import type { EllipseSegmentsFile, EphemerisTable, SatelliteOrbit, TableOrbit } from '../catalog/schema';
import type { Vec3 } from '../math/vec3';
import { evaluateChebyshev } from './chebyshev';
import { evaluateEllipseSegments } from './ellipseSegments';

export function isEllipseSegments(table: EphemerisTable): table is EllipseSegmentsFile {
  return table.kind === 'ellipse-segments';
}

export function evaluateTable(table: EphemerisTable, jdTdb: number): Vec3 | null {
  if (table.kind === 'orbital-harmonics') return evaluateOrbitalHarmonics(table, jdTdb);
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
  const kind = table.kind ?? 'chebyshev';
  if (kind !== expectedKind) return `kind '${kind}' does not match '${expectedKind}'`;
  const basis = 'basis' in table ? table.basis : undefined;
  const small = orbit.type === 'table' && orbit.smallBody;
  if (small) {
    if (!basis || basis.epochJdTdb !== small.epochJdTdb || basis.sourceId !== orbit.solution?.sourceId ||
        basis.solutionId !== orbit.solution.solutionId) return 'missing or mismatched SBDB basis';
  } else if (basis) return 'unexpected SBDB basis';
  const centre = orbit.type === 'satellite' ? body.parentId : 'sun';
  if (table.centreId !== centre) return `centreId '${table.centreId}' does not match '${centre}'`;
  if (table.sourceId !== orbit.table.sourceId) return `sourceId '${table.sourceId}' does not match '${orbit.table.sourceId}'`;
  return null;
}
