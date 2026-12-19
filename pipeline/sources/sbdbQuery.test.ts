import { describe, expect, it } from 'vitest';
import { listedUrl, parseComets, parseListed, parsePopulation, populationUrl } from './sbdbQuery';

const signature = { source: 'NASA/JPL SBDB (Small-Body DataBase) Query API', version: '1.0' };
const fields = ['spkid', 'epoch', 'e', 'a', 'i', 'om', 'w', 'ma', 'condition_code', 'class', 'full_name', 'H', 'diameter', 'data_arc', 'pha', 'pdes', 'prefix', 'two_body'];
/** Recorded on 2026-12-20: 944 Hidalgo, and C/1995 O1 (Hale-Bopp), whose class also holds objects JPL calls asteroids. */
const hidalgo: (string | number | null)[] = [20000944, '2461200.5', '.6620702856477546', '5.72873612999975', '42.52432195058086', '21.33336118609254', '56.62737400180298', '199.6832142843304', '0', 'CEN', '   944 Hidalgo (A920 UB)', '10.53', '52.45', '37353', 'N', '944', null, null];
const haleBopp = [1000132, '2459837.5', '.9949810027633206', '177.4333839117583', '89.28759424740302', '282.7334213961641', '130.4146670659176', '3.838794400378473', null, 'COM', '     C/1995 O1 (Hale-Bopp)', null, '60.', '10665', null, '1995 O1', 'C', null];
const answer = (data: unknown[], extra = {}) => JSON.stringify({ signature, fields, count: data.length, data, ...extra });

describe('SBDB population queries', () => {
  it('asks for full precision, the group’s classes and the belt’s brightness limit', () => {
    const belt = new URL(populationUrl('belt')).searchParams;
    expect(belt.get('sb-class')).toBe('IMB,MBA,OMB,MCA');
    expect(belt.get('full-prec')).toBe('1');
    expect(belt.get('sb-cdata')).toBe('{"AND":["H|LE|15"]}');
    expect(new URL(populationUrl('trojans')).searchParams.has('sb-cdata')).toBe(false);
    expect(new URL(listedUrl('belt')).searchParams.has('sb-cdata')).toBe(false);
    const comets = new URL(populationUrl('comets')).searchParams;
    expect([comets.get('sb-kind'), comets.has('sb-class')]).toEqual(['c', false]);
  });

  it('reads a recorded row, with a missing condition code kept as unknown', () => {
    expect(parsePopulation(answer([hidalgo]), 'centaurs')).toEqual([{
      spkid: 20000944, epochJdTdb: 2461200.5, e: 0.6620702856477546, aAu: 5.72873612999975, iDeg: 42.52432195058086,
      nodeDeg: 21.33336118609254, periDeg: 56.62737400180298, meanAnomalyDeg: 199.6832142843304, conditionCode: 0,
      fullName: '944 Hidalgo (A920 UB)', designation: '944', orbitClass: 'CEN', absoluteMagnitude: '10.53', diameterKm: '52.45', arcDays: 37353, hazardous: false,
    }]);
    expect(parsePopulation(answer([hidalgo.with(8, null)]), 'centaurs')[0]!.conditionCode).toBeNull();
  });

  it('reads comets without using their own elements, which can be open or missing', () => {
    const open = haleBopp.with(0, 1003517).with(2, '1.0006').with(4, null).with(17, 'T');
    expect(parseComets(answer([haleBopp, open]))).toEqual([
      { spkid: 1000132, fullName: 'C/1995 O1 (Hale-Bopp)', designation: '1995 O1', orbitClass: 'COM', absoluteMagnitude: null, diameterKm: '60.', conditionCode: null, arcDays: 10665, hazardous: false, prefix: 'C', twoBody: false },
      expect.objectContaining({ spkid: 1003517, twoBody: true }),
    ]);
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
    const barely = ['50137782', '2452500.5', '0.', '46.5815468', '0.35725', '140.06306', '169.83138', null, '9', 'TNO', '       (2002 PQ145)', null, null, '1', 'N', '2002 PQ145', null, null];
    expect(parsePopulation(answer([barely]), 'kuiper')).toEqual([]);
  });

  it('reads the total and rejects another service', () => {
    expect(parseListed(JSON.stringify({ signature, count: '1173', data: [[20000944]] }))).toBe(1173);
    expect(() => parseListed(JSON.stringify({ signature: { source: 'x', version: '1.0' }, count: 1 }))).toThrow();
  });
});
