import { describe, expect, it } from 'vitest';
import { realDetails } from '../../test/realData';
import { makeMarsDetails } from '../../test/detailsFixtures';
import { fieldsRows, fieldsSentences, hasDipole, unstatedFieldText, FIELDS_NOTE } from './fieldsModel';

const rows = (id: string) => Object.fromEntries(fieldsRows(realDetails(id)).map((r) => [r.label, r]));

describe('fieldsRows', () => {
  it('Earth: every row as the sheets and pages state it, each cited', () => {
    const r = rows('earth');
    expect(r['Dipole strength']).toMatchObject({ value: '0.306 G·R³', sourceId: 'nssdca-earth-fact-sheet' });
    expect(r['Tilt']).toMatchObject({ value: 'Dipole pole 80.65° N, 72.68° W', sourceId: 'nssdca-earth-fact-sheet' });
    expect(r['Offset']).toMatchObject({ value: '0.076 R · not drawn' });
    expect(r['Surface field']).toMatchObject({ value: '0.24–0.66 G' });
    expect(r['Magnetopause']).toMatchObject({ value: '6–10 Earth radii', sourceId: 'nasa-image-earths-magnetosphere' });
    expect(r['Aurora latitude']).toMatchObject({ value: '65–70°', sourceId: 'esa-cluster-high-latitude-auroras' });
    for (const row of Object.values(r)) expect(row.sourceId).toBeTruthy();
  });

  it('Jupiter: the sheet wording for the tilt, the magnetopause in million km, an illustrative aurora position', () => {
    const r = rows('jupiter');
    expect(r['Tilt']!.value).toBe('9.4° toward 200.1°');
    expect(r['Magnetopause']).toMatchObject({ value: '3–7 million km', sourceId: 'nasa-voyager-fact-sheet' });
    expect(r['Aurora latitude']).toEqual({ label: 'Aurora latitude', value: 'position illustrative' });
  });

  it('Uranus and Neptune say the tilt direction is as at the Voyager 2 flyby', () => {
    expect(rows('uranus')['Tilt']!.value).toBe('58.6° toward 53.6° · direction as at the Voyager 2 flyby');
    expect(rows('neptune')['Tilt']!.value).toBe('46.9° toward 288° · direction as at the Voyager 2 flyby');
    expect(rows('uranus')['Offset']!.value).toBe('0.352 R · not drawn');
  });

  it('a dipole body with no quoted distance says "not stated", with no citation', () => {
    for (const id of ['saturn', 'uranus', 'neptune', 'mercury']) expect(rows(id)['Magnetopause']).toEqual({ label: 'Magnetopause', value: 'not stated' });
  });

  it('Mercury, with no aurora, has no aurora row; aligned bodies say so', () => {
    expect(rows('mercury')['Aurora latitude']).toBeUndefined();
    expect(rows('saturn')['Tilt']!.value).toBe('0° · aligned with the spin axis');
  });

  it('bodies without a global dipole have no rows', () => {
    for (const id of ['venus', 'mars', 'moon', 'sun']) expect(fieldsRows(realDetails(id))).toEqual([]);
  });
});

describe('fieldsSentences', () => {
  it('Venus: the cited "no global field" sentence; Moon: its note; Mars: the crustal note', () => {
    expect(fieldsSentences(realDetails('venus')).lead).toEqual({ text: 'No global magnetic field', sourceId: 'nssdca-planetary-fact-sheet' });
    expect(fieldsSentences(realDetails('moon')).lead!.sourceId).toBe('nasa-science-moon-facts');
    expect(fieldsSentences(realDetails('mars')).note!.sourceId).toBe('esa-mars-express-crustal-fields');
  });
  it('Earth: the aurora sentence and no lead', () => {
    const s = fieldsSentences(realDetails('earth'));
    expect(s.lead).toBeNull();
    expect(s.aurora!.text).toContain('aurorae');
  });
  it('an unstated field has no rows, no dipole and no lead; the drawer sentence names the body', () => {
    const d = { ...makeMarsDetails(), bodyId: 'deimos', magnetosphere: { kind: 'unstated' as const } };
    expect(fieldsRows(d)).toEqual([]);
    expect(hasDipole(d)).toBe(false);
    expect(fieldsSentences(d).lead).toBeNull();
    expect(unstatedFieldText('Deimos')).toBe('No official source used here says whether Deimos has a magnetic field.');
  });
  it('the fixed line', () => {
    expect(FIELDS_NOTE).toBe("The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data.");
  });
});
