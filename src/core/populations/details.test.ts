import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findSpkId, formatDetails, orbitClassName, parseDetails, readNames, searchObjects, shortName } from './details';
import { PopulationIndexSchema } from './schema';

const index = PopulationIndexSchema.parse(JSON.parse(readFileSync('public/data/solar-system/populations/index.json', 'utf8')));
const names = readNames(readFileSync('public/data/' + index.names.file, 'utf8'), index.count);
const found = (text: string) => searchObjects(index, names, text).map(m => m.name);

describe('object details', () => {
  it('keeps JPL’s digits in the file and reads the line back, with nothing invented for missing values', () => {
    const line = formatDetails({ spkid: 20000588, fullName: '588 Achilles (A906 DN)', orbitClass: 'TJN', conditionCode: 0, arcDays: 43000, hazardous: false, text: { absoluteMagnitude: '8.20', diameterKm: '130.099' } });
    expect(line).toBe('20000588\t588 Achilles (A906 DN)\tTJN\t8.20\t130.099\t0\t43000\t');
    expect(parseDetails(line)).toEqual({ spkid: 20000588, fullName: '588 Achilles (A906 DN)', orbitClass: 'TJN', absoluteMagnitude: 8.2, diameterKm: 130.099, conditionCode: 0, arcDays: 43000, hazardous: false });
    expect(parseDetails('1000132\tC/1995 O1 (Hale-Bopp)\tCOM\t\t60.\t\t10665\t')).toMatchObject({ absoluteMagnitude: null, diameterKm: 60, conditionCode: null });
    expect(() => parseDetails('1\tx')).toThrow('2 columns');
  });

  it('shortens names the way people write them', () => {
    expect(['588 Achilles (A906 DN)', '(2025 OT908)', '12345 (1993 FT8)', '1P/Halley', 'C/1995 O1 (Hale-Bopp)', "6143 Pythagoras (1993 JV)"].map(shortName))
      .toEqual(['588 Achilles', '2025 OT908', '12345 (1993 FT8)', '1P/Halley', 'C/1995 O1 (Hale-Bopp)', '6143 Pythagoras']);
  });

  it('names every class in the file', () => {
    const classes = new Set(names.lines.map(l => l.split('\t')[2]!));
    for (const c of classes) expect(orbitClassName(c), c).not.toBe('Small body');
  });

  it('refuses a truncated file and finds an SPK-ID only as a whole number', () => {
    expect(() => readNames('a\tb\n', 2)).toThrow('1 objects, expected 2');
    expect(findSpkId(names, 2009994)).toBeNull();
    expect(names.lines[findSpkId(names, 20_000_588)!]).toContain('Achilles');
  });
});

describe('searching objects', () => {
  it('finds names, numbers and designations, the best match first', () => {
    expect(found('apophis')[0]).toBe('99942 Apophis');
    expect(found('99942')[0]).toBe('99942 Apophis');
    expect(found('hale-bopp')).toContain('C/1995 O1 (Hale-Bopp)');
    expect(found('2p')[0]).toBe('2P/Encke');
    expect(found('  2004   MN4 ')[0]).toBe('99942 Apophis');
    expect(found('588')[0]).toBe('588 Achilles');
    expect(found('achilles')[0]).toBe('588 Achilles');
  });

  it('keeps each group together, so that the arrow keys follow the list on screen', () => {
    const groups = searchObjects(index, names, 'wild').map(m => m.group.id);
    expect(new Set(groups).size).toBeGreaterThan(1);
    expect(groups.filter((g, i) => g !== groups[i - 1])).toHaveLength(new Set(groups).size);
  });

  it('waits for two characters, stops at its limit and stays quick', () => {
    expect(found('a')).toEqual([]);
    expect(found('zzzzqq')).toEqual([]);
    const start = performance.now();
    expect(found('an')).toHaveLength(12);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
