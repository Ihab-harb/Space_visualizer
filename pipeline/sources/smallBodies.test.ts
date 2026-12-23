import { describe, expect, it } from 'vitest';
import eros from '../fixtures/sbdb-433.json';
import comet from '../fixtures/sbdb-67P.json';
import { parseSmallBody, SMALL_BODIES, checkVectorHeader } from './smallBodies';

const e = SMALL_BODIES.find(s => s.id === 'eros')!;
const c = SMALL_BODIES.find(s => s.id === '67p')!;

describe('curated SBDB objects', () => {
  it('preserves the original units, epoch, physical size and condition code', () => {
    const s = parseSmallBody(e, eros);
    expect(s.basis).toMatchObject({ epochJdTdb: 2461200.5, aAu: 1.458243716760167, meanMotionDegDay: 0.5597046347038453 });
    expect(s.diameterKm).toBe(16.84);
    expect(s.solution.conditionCode).toBe(0);
    expect(s.group).toBe('near-earth');
  });

  it('keeps the apparition identifier intact and does not classify a near-Earth comet as an asteroid', () => {
    expect(parseSmallBody(c, comet)).toMatchObject({ group: 'comet', solution: { solutionId: 'K284/1' }, diameterKm: 3.4 });
    expect(() => parseSmallBody(e, comet)).toThrow();
    expect(() => parseSmallBody(c, eros)).toThrow();
  });

  it.each(['units', 'epoch', 'frame', 'mixed', 'missing', 'duplicate', 'empty', 'negative', 'open', 'kind', 'class', 'neo', 'name'])('rejects %s', issue => {
    const d = structuredClone(eros);
    const n = d.orbit.elements.find(p => p.name === 'n')!;
    switch (issue) {
      case 'units': n.units = 'deg'; break;
      case 'epoch': d.orbit.epoch = ''; break;
      case 'frame': d.orbit.equinox = 'B1950'; break;
      case 'mixed': d.orbit.orbit_id = '660'; break;
      case 'missing': d.phys_par = []; break;
      case 'duplicate': d.orbit.elements.push(n); break;
      case 'empty': n.value = ' '; break;
      case 'negative': d.phys_par[0]!.value = '-1'; break;
      case 'open': d.orbit.elements.find(p => p.name === 'e')!.value = '1'; break;
      case 'kind': d.object.kind = 'cn'; break;
      case 'class': d.object.orbit_class.code = 'MBA'; break;
      case 'neo': d.object.neo = false; break;
      case 'name': d.object.fullname = '433 Not Eros'; break;
    }
    expect(() => parseSmallBody(e, d)).toThrow();
  });

  it('rejects mismatches in Horizons provenance and coordinate conventions', () => {
    const header = [
      'Target body name: 67P/Churyumov-Gerasimenko       {source: JPL#K284/1}',
      'Center body name: Sun (10)   {source: DE441}', 'Output units    : KM-S',
      'Output type     : GEOMETRIC cartesian states', 'Reference frame : Ecliptic of J2000.0',
      '            JDTDB,            Calendar Date (TDB), X, Y, Z,',
    ].join('\n');
    const s = parseSmallBody(c, comet);
    checkVectorHeader(header, s);
    for (const wrong of ['67P/', 'K284/1', 'Sun (10)', 'KM-S', 'GEOMETRIC', 'J2000.0', 'JDTDB']) {
      expect(() => checkVectorHeader(header.replace(wrong, 'wrong'), s)).toThrow();
    }
  });
});
