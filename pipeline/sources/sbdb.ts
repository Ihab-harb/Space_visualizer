import { z } from 'zod';
import { SmallBodySolutionSchema, type SmallBodySolution } from '../../src/core/catalog/schema';
import { fetchCached, type FetchOptions } from '../lib/fetchCached';
import { sbdbSpec } from './registry';

/** Every chunk of a fit, including the dense windows, must use the same JPL solution. */
export function horizonsSolutionId(result: string, command: string, previous?: string): string {
  const match = /^Target body name:\s+(\d+)\s+[^\r\n]*\{source:\s*JPL#(\d+)\}/m.exec(result);
  if (!match || match[1] + ';' !== command) throw new Error('Missing or unexpected Horizons small-body target');
  const id = match[2]!;
  if (previous && previous !== id) throw new Error(`Mixed JPL solutions for ${command} (#${previous} and #${id})`);
  return id;
}

const response = z.object({
  object: z.object({ des: z.string(), orbit_id: z.string() }),
  orbit: z.object({
    source: z.literal('JPL'), orbit_id: z.string(),
    condition_code: z.string().regex(/^\d$/), data_arc: z.string().regex(/^\d+$/),
    first_obs: z.iso.date(), last_obs: z.iso.date(),
  }),
});

export function parseSbdb(data: unknown, command: string, expectedId: string): SmallBodySolution {
  const { object, orbit } = response.parse(data);
  if (object.des + ';' !== command || object.orbit_id !== expectedId || orbit.orbit_id !== expectedId) {
    throw new Error(`SBDB record does not match Horizons ${command} solution JPL#${expectedId}`);
  }
  return SmallBodySolutionSchema.parse({
    sourceId: sbdbSpec(command).id, solutionId: orbit.orbit_id, conditionCode: Number(orbit.condition_code),
    firstObservation: orbit.first_obs, lastObservation: orbit.last_obs, arcDays: Number(orbit.data_arc),
  });
}

export async function fetchSbdb(command: string, expectedId: string, options: FetchOptions) {
  const spec = sbdbSpec(command);
  const parse = (text: string) => parseSbdb(JSON.parse(text), command, expectedId);
  const record = await fetchCached(spec.url, `${spec.id}-${expectedId}.json`, {
    ...options,
    accept(text) {
      try { parse(text); return null; }
      catch (error) { return String(error); }
    },
  });
  return { horizonsSolutionId: expectedId, retrievedAt: record.retrievedAt, solution: parse(record.text) };
}
