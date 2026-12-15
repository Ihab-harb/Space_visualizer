import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OrbitSchema } from '../../src/core/catalog/schema';
import { systemState } from '../../src/core/ephemeris/system';
import { evaluateTable, tableRange } from '../../src/core/ephemeris/tables';
import { NO_MODEL } from '../../src/core/ephemeris/types';
import { distance, sub } from '../../src/core/math/vec3';
import { checks, gm, makeDwarfCatalog, tables } from '../../src/test/dwarfCatalog';
import type { HorizonsReference } from '../sources/horizons';
import { accuracyLines } from '../../src/ui/accuracy';
import { citationModel } from '../../src/ui/citations';
import { centreCheck } from './buildSolarSystem';
import { DWARF_SYSTEM_IDS, dwarfOrbit } from './dwarfOrbits';

const catalog = makeDwarfCatalog();
const { bodies, bodyById } = catalog;

describe.each(DWARF_SYSTEM_IDS)('%s orbit', id => {
  const table = tables.get(id)!;
  const check = checks.get(id)!;
  const range = tableRange(table);
  it('cites both sets of measurements and uses the exact file span', () => {
    const orbit = OrbitSchema.parse(bodyById.get(id)!.orbit);
    expect(orbit).toMatchObject({
      table: {
        file: `solar-system/ephemeris/${id}.json`, sourceId: 'jpl-horizons',
        validFromJdTdb: range.fromJdTdb, validToJdTdb: range.toJdTdb,
        horizonsCheck: {
          sampleCount: check.heldOutSummary.sampleCount + check.denseSummary.sampleCount,
          maxDistanceErrorKm: Math.max(check.heldOutSummary.maxDistanceErrorKm, check.denseSummary.maxDistanceErrorKm),
        },
      },
    });
    if (id === 'charon') {
      expect(orbit).toMatchObject({ type: 'satellite', meanElements: null, table: { kind: 'ellipse-segments' },
        barycentre: { massRatio: { value: gm.get(901)! / gm.get(9)!, sourceId: 'naif-gm-de440' } } });
    } else {
      expect(orbit).toMatchObject({ type: 'table', represents: id === 'pluto' ? 'system-barycentre' : 'body',
        osculatingGm: { value: gm.get(10), sourceId: 'naif-gm-de440' } });
    }
  });

  it('does not extend positions beyond the file or the parent', () => {
    for (const jd of [range.fromJdTdb - 1, range.toJdTdb + 1]) {
      expect(systemState(bodies, tables, jd).get(id)!.tableId).toBe(NO_MODEL);
    }
  });
});

it('hides Charon in the padded part of its file beyond Pluto’s last state', () => {
  const last = tableRange(tables.get('pluto')!).toJdTdb;
  expect(evaluateTable(tables.get('charon')!, last + 1)).not.toBeNull();
  expect(systemState(bodies, tables, last).get('charon')!.tableId).toBe('ellipse-segments');
  expect(systemState(bodies, tables, last + 1).get('charon')!.tableId).toBe(NO_MODEL);
});

it('rejects inconsistent files, unsuccessful fits and missing GM', () => {
  const table = tables.get('pluto')!, check = checks.get('pluto')!;
  expect(() => dwarfOrbit('pluto', tables.get('ceres')!, check, gm)).toThrow(/bodyId/);
  expect(() => dwarfOrbit('pluto', table, { ...check, query: { ...check.query, CENTER: "'500@999'" } }, gm)).toThrow(/check/);
  expect(() => dwarfOrbit('pluto', table, checks.get('eris')!, gm)).toThrow(/check/);
  expect(() => dwarfOrbit('pluto', table, { ...check, met: false }, gm)).toThrow(/check/);
  expect(() => dwarfOrbit('pluto', table, check, new Map())).toThrow(/BODY10_GM/);
  expect(() => dwarfOrbit('charon', tables.get('charon')!, checks.get('charon')!, new Map())).toThrow(/BODY901_GM/);
});

it('checks Pluto’s corrected centre against six independent Horizons 999 vectors', () => {
  const refs: HorizonsReference = JSON.parse(readFileSync('pipeline/reference/horizons-pluto-centre.json', 'utf8'));
  expect(refs.samples.map(s => s.jdTdb)).toEqual([2385000.5, 2415020, 2433282.5, 2451545, 2461317.5, 2469807.5]);
  for (const sample of refs.samples) {
    expect(sample.command).toBe('999');
    const at = systemState(bodies, tables, sample.jdTdb);
    const pluto = at.get('pluto')!.positionKm;
    expect(distance(pluto, sample.positionKm)).toBeLessThan(5);
    expect(distance(evaluateTable(tables.get('pluto')!, sample.jdTdb)!, sample.positionKm)).toBeGreaterThan(2000);
    expect(distance(sub(at.get('charon')!.positionKm, pluto), evaluateTable(tables.get('charon')!, sample.jdTdb)!)).toBeLessThan(0.00001);
  }
  const check = centreCheck(bodies, tables, refs, 'pluto', 'pluto-centre');
  expect(check.sampleCount).toBe(6);
  expect(check.maxDistanceErrorKm).toBeCloseTo(4.86482, 4);
  expect(check.maxAngularErrorArcsec).toBeGreaterThan(0);
});

it.each(['ceres', 'vesta', 'eris', 'makemake', 'haumea'] as const)('keeps the matched solution and its citation for %s', id => {
  const check = checks.get(id)!;
  const sbdb = check.sbdb!;
  const body = bodyById.get(id)!;
  const orbit = OrbitSchema.parse(body.orbit);
  expect(orbit).toMatchObject({ solution: sbdb.solution });
  expect(sbdb.solution.solutionId).toBe(sbdb.horizonsSolutionId);
  const source = catalog.sources.get(sbdb.solution.sourceId)!;
  expect(source.retrievedAt).toBe(sbdb.retrievedAt);
  expect(source.url).toBe('https://ssd-api.jpl.nasa.gov/sbdb.api?des=' + check.query.COMMAND.replace(/[';]/g, ''));
  const line = accuracyLines(body, catalog).find(l => l.sourceIds.includes(source.id))!;
  expect(line.text).toContain('condition code ' + sbdb.solution.conditionCode);
  expect(line.text).toContain(sbdb.solution.firstObservation);
  expect(line.text).toContain(sbdb.solution.lastObservation);
  expect(line.text).toContain('uncertainty');
  expect(citationModel(catalog, body).numbers.has(source.id)).toBe(true);
  const wrong = { ...sbdb, horizonsSolutionId: '999' };
  for (const record of [undefined, wrong]) {
    expect(() => dwarfOrbit(id, tables.get(id)!, { ...check, sbdb: record }, gm)).toThrow(/SBDB/);
  }
});
