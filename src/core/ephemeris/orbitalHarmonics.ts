import type { OrbitalHarmonicsFile } from '../catalog/schema';
import type { Vec3 } from '../math/vec3';
import { segmentIndex } from './segmentIndex';

/** Constant, orbital and twice-orbital terms each carry a quadratic Legendre envelope. */
export function harmonicBasis(jd: number, mid: number, days: number, period: number, frequencies: readonly number[]) {
  const tau = 2 * (jd - mid) / days;
  const angle = (jd - mid) * 2 * Math.PI / period;
  const terms = [1, Math.cos(angle), Math.sin(angle), Math.cos(2 * angle), Math.sin(2 * angle)];
  const values = terms.flatMap(x => [x, x * tau, x * (1.5 * tau * tau - 0.5)]);
  for (const f of frequencies) values.push(Math.cos(f * angle), Math.sin(f * angle));
  return values;
}

export function harmonicPosition(coefficients: readonly number[], values: readonly number[]): Vec3 {
  const at = (axis: number) => values.reduce((sum, value, i) => sum + value * coefficients[3 * i + axis], 0);
  return [at(0), at(1), at(2)];
}

export function harmonicSegmentPosition(file: OrbitalHarmonicsFile, index: number, jdTdb: number): Vec3 {
  const mid = file.startJdTdb + (index + 0.5) * file.segmentDays;
  return harmonicPosition(file.segments[index], harmonicBasis(jdTdb, mid, file.segmentDays, file.periodDays, file.extraFrequencies ?? []));
}

export function evaluateOrbitalHarmonics(file: OrbitalHarmonicsFile, jdTdb: number): Vec3 | null {
  const index = segmentIndex(file, jdTdb);
  return index === null ? null : harmonicSegmentPosition(file, index, jdTdb);
}
