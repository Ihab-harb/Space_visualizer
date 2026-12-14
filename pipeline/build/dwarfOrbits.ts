import type { EphemerisTable, SatelliteOrbit, TableOrbit } from '../../src/core/catalog/schema';
import { tableRange, tableReferenceError } from '../../src/core/ephemeris/tables';
import { horizonsCheckFrom, type EphemerisCheck } from '../lib/tableCheck';
import { EPHEMERIS_BODIES } from '../sources/ephemerisBodies';
import { systemMassRatio } from '../sources/naifGm';
import { SOURCE_SPECS } from '../sources/registry';

export const DWARF_SYSTEM_IDS = ['pluto', 'charon', 'ceres', 'vesta', 'eris', 'makemake', 'haumea'] as const;
export type DwarfSystemId = typeof DWARF_SYSTEM_IDS[number];

/** Keep the Pluto system barycentre as the parent orbit. systemState applies Charon's share once. */
export function dwarfOrbit(
  id: DwarfSystemId, file: EphemerisTable, check: EphemerisCheck, gm: ReadonlyMap<number, number>,
): TableOrbit | SatelliteOrbit {
  const spec = EPHEMERIS_BODIES.find(b => b.id === id)!;
  const sourceId = SOURCE_SPECS.jplHorizons.id;
  const { fromJdTdb, toJdTdb } = tableRange(file);
  const table = {
    file: `solar-system/ephemeris/${id}.json`, sourceId,
    validFromJdTdb: fromJdTdb, validToJdTdb: toJdTdb,
    horizonsCheck: horizonsCheckFrom(check, sourceId),
  };
  const gmSource = SOURCE_SPECS.naifGm.id;
  let orbit: SatelliteOrbit | TableOrbit;
  if (id === 'charon') {
    orbit = {
      type: 'satellite', table: { ...table, kind: 'ellipse-segments' }, meanElements: null,
      barycentre: { massRatio: {
        value: systemMassRatio(gm, 901, 9), sourceId: gmSource,
        note: "Charon's share of the Pluto system mass (DE440 GM values).",
      } },
    };
  } else {
    const sun = gm.get(10);
    if (!sun || sun <= 0) throw new Error('GM kernel: BODY10_GM missing or invalid');
    orbit = {
      type: 'table', represents: id === 'pluto' ? 'system-barycentre' : 'body', table,
      osculatingGm: { value: sun, unit: 'km³/s²', sourceId: gmSource },
    };
  }
  const mismatch = tableReferenceError({ id, parentId: spec.centreId }, orbit, file);
  if (mismatch) throw new Error(`${id}: ${mismatch}`);
  if (check.bodyId !== id || check.kind !== spec.kind || check.query.COMMAND !== `'${spec.command}'`
      || check.query.CENTER !== (id === 'charon' ? "'500@999'" : "'500@10'")
      || check.chosen.degree !== ('degree' in file ? file.degree : undefined)
      || check.chosen.segmentDays !== file.segmentDays || !check.met || table.horizonsCheck.maxDistanceErrorKm > spec.targetKm) {
    throw new Error(`${id}: missing or inconsistent ephemeris check`);
  }
  return orbit;
}
