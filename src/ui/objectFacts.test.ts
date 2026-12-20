import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findSpkId, parseDetails, readNames } from '../core/populations/details';
import { decodeOrbits } from '../core/populations/orbit';
import { PopulationIndexSchema, recordCount } from '../core/populations/schema';
import { approximateAu, approximatePeriod, distanceDecimals, objectFacts } from './objectFacts';

const DATA = 'public/data/';
const index = PopulationIndexSchema.parse(JSON.parse(readFileSync(DATA + 'solar-system/populations/index.json', 'utf8')));
const data = { index, orbits: decodeOrbits(new Uint8Array(readFileSync(DATA + index.file)).buffer, recordCount(index)) };
const names = readNames(readFileSync(DATA + index.names.file, 'utf8'), index.count);
const facts = (spkid: number, jd = index.epochJdTdb) => {
  const object = findSpkId(names, spkid)!;
  return objectFacts(data, object, parseDetails(names.lines[object]!), jd, [1, 0, 0]);
};

const spkidOf = (fullName: string) => parseDetails(names.lines.find(l => l.split('\t')[1] === fullName)!).spkid;

describe('object facts', () => {
  it('shows no more digits than the measured error allows', () => {
    expect(distanceDecimals(2.5, 1.6)).toBe(1);
    expect(distanceDecimals(5, 0.06)).toBe(2);
    expect(distanceDecimals(43, 2.5)).toBe(0);
    expect(distanceDecimals(1, 0)).toBe(3);
    expect(approximateAu(3.14159, 1)).toBe('3.1 AU');
    expect(approximateAu(0.04, 1)).toBe('under 0.1 AU');
    expect(approximatePeriod(323.6)).toBe('324 days');
    expect(approximatePeriod(365.25 * 2506.2)).toBe('2,510 years');
  });

  it('describes Apophis as JPL does: an orbit of 324 days between 0.75 and 1.10 AU, tilted 3.3°', () => {
    const f = facts(20_099_942);
    expect(f.orbit).toContain('about 324 days');
    expect(f.orbit).toContain('as near as 0.75 AU and goes as far as 1.10 AU');
    expect(f.orbit).toContain('tilted 3.3°');
    expect(f.certainty).toMatch(/^JPL rates the orbit’s uncertainty 0 on a scale from 0 \(best\) to 9\. Its observations span \d+ years\.$/);
    expect(f.error).toContain('40 objects tested');
  });

  it('says when JPL gives no rating, and that every comet was tested', () => {
    const f = facts(1_000_132);
    expect(f.certainty).toBe('JPL gives this orbit no uncertainty rating. Its observations span 29 years.');
    expect(f.error).toMatch(/all [\d,]+ objects/);
  });

  it('states a comet’s period only where its eleven ellipses agree on it', () => {
    const at = (spkid: number, years: number) => facts(spkid, index.epochJdTdb + years * 365.25).orbit;
    // The Sun’s own motion swings the ellipse of a comet this far out between 1,400 and 390,000 AU.
    for (const years of [-4, 0, 8]) {
      expect(at(spkidOf('C/2016 M1 (PANSTARRS)'), years)).toMatch(/^It comes as near as 2\.21 AU to the Sun, on an orbit tilted [\d.]+° from Earth’s\. The orbit is so long/);
    }
    expect(at(1_000_132, 0)).toMatch(/about 2,[345]00 years/);
    expect(at(1_000_132, 0)).toMatch(/as far as 3[5-7]0 AU/);
    // Jupiter really did shorten this one in 2020.
    const p2 = spkidOf('P/2022 P2 (ZTF)');
    expect([at(p2, -10), at(p2, 0)].map(t => /about ([\d.]+) years/.exec(t)![1])).toEqual([expect.stringMatching(/^1[45]/), expect.stringMatching(/^9/)]);
  });

  it('gives no distances outside the shown dates', () => {
    const f = facts(20_099_942, index.toJdTdb + 1);
    expect([f.fromSun, f.fromEarth]).toEqual([null, null]);
    expect(f.orbit).toContain('324 days');
  });
});
