import type { EllipseSegmentsFile } from '../catalog/schema';
import { DEG, normalizeDeg180 } from '../math/angles';
import type { Vec3 } from '../math/vec3';
import { positionAtEccentricAnomaly, type ConicElements } from './conic';
import { solveKeplerElliptic } from './kepler';

export function ellipseSegmentsRange(file: EllipseSegmentsFile): { fromJdTdb: number; toJdTdb: number } {
  return { fromJdTdb: file.startJdTdb, toJdTdb: file.startJdTdb + file.segments.length * file.segmentDays };
}

/** Evaluate the elements in ELLIPSE_FIELDS order, dt days from the segment's middle. */
export function ellipseSegmentAt(params: readonly number[], dt: number): { conic: ConicElements; eccentricAnomalyRad: number } {
  const [aKm, e, iDeg, nodeDeg, nodeRate, varpiDeg, varpiRate, lambdaDeg, lambdaRate, lambdaAccel] = params;
  const node = nodeDeg + nodeRate * dt;
  const varpi = varpiDeg + varpiRate * dt;
  const lambda = lambdaDeg + lambdaRate * dt + 0.5 * lambdaAccel * dt * dt;
  return {
    conic: { aKm, e, iRad: iDeg * DEG, nodeRad: node * DEG, argPeriRad: (varpi - node) * DEG },
    eccentricAnomalyRad: solveKeplerElliptic(normalizeDeg180(lambda - varpi) * DEG, e),
  };
}

export function ellipseAt(file: EllipseSegmentsFile, jdTdb: number) {
  const { fromJdTdb, toJdTdb } = ellipseSegmentsRange(file);
  if (!(jdTdb >= fromJdTdb && jdTdb <= toJdTdb)) return null;
  const { segmentDays, segments } = file;
  let index = Math.min(Math.floor((jdTdb - fromJdTdb) / segmentDays), segments.length - 1);
  // A fractional segment boundary rounded to a Julian date can divide back to just below its index.
  if (index + 1 < segments.length && jdTdb >= fromJdTdb + (index + 1) * segmentDays) index++;
  else if (index > 0 && jdTdb < fromJdTdb + index * segmentDays) index--;
  const midJdTdb = fromJdTdb + (index + 0.5) * segmentDays;
  return ellipseSegmentAt(segments[index], jdTdb - midJdTdb);
}

export function evaluateEllipseSegments(file: EllipseSegmentsFile, jdTdb: number): Vec3 | null {
  const ellipse = ellipseAt(file, jdTdb);
  return ellipse && positionAtEccentricAnomaly(ellipse.conic, ellipse.eccentricAnomalyRad);
}
