import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BodiesFileSchema, EphemerisTableSchema } from '../catalog/schema';
import { calendarToJd } from '../time/julian';
import { hasPosition } from './state';
import { systemState } from './system';
import { NO_MODEL } from './types';

const dir = 'public/data/solar-system/';
const { bodies } = BodiesFileSchema.parse(JSON.parse(readFileSync(dir + 'bodies.json', 'utf8')));
const byId = new Map(bodies.map(b => [b.id, b]));
const tables = new Map(bodies.flatMap(b => b.orbit.type === 'table' || b.orbit.type === 'satellite'
  ? [[b.id, EphemerisTableSchema.parse(JSON.parse(readFileSync(`${dir}ephemeris/${b.id}.json`, 'utf8')))] as const] : []));

it.each([1500, 1799, 1801, 1969, 1981, 2026, 2055, 2100])('agrees with the position model for every body in %i', year => {
  const jd = calendarToJd({ year, month: 6, day: 1, hour: 0, minute: 0, second: 0 });
  const states = systemState(bodies, tables, jd);
  expect(bodies.filter(b => hasPosition(b, byId, jd)).map(b => b.id))
    .toEqual(bodies.filter(b => states.get(b.id)!.tableId !== NO_MODEL).map(b => b.id));
});
