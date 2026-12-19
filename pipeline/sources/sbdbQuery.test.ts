import { describe, expect, it } from 'vitest';
import { listedUrl, parseListed, parsePopulation, populationUrl } from './sbdbQuery';

const signature = { source: 'NASA/JPL SBDB (Small-Body DataBase) Query API', version: '1.0' };
const fields = ['spkid', 'epoch', 'e', 'a', 'i', 'om', 'w', 'ma', 'condition_code', 'class'];
/** Recorded on 2026-12-19: 944 Hidalgo. */
const hidalgo: (string | number | null)[] = [20000944, '2461200.5', '.6620702856477546', '5.72873612999975', '42.52432195058086', '21.33336118609254', '56.62737400180298', '199.6832142843304', '0', 'CEN'];
const answer = (data: unknown[], extra = {}) => JSON.stringify({ signature, fields, count: data.length, data, ...extra });

describe('SBDB population queries', () => {
  it('asks for full precision, the group’s classes and the belt’s brightness limit', () => {
    const belt = new URL(populationUrl('belt')).searchParams;
    expect(belt.get('sb-class')).toBe('IMB,MBA,OMB,MCA');
    expect(belt.get('full-prec')).toBe('1');
    expect(belt.get('sb-cdata')).toBe('{"AND":["H|LE|15"]}');
    expect(new URL(populationUrl('trojans')).searchParams.has('sb-cdata')).toBe(false);
    expect(new URL(listedUrl('belt')).searchParams.has('sb-cdata')).toBe(false);
  });

  it('reads a recorded row, with a missing condition code kept as unknown', () => {
    expect(parsePopulation(answer([hidalgo]), 'centaurs')).toEqual([{
      spkid: 20000944, epochJdTdb: 2461200.5, e: 0.6620702856477546, aAu: 5.72873612999975, iDeg: 42.52432195058086,
      nodeDeg: 21.33336118609254, periDeg: 56.62737400180298, meanAnomalyDeg: 199.6832142843304, conditionCode: 0,
    }]);
    expect(parsePopulation(answer([hidalgo.with(8, null)]), 'centaurs')[0]!.conditionCode).toBeNull();
  });

  it.each([
    ['a short answer', answer([hidalgo], { count: 2 }), '1 rows of 2'],
    ['reordered fields', answer([hidalgo], { fields: [...fields].reverse() }), 'unexpected fields'],
    ['a malformed element', answer([hidalgo.with(3, '5.7 AU')]), 'row 0'],
    ['an unbound orbit', answer([hidalgo.with(2, '1.0007')]), 'not a bound orbit'],
    ['another class', answer([hidalgo.with(9, 'TNO')]), 'has class TNO'],
    ['a repeated object', answer([hidalgo, hidalgo]), 'appears twice'],
  ])('rejects %s', (_, text, message) => {
    expect(() => parsePopulation(text, 'centaurs')).toThrow(message);
  });

  it('leaves out an object whose elements JPL does not give', () => {
    const barely = ['50137782', '2452500.5', '0.', '46.5815468', '0.35725', '140.06306', '169.83138', null, '9', 'TNO'];
    expect(parsePopulation(answer([barely]), 'kuiper')).toEqual([]);
  });

  it('reads the total and rejects another service', () => {
    expect(parseListed(JSON.stringify({ signature, count: '1173', data: [[20000944]] }))).toBe(1173);
    expect(() => parseListed(JSON.stringify({ signature: { source: 'x', version: '1.0' }, count: 1 }))).toThrow();
  });
});
