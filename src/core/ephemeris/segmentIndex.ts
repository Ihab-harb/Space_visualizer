import type { EphemerisTable } from '../catalog/schema';

export function tableRange(file: EphemerisTable) {
  return { fromJdTdb: file.startJdTdb, toJdTdb: file.startJdTdb + file.segments.length * file.segmentDays };
}

export function segmentIndex(file: EphemerisTable, jdTdb: number): number | null {
  const { fromJdTdb, toJdTdb } = tableRange(file);
  if (!(jdTdb >= fromJdTdb && jdTdb <= toJdTdb)) return null;
  const { segmentDays, segments } = file;
  let index = Math.min(Math.floor((jdTdb - fromJdTdb) / segmentDays), segments.length - 1);
  // A fractional segment boundary rounded to a Julian date can divide back to just below its index.
  if (index + 1 < segments.length && jdTdb >= fromJdTdb + (index + 1) * segmentDays) index++;
  else if (index > 0 && jdTdb < fromJdTdb + index * segmentDays) index--;
  return index;
}
