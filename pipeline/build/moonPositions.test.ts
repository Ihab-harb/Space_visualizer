import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BodiesFileSchema, EphemerisTableSchema, type EphemerisTable } from '../../src/core/catalog/schema';
import { systemState } from '../../src/core/ephemeris/system';
import { NO_MODEL } from '../../src/core/ephemeris/types';
import { distance, sub } from '../../src/core/math/vec3';
import type { EphemerisCheck } from '../lib/tableCheck';
import { MOON_SPECS } from './moonSpecs';

const { bodies } = BodiesFileSchema.parse(JSON.parse(readFileSync('public/data/solar-system/bodies.json', 'utf8')));
const tables = new Map<string, EphemerisTable>(MOON_SPECS.map(({ id }) =>
  [id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`public/data/solar-system/ephemeris/${id}.json`, 'utf8')))]));

describe.each(MOON_SPECS.map((m) => m.id))('%s on its committed table', (id) => {
  const body = bodies.find((b) => b.id === id)!;
  const check: EphemerisCheck = JSON.parse(readFileSync(`pipeline/reference/ephemeris-checks/${id}.json`, 'utf8'));
  if (body.orbit.type !== 'satellite') throw new Error(`${id} must be a satellite`);
  const { table } = body.orbit;

  it.each([['held-out worst', check.heldOutWorst], ['dense worst', check.denseWorst]] as const)('reproduces the Horizons sample at the %s date within the published check', (_name, sample) => {
    const state = systemState(bodies, tables, sample.jdTdb);
    const relative = sub(state.get(id)!.positionKm, state.get(body.parentId!)!.positionKm);
    expect(distance(relative, sample.positionKm)).toBeLessThanOrEqual(table.horizonsCheck.maxDistanceErrorKm + 1e-6);
  });

  it('has no model just past the end of its table: it sits on its parent', () => {
    const state = systemState(bodies, tables, table.validToJdTdb + 1 / 86400);
    expect(state.get(id)!.tableId).toBe(NO_MODEL);
    expect(state.get(id)!.positionKm).toEqual(state.get(body.parentId!)!.positionKm);
  });
});
