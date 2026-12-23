import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BodiesFileSchema, EphemerisTableSchema, SpacecraftFileSchema, type Body } from '../../src/core/catalog/schema';
import { systemState } from '../../src/core/ephemeris/system';
import { distance, length, type Vec3 } from '../../src/core/math/vec3';
import { arcState, BYTES_PER_POINT, centreWeights, decodePath, type PathPoint } from '../../src/core/spacecraft/path';
import { checkSources, MIN_QUOTE_WORDS } from '../sources/quotedReference';
import { horizonsStateFile, parseHorizonsLimit } from '../sources/horizons';
import { craftModel, sizeError, type BuiltModel, type ModelSpecs } from './spacecraftModels';
import { between, closestApproach, heldOutDates, planArcs, quoteStates, refine, roundJd, steps, toleranceKm, utcDay, utcJd, type SpacecraftCheck, type SpacecraftSpecs } from './spacecraft';

const DATA = 'public/data/';
const DIR = `${DATA}solar-system/spacecraft/`;
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const specs = json('pipeline/reference/spacecraft.json') as SpacecraftSpecs;

/** A flyby: a hyperbola-like dash past the origin, exact in position and velocity. */
const flyby = (jdTdb: number): PathPoint => {
  const s = (jdTdb - 2451545) * 86400, b = 3e5, v = 10, k = 2e5;
  return {
    jdTdb, positionKm: [v * s, Math.hypot(b, k * Math.tanh(s / 5e4)), 0],
    velocityKmS: [v, k * k * Math.tanh(s / 5e4) / Math.cosh(s / 5e4) ** 2 / 5e4 / Math.hypot(b, k * Math.tanh(s / 5e4)), 0],
  };
};
const sample = async (jds: readonly number[]) => jds.map(flyby);
const arc = { centreId: 'jupiter', fromJdTdb: 2451535, toJdTdb: 2451555, fadeInDays: 1, fadeOutDays: 1, stepDays: 5 };

describe('building a path', () => {
  it('adds points only where the path bends, and stays within the tolerance everywhere', async () => {
    const points = await refine(arc, sample);
    expect(points.map(p => p.jdTdb)).toEqual([...points.map(p => p.jdTdb)].sort((a, b) => a - b));
    expect(points.length).toBeLessThan(120);
    for (const jd of heldOutDates(points, 200, 7)) {
      const i = points.findIndex(p => p.jdTdb > jd);
      const truth = flyby(jd).positionKm;
      expect(distance(between(points[i - 1]!, points[i]!, jd), truth)).toBeLessThan(toleranceKm(length(truth)));
    }
  });
  it('stops at a step in the source, names it, and keeps it out of the test', async () => {
    const jump = async (jds: readonly number[]) => jds.map(jd => {
      const p = flyby(jd);
      return jd < 2451547.3 ? p : { ...p, positionKm: [p.positionKm[0], p.positionKm[1] + 2700, 0] as Vec3 };
    });
    const points = await refine(arc, jump);
    expect(points.length).toBeLessThan(150);
    const found = steps(points);
    expect(found).toHaveLength(1);
    expect(found[0]!.km).toBeCloseTo(2700, -1);
    const after = points.findIndex(p => p.jdTdb >= 2451547.3);
    expect(heldOutDates(points, 400, 3).some(jd => jd > points[after - 1]!.jdTdb && jd < points[after]!.jdTdb)).toBe(false);
  });
  it('allows 0.01% of the distance, from 1 km to 1,000 km', () => {
    expect([100, 5e5, 1e9].map(toleranceKm)).toEqual([1, 50, 1000]);
  });
  it('finds the closest approach to the second', () => {
    const pass = closestApproach(Array.from({ length: 200 }, (_, i) => flyby(2451545.0003 + (i - 100) / 288)));
    expect(Math.abs(pass.jdTdb - 2451545)).toBeLessThan(2 / 86400);
    expect(pass.distanceKm).toBeCloseTo(3e5, 0);
    expect(() => closestApproach([flyby(2451546), flyby(2451547)])).toThrow(/outside/);
  });
  it('gives the planet the time around a pass, and drops the Sun once a craft has arrived', () => {
    const cassini = specs.missions.find(m => m.id === 'cassini')!;
    const arcs = planArcs(cassini, utcJd('1997-10-15T10:00'), utcJd('2017-09-15T10:32'));
    expect(arcs.map(a => a.centreId)).toEqual(['sun', 'earth', 'venus', 'venus', 'earth', 'jupiter', 'saturn']);
    expect(utcDay(arcs[0]!.toJdTdb)).toBe('2004-06-01');
    expect(arcs.at(-1)).toMatchObject({ fadeInDays: 90, fadeOutDays: 0 });
    expect(planArcs(specs.missions.find(m => m.id === 'webb')!, 2459574, 2463214).map(a => a.centreId)).toEqual(['earth']);
  });
  it('writes a request file and reads the date limits', () => {
    expect(horizonsStateFile(-31, 599, [2443949.5])).toMatch(/^!\$\$SOF\nCOMMAND='-31'[\s\S]*CENTER='500@599'[\s\S]*TLIST=\n'2443949\.500000000'\n!\$\$EOF\n$/);
    expect(parseHorizonsLimit('No ephemeris for target "Juno (spacecraft)" prior to A.D. 2011-AUG-05 17:19:12.1832 TDB'))
      .toEqual({ year: 2011, month: 8, day: 5, hour: 17, minute: 19, second: 12.1832 });
    expect(() => parseHorizonsLimit('Busy')).toThrow(/no date limit/);
  });
  it('reads the dates in Horizons pages', () => {
    expect(quoteStates('2018-Oct-03: Venus Flyby #1 @ 8:44 UTC', '2018-10-03')).toBe(true);
    expect(quoteStates('2018-Oct-03: Venus Flyby #1 @ 8:44 UTC', '2018-10-04')).toBe(false);
  });
});

describe('curated missions', () => {
  it('use official sources and quotes that state the date', () => {
    const errors: string[] = [];
    checkSources(specs.sources, errors);
    expect(errors).toEqual([]);
    for (const m of specs.missions) for (const x of m.moments) {
      expect(quoteStates(x.quote, x.quoteDate ?? x.date), `${m.id} ${x.id}`).toBe(true);
      expect(x.quote.split(' ').length, `${m.id} ${x.id}`).toBeGreaterThanOrEqual(MIN_QUOTE_WORDS);
    }
  });
});

describe('committed models', () => {
  const index = SpacecraftFileSchema.parse(json(`${DIR}index.json`));
  const specs = json('pipeline/reference/spacecraft-models.json') as ModelSpecs;
  const built = json('pipeline/reference/spacecraft-models-built.json') as Record<string, BuiltModel>;
  const known = new Map([...(json(`${DATA}sources.json`).sources as { id: string }[]), ...index.sources].map(s => [s.id, s]));

  it('give every spacecraft one, in files that match the index and stay under 5 MB together', () => {
    for (const body of index.bodies) expect(body.mission!.model, body.id).toEqual(craftModel(body.id, specs, built));
    for (const { file, sha256, bytes } of Object.values(built)) {
      const data = readFileSync(DATA + file);
      expect(data.length).toBe(bytes);
      expect(createHash('sha256').update(data).digest('hex')).toBe(sha256);
    }
    expect(Object.values(built).reduce((sum, b) => sum + b.bytes, 0)).toBeLessThan(5e6);
    expect(readdirSync(`${DIR}models`)).toHaveLength(specs.models.length);
  });
  it('are as large as NASA says, within 5%', () => {
    for (const { id, size } of specs.models) {
      expect(size.quote).toContain(String(size.metres));
      expect(sizeError(built[id]!.measuredM, size.metres), id).toBeLessThan(0.05);
    }
  });
  it('cite sources the catalogue has, on official pages', () => {
    const errors: string[] = [];
    checkSources(specs.sources, errors);
    expect(errors).toEqual([]);
    for (const { mission } of index.bodies) for (const id of [mission!.model!.sourceId, mission!.model!.sizeSourceId, ...(mission!.model!.released ? [mission!.model!.released.sourceId] : [])]) expect(known.has(id), id).toBe(true);
  });
  it('take Huygens off Cassini on the day NASA says it was released', () => {
    expect(utcDay(index.bodies.find(b => b.id === 'cassini')!.mission!.model!.released!.jdTdb)).toBe('2004-12-24');
  });
});

describe('committed spacecraft', () => {
  const index = SpacecraftFileSchema.parse(json(`${DIR}index.json`));
  const check = json('pipeline/reference/spacecraft-check.json') as SpacecraftCheck;
  const natural = BodiesFileSchema.parse(json(`${DATA}solar-system/bodies.json`)).bodies;
  const tables = new Map(natural.flatMap(b => b.orbit.type === 'table' || b.orbit.type === 'satellite'
    ? [[b.id, EphemerisTableSchema.parse(json(`${DATA}solar-system/ephemeris/${b.id}.json`))] as const] : []));
  const craft = index.bodies.map(b => {
    if (b.orbit.type !== 'trajectory') throw new Error(b.id);
    const bytes = readFileSync(DATA + b.orbit.table.file);
    const last = b.orbit.arcs.at(-1)!;
    return { body: b, orbit: { ...b.orbit, path: decodePath(new Uint8Array(bytes).buffer, last.first + last.count) }, bytes };
  });

  it('are the seven missions, in small files that match their index', () => {
    expect(index.bodies.map(b => b.id)).toEqual(specs.missions.map(m => m.id));
    let total = 0;
    for (const { orbit, bytes, body } of craft) {
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(orbit.table.sha256);
      expect(check.missions[body.id]!.sha256).toBe(orbit.table.sha256);
      expect(bytes.length % BYTES_PER_POINT).toBe(0);
      total += bytes.length;
    }
    expect(total).toBeLessThanOrEqual(1.5e6);
    expect(readdirSync(DIR).filter(f => f.endsWith('.bin'))).toHaveLength(7);
  });

  it('stay within 0.01% of independent Horizons positions', () => {
    for (const { body, orbit } of craft) check.missions[body.id]!.arcs.forEach(({ centreId, samples }, i) => {
      expect(orbit.arcs[i]!.centreId).toBe(centreId);
      expect(samples.length).toBeGreaterThan(10);
      for (const [jd, x, y, z] of samples) {
        const off = distance(arcState(orbit.path, orbit.arcs[i]!, jd)!.positionKm, [x, y, z]);
        expect(off, `${body.id} ${centreId} ${utcDay(jd)}`).toBeLessThan(toleranceKm(Math.hypot(x, y, z)) + 0.1);
      }
    });
  });

  it('have a place for every date of the mission', () => {
    for (const { body, orbit } of craft) {
      const { validFromJdTdb: from, validToJdTdb: to } = orbit.table;
      for (let i = 0; i <= 2000; i++) {
        const jd = Math.min(to, from + (to - from) * i / 2000);
        const weights = centreWeights(orbit, jd);
        expect(weights.reduce((s, w) => s + w.weight, 0), `${body.id} ${utcDay(jd)}`).toBeCloseTo(1, 9);
        for (const { arc } of weights) expect(arcState(orbit.path, arc, jd), `${body.id} ${arc.centreId} ${utcDay(jd)}`).not.toBeNull();
      }
    }
  });

  it('pass each body at the distance Horizons gives, in the app’s own positions', () => {
    for (const { body, orbit } of craft) {
      const bodies: Body[] = [...natural, { ...body, orbit }];
      for (const { momentId, bodyId, jdTdb, distanceKm } of check.missions[body.id]!.closest) {
        const states = systemState(bodies, tables, jdTdb);
        const km = distance(states.get(body.id)!.positionKm, states.get(bodyId)!.positionKm);
        // The Sun is the origin and planets are the centre of their part of the path. Moons bring their own table's error.
        const slack = ['io', 'europa', 'ganymede'].includes(bodyId) ? 500 : toleranceKm(distanceKm);
        expect(Math.abs(km - distanceKm), `${body.id} ${momentId}: ${km} against ${distanceKm}`).toBeLessThan(slack);
      }
    }
  });

  it('put every moment inside the mission, on its cited day, with a known body and source', () => {
    const known = new Set([...(json(`${DATA}sources.json`).sources as { id: string }[]).map(s => s.id), ...index.sources.map(s => s.id)]);
    for (const { body, orbit } of craft) {
      const spec = specs.missions.find(m => m.id === body.id)!;
      for (const [i, m] of body.mission!.moments.entries()) {
        expect(utcDay(m.jdTdb), `${body.id} ${m.id}`).toBe(spec.moments[i]!.date);
        expect(m.jdTdb).toBeGreaterThanOrEqual(orbit.table.validFromJdTdb);
        expect(m.jdTdb).toBeLessThanOrEqual(orbit.table.validToJdTdb);
        expect(known.has(m.sourceId)).toBe(true);
        if (m.bodyId) expect(natural.some(b => b.id === m.bodyId)).toBe(true);
      }
    }
  });

  it('never jump: a minute moves a craft no further than its speed and the fade allow', () => {
    for (const { body, orbit } of craft) {
      const bodies: Body[] = [...natural, { ...body, orbit }];
      for (const a of orbit.arcs) for (const jd of [a.fromJdTdb, a.fromJdTdb + a.fadeInDays, a.toJdTdb - a.fadeOutDays, a.toJdTdb]) {
        const minute = roundJd(1 / 1440);
        const [p, q] = [jd - minute, jd + minute].map(t => systemState(bodies, tables, t).get(body.id)!);
        if (!p!.inValidRange || !q!.inValidRange) continue;
        // 200 km/s is faster than anything but Parker, which is slower than that at every join.
        expect(distance(p!.positionKm, q!.positionKm), `${body.id} ${a.centreId} ${utcDay(jd)}`).toBeLessThan(120 * 200);
      }
    }
  });

});
