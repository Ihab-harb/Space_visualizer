import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMoonExosphere, parseMoonFactSheet } from './nssdcMoonSheet';

const html = readFileSync('pipeline/fixtures/moonfact.html', 'utf8');
const sheet = parseMoonFactSheet(html);

describe('parseMoonFactSheet', () => {
  it('reads the Moon column', () => {
    expect(sheet.get('Semimajor axis')).toBe(384400);
    expect(sheet.get('Synodic period')).toBe(29.53);
    expect(sheet.get('Volumetric mean radius')).toBe(1737.4);
    expect(sheet.get('Mass')).toBe(7.346e22);
  });

  it('drops units and the asterisk from labels and takes the Moon value, not the Earth value', () => {
    expect(sheet.get('Perigee')).toBe(363300);
    expect(sheet.get('Apogee')).toBe(405500);
    expect(sheet.get('Mean density')).toBe(3344);
  });

  it('reads mass and distance scales from their own headers', () => {
    const changed = parseMoonFactSheet(html.replace('10<sup>24</sup> kg', '10<sup>23</sup> kg')
      .replace('Perigee (10<sup>6</sup> km)', 'Perigee (10<sup>3</sup> km)'));
    expect(changed.get('Mass')).toBe(7.346e21);
    expect(changed.get('Perigee')).toBe(363.3);
    expect(changed.get('Apogee')).toBe(405500);
  });

  it('rejects a missing exponent or a changed unit before publishing a wrong distance', () => {
    for (const unit of ['10<sup>x</sup> km', '10<sup>6</sup> m', 'km']) {
      expect(() => parseMoonFactSheet(html.replace('Apogee (10<sup>6</sup> km)', `Apogee (${unit})`))).toThrow(/unknown unit/);
    }
  });

  it('reads the first number of a range', () => {
    expect(sheet.get('Inclination to Earth equator')).toBe(18.28);
  });
});

describe('parseMoonExosphere', () => {
  const exo = parseMoonExosphere(html, 'nssdca-moon-fact-sheet');
  const get = (name: string) => exo.numberDensity!.find((g) => g.name === name)!;

  it('reads the night composition as upper-limit number densities', () => {
    expect(exo.kind).toBe('exosphere');
    expect(exo.major).toEqual([]);
    expect(exo.minor).toEqual([]);
    expect(exo.basis).toBe('night, particles per cubic cm');
    expect(exo.numberDensity).toHaveLength(9);
    expect(get('Helium 4')).toEqual({ name: 'Helium 4', formula: '⁴He', amount: 40000, unit: 'cm⁻³', upperLimit: true, sourceId: 'nssdca-moon-fact-sheet' });
    expect(get('Argon 40').amount).toBe(30000);
    expect(get('Hydrogen').formula).toBe('H2');
    expect(get('Carbon Dioxide').amount).toBe(1000);
    expect(get('Methane').amount).toBe(1000);
  });

  it("puts the sheet's caveats and the trace and possible entries in the note, not as numbers", () => {
    const text = exo.note!.text;
    expect(text).toContain('Composition of the tenuous lunar atmosphere is poorly known and variable, these are estimates of the upper limits of the nighttime ambient atmosphere composition.');
    expect(text).toContain('Daytime levels were difficult to measure due to heating and outgassing of Apollo surface experiments.');
    expect(text).toContain('Trace: Oxygen (O⁺), Aluminum (Al⁺), Silicon (Si⁺)');
    expect(text).toContain('Possible: Phosphorus (P⁺), Sodium (Na⁺), Magnesium (Mg⁺)');
    expect(exo.numberDensity!.some((g) => /Oxygen|Sodium/.test(g.name))).toBe(false);
    expect(exo.note!.sourceId).toBe('nssdca-moon-fact-sheet');
  });

  it('throws when the composition block is missing', () => {
    expect(() => parseMoonExosphere('<pre>nothing here</pre>', 's')).toThrow(/Estimated Composition/);
  });
});

describe('parseMoonExosphere guards (carry-over row 159)', () => {
  it('throws when the caveat paragraph after the composition block is missing', () => {
    const cut = html.replace(/Composition of the tenuous lunar atmosphere[\s\S]*?Apollo surface experiments\./, '');
    expect(() => parseMoonExosphere(cut, 's')).toThrow(/caveat/);
  });
  it('throws when the caveat no longer says the numbers are upper limits', () => {
    const changed = html.replace(/estimates of the upper limits of the nighttime/, 'estimates of the nighttime');
    expect(() => parseMoonExosphere(changed, 's')).toThrow(/upper limit/);
  });
  it('throws on a gas with no formula on the sheet and none known, instead of using its name', () => {
    const changed = html.replace('Methane - 1000', 'Unobtainium - 1000');
    expect(() => parseMoonExosphere(changed, 's')).toThrow(/no formula for "Unobtainium"/);
  });
});
