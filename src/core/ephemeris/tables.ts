import type { EllipseSegmentsFile, EphemerisTable } from '../catalog/schema';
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
