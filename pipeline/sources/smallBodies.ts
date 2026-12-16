import { z } from 'zod';
import { SmallBodyBasisSchema, SmallBodySolutionSchema } from '../../src/core/catalog/schema';
import { fetchCached, type FetchOptions } from '../lib/fetchCached';
import { smallBodySpec } from './registry';

export const SMALL_BODIES = [
  { id: 'eros', des: '433', name: 'Eros', group: 'near-earth' },
  { id: 'itokawa', des: '25143', name: 'Itokawa', group: 'near-earth' },
  { id: 'ryugu', des: '162173', name: 'Ryugu', group: 'near-earth' },
  { id: 'pallas', des: '2', name: 'Pallas', group: 'main-belt' },
  { id: 'psyche', des: '16', name: 'Psyche', group: 'main-belt' },
  { id: 'halley', des: '1P', name: 'Halley', group: 'comet' },
  { id: '67p', des: '67P', name: 'Churyumov-Gerasimenko', group: 'comet' },
] as const;
export type SmallBodySpec = (typeof SMALL_BODIES)[number];

export const SMALL_BODY_COLOURS: Record<SmallBodySpec['id'], string> = { eros: '#c5a487', itokawa: '#b9afa1', ryugu: '#898580', pallas: '#a3a7af', psyche: '#b6a694', halley: '#777376', '67p': '#897e73' };

const numeric = z.string().regex(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/).transform(Number).pipe(z.number());
const parameter = z.object({ name: z.string(), value: z.string().nullable(), units: z.string().nullable() });
const record = z.object({
  object: z.object({
    des: z.string(), spkid: z.string().regex(/^\d+$/), fullname: z.string(), kind: z.enum(['an','cn']),
    neo: z.boolean(), orbit_class: z.object({ code: z.string() }), orbit_id: z.string(),
  }),
  orbit: z.object({
    orbit_id: z.string(), source: z.literal('JPL'), equinox: z.literal('J2000'),
    epoch: numeric, condition_code: z.string().regex(/^\d$/), data_arc: z.string().regex(/^\d+$/),
    first_obs: z.iso.date(), last_obs: z.iso.date(), elements: z.array(parameter),
  }),
  phys_par: z.array(parameter),
});

function value(rows: z.infer<typeof parameter>[], name: string, units: string | null) {
  const matches = rows.filter(p => p.name === name);
  if (matches.length !== 1 || matches[0]!.units !== units) throw new Error('Missing, duplicate or wrong units for ' + name);
  return numeric.parse(matches[0]!.value);
}

export function parseSmallBody(spec: SmallBodySpec, data: unknown) {
  const { object: o, orbit, phys_par } = record.parse(data);
  const { des, name, group } = spec;
  const comet = group === 'comet';
  const code = o.orbit_class.code;
  const validClass = comet ? ['HTC','JFc'].includes(code)
    : group === 'main-belt' ? code === 'MBA' && !o.neo : ['APO','AMO','ATE','IEO'].includes(code) && o.neo;
  const fullName = o.fullname.trim();
  if (o.des !== des || o.kind !== (comet ? 'cn' : 'an') || !validClass ||
      fullName.split(' (')[0] !== des + (comet ? '/' : ' ') + name || o.orbit_id !== orbit.orbit_id) {
    throw new Error('Unexpected SBDB target, class or solution for ' + des);
  }
  const sourceId = smallBodySpec(des).id;
  const solutionId = orbit.orbit_id;
  const solution = SmallBodySolutionSchema.parse({
    sourceId, solutionId, firstObservation: orbit.first_obs, lastObservation: orbit.last_obs,
    conditionCode: Number(orbit.condition_code), arcDays: Number(orbit.data_arc),
  });
  const element = (key: string, unit: string | null) => value(orbit.elements, key, unit);
  const basis = SmallBodyBasisSchema.parse({
    sourceId, solutionId, epochJdTdb: orbit.epoch,
    aAu: element('a', 'au'), e: element('e', null), iDeg: element('i', 'deg'),
    nodeDeg: element('om', 'deg'), argPeriDeg: element('w', 'deg'),
    meanAnomalyDeg: element('ma', 'deg'), meanMotionDegDay: element('n', 'deg/d'),
  });
  const periodDays = element('per', 'd');
  if (Math.abs(periodDays * basis.meanMotionDegDay - 360) > 1e-7) throw new Error('Inconsistent SBDB period');
  const diameterKm = z.number().positive().parse(value(phys_par, 'diameter', 'km'));
  const command = comet ? 'DES=' + des + ';CAP;' : des + ';';
  return { ...spec, code, fullName, command, naifId: Number(o.spkid), basis, solution, periodDays, diameterKm };
}
export type SmallBodyRecord = ReturnType<typeof parseSmallBody>;

export function checkVectorHeader(result: string, body: SmallBodyRecord) {
  const target = /^Target body name:\s*(.*?)\s+\{source: JPL#([^}]+)\}\s*$/m.exec(result);
  if (target?.[1] !== body.fullName || target[2] !== body.solution.solutionId ||
      !/^Center body name:\s+Sun \(10\)\s/m.test(result) ||
      !/^Output units\s*:\s*KM-S\s*$/m.test(result) ||
      !/^Output type\s*:\s*GEOMETRIC cartesian states\s*$/m.test(result) ||
      !/^Reference frame\s*:\s*Ecliptic of J2000\.0\s*$/m.test(result) ||
      !/^\s*JDTDB,\s*Calendar Date \(TDB\),/m.test(result)) {
    throw new Error('Unexpected Horizons target, solution or vector frame for ' + body.des);
  }
}

export async function fetchSmallBody(spec: SmallBodySpec, options: FetchOptions) {
  const source = smallBodySpec(spec.des);
  const parse = (text: string) => parseSmallBody(spec, JSON.parse(text));
  const fetched = await fetchCached(source.url, source.id + '-elements.json', {
    ...options,
    accept(text) {
      try { parse(text); return null; } catch (error) { return String(error); }
    },
  });
  return { body: parse(fetched.text), retrievedAt: fetched.retrievedAt };
}
