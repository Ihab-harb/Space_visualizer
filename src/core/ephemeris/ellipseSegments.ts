import type { EllipseSegmentsFile } from '../catalog/schema';
import { DEG, normalizeDeg180 } from '../math/angles';
import { cross, dot, type Vec3 } from '../math/vec3';
import { orbitNormal, perifocalToEcliptic, positionAtEccentricAnomaly, type ConicElements } from './conic';
import { fitPlaneBasis, fromFitPlane } from './fitPlane';
import { solveKeplerElliptic } from './kepler';

export function ellipseSegmentsRange(file: EllipseSegmentsFile): { fromJdTdb: number; toJdTdb: number } {
  return { fromJdTdb: file.startJdTdb, toJdTdb: file.startJdTdb + file.segments.length * file.segmentDays };
}

/** Evaluate the elements in their fitted frame, dt days from the segment's middle. */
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

function fittedEllipseAt(file: EllipseSegmentsFile, jdTdb: number) {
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

/** Return the ecliptic J2000 ellipse, retaining the fitted anomaly's reference direction even for a circle. */
export function ellipseAt(file: EllipseSegmentsFile, jdTdb: number) {
  const ellipse = fittedEllipseAt(file, jdTdb);
  if (!ellipse || !file.fitPole) return ellipse;
  const basis = fitPlaneBasis(file.fitPole);
  const normal = fromFitPlane(orbitNormal(ellipse.conic), basis);
  const peri = fromFitPlane(perifocalToEcliptic(ellipse.conic, 1, 0), basis);
  const sinI = Math.hypot(normal[0], normal[1]);
  // The positive ecliptic x axis serves as the ascending node at either equatorial pole.
  const nodeRad = sinI > 1e-14 ? Math.atan2(normal[0], -normal[1]) : 0;
  const node: Vec3 = [Math.cos(nodeRad), Math.sin(nodeRad), 0];
  const argPeriRad = Math.atan2(dot(peri, cross(normal, node)), dot(peri, node));
  return {
    conic: { ...ellipse.conic, iRad: Math.atan2(sinI, normal[2]), nodeRad, argPeriRad },
    eccentricAnomalyRad: ellipse.eccentricAnomalyRad,
  };
}

export function evaluateEllipseSegments(file: EllipseSegmentsFile, jdTdb: number): Vec3 | null {
  const ellipse = fittedEllipseAt(file, jdTdb);
  if (!ellipse) return null;
  const position = positionAtEccentricAnomaly(ellipse.conic, ellipse.eccentricAnomalyRad);
  return file.fitPole ? fromFitPlane(position, fitPlaneBasis(file.fitPole)) : position;
}
