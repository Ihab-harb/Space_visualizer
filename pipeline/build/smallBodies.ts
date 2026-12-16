import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { SmallBodyBasisSchema, SmallBodySolutionSchema, type Body, type EphemerisTable, type Source } from '../../src/core/catalog/schema';
import { chebyshevRange, evaluateChebyshev } from '../../src/core/ephemeris/chebyshev';
import { distance } from '../../src/core/math/vec3';
import { missionShape } from '../sources/missionShapes';
import { tableHash } from '../lib/smallBodyFit';
import { smallBodySpec, SOURCE_SPECS, toSource } from '../sources/registry';
import { SMALL_BODIES, type SmallBodySpec } from '../sources/smallBodies';

const colours = { eros: '#c5a487', itokawa: '#b9afa1', pallas: '#a3a7af', psyche: '#b6a694', halley: '#777376', '67p': '#897e73' };
const reportSchema = z.object({
  body: z.object({
    id: z.string(), des: z.string(), name: z.string(), group: z.enum(['near-earth', 'main-belt', 'comet']),
    naifId: z.number().int().positive(), diameterKm: z.number().positive(), periodDays: z.number().positive(),
    code: z.string().min(1), fullName: z.string().min(1), basis: SmallBodyBasisSchema, solution: SmallBodySolutionSchema,
  }),
  sha256: z.string().length(64), retrievedAt: z.iso.date(), maxJoinKm: z.number().nonnegative().max(10),
  fitStepDays: z.union([z.literal(1), z.literal(2)]),
  heldOut: z.object({
    sampleCount: z.number().int().positive(), outside: z.literal(0),
    maxDistanceErrorKm: z.number().nonnegative().max(10), maxAngularErrorArcsec: z.number().nonnegative(),
    worst: z.object({ jdTdb: z.number(), positionKm: z.tuple([z.number(), z.number(), z.number()]) }),
  }),
});
export type SmallBodyReport = z.infer<typeof reportSchema>;

export function readSmallBodyReports() {
  return new Map(SMALL_BODIES.map(({ id }) => [id, reportSchema.parse(JSON.parse(
    readFileSync('pipeline/reference/small-bodies/' + id + '.json', 'utf8'),
  ))]));
}

export function buildSmallBodies(reports: ReadonlyMap<string, SmallBodyReport>, tables: ReadonlyMap<string, EphemerisTable>, gm: ReadonlyMap<number, number>) {
  const sun = gm.get(10);
  if (!sun || sun <= 0) throw Error('Missing solar GM');
  const sources: Source[] = [];
  const bodies = SMALL_BODIES.map((spec: SmallBodySpec): Body => {
    const { id, des, group } = spec;
    const report = reports.get(id);
    const table = tables.get(id);
    if (!report || !table || !('degree' in table) || !table.basis || table.bodyId !== id ||
        table.centreId !== 'sun' || table.sourceId !== SOURCE_SPECS.jplHorizons.id || tableHash(table) !== report.sha256) {
      throw Error('Missing or mismatched correction table for ' + id);
    }
    const { body, heldOut } = report;
    const { basis, solution, diameterKm } = body;
    const source = smallBodySpec(des);
    const sourceId = source.id;
    if (body.id !== id || body.des !== des || body.group !== group || body.name !== spec.name ||
        !isDeepStrictEqual(basis, table.basis) || solution.solutionId !== basis.solutionId ||
        solution.sourceId !== sourceId || basis.sourceId !== sourceId) throw Error('Wrong SBDB record for ' + id);
    const { fromJdTdb, toJdTdb } = chebyshevRange(table);
    const worst = evaluateChebyshev(table, heldOut.worst.jdTdb);
    if (heldOut.sampleCount !== (toJdTdb - fromJdTdb) / report.fitStepDays ||
        !worst || Math.abs(distance(worst, heldOut.worst.positionKm) - heldOut.maxDistanceErrorKm) > 1e-5) {
      throw Error('Invalid held-out comparison for ' + id);
    }
    sources.push(toSource(source, report.retrievedAt));
    const shape = missionShape(id, des);
    if (shape) sources.push(shape.source);
    const radius = diameterKm / 2;
    return {
      id, name: group === 'comet' ? body.fullName : spec.name,
      category: group === 'comet' ? 'comet' : 'asteroid', parentId: 'sun', regionId: 'solar-system', naifId: body.naifId,
      facts: {
        diameterKm: { value: diameterKm, unit: 'km', sourceId },
        semiMajorAxisAu: { value: basis.aAu, unit: 'AU', sourceId },
        orbitalPeriodDays: { value: body.periodDays, unit: 'days', sourceId },
        orbitalEccentricity: { value: basis.e, sourceId },
        orbitalInclinationDeg: { value: basis.iDeg, unit: '°', sourceId },
      },
      orbit: {
        type: 'table', represents: 'body', solution,
        smallBody: { group, designation: des, fullName: body.fullName, orbitClass: body.code, epochJdTdb: basis.epochJdTdb },
        table: {
          file: 'solar-system/ephemeris/' + id + '.json', sourceId: table.sourceId,
          validFromJdTdb: fromJdTdb, validToJdTdb: toJdTdb,
          horizonsCheck: { sampleCount: heldOut.sampleCount, maxDistanceErrorKm: heldOut.maxDistanceErrorKm,
            maxAngularErrorArcsec: heldOut.maxAngularErrorArcsec, sourceId: table.sourceId },
        },
        osculatingGm: { value: sun, unit: 'km³/s²', sourceId: SOURCE_SPECS.naifGm.id },
      },
      shape: { equatorialRadiusKm: radius, polarRadiusKm: radius, sourceId, ...(shape && { model: shape.model }) }, rotation: null,
      description: null, imagery: null,
      render: { shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 0, bandFlow: false },
      display: { color: colours[id], note: 'illustrative' },
    };
  });
  return { bodies, sources };
}
