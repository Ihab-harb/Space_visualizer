import { describe, expect, it } from 'vitest';
import { verifyFields, type FieldsFile } from './fields';
import { pageText } from './quotedReference';

const Q_EARTH = 'The solar wind compresses its sunward side to a distance of only 6 to 10 times the radius of the Earth.';
const Q_JUP = 'The jovian magnetosphere extends three to seven million kilometers toward the Sun and then onward.';
const Q_AUR = 'The auroral oval lies at around 65–70 degrees north or south of the equator, encircling the polar caps.';
const PAGE = `<p>${Q_EARTH} ${Q_JUP} ${Q_AUR} Mars has no global magnetic field, but does have pockets of crustal magnetism.</p>`;
const pages = new Map([['p', pageText(PAGE)]]);
const src = { id: 'p', title: 'T', publisher: 'NASA', url: 'https://science.nasa.gov/x', license: 'NASA public domain' };

const file = (): FieldsFile => ({
  sources: [src],
  bodies: {
    earth: {
      magnetopause: { sourceId: 'p', quote: Q_EARTH, from: 6, to: 10, unit: 'radii' },
      aurora: { sourceId: 'p', quote: Q_AUR },
      auroraLatitude: { sourceId: 'p', quote: Q_AUR, from: 65, to: 70 },
    },
    jupiter: { magnetopause: { sourceId: 'p', quote: Q_JUP, from: 3e6, to: 7e6, unit: 'km' } },
    mars: { note: { sourceId: 'p', quote: 'Mars has no global magnetic field, but does have pockets of crustal magnetism.' } },
  },
});

describe('verifyFields', () => {
  it('passes a valid file', () => {
    expect(verifyFields(file(), pages)).toEqual([]);
  });
  it('fails a quote not on the page, naming the body', () => {
    const f = file();
    f.bodies.earth!.aurora = { sourceId: 'p', quote: 'This sentence is not anywhere on that page at all.' };
    expect(verifyFields(f, pages).join('\n')).toMatch(/earth aurora: quote not on page/);
  });
  it('fails a quote under 6 words', () => {
    const f = file();
    f.bodies.mars!.note = { sourceId: 'p', quote: 'Mars has no global field' };
    expect(verifyFields(f, pages).join('\n')).toMatch(/mars note: quote not on page|mars note: quote too short/);
    f.bodies.mars!.note = { sourceId: 'p', quote: 'Mars has no global magnetic' };
    expect(verifyFields(f, pages).join('\n')).toMatch(/mars note: quote too short/);
  });
  it('fails a from or to that is not in the quote', () => {
    const f = file();
    f.bodies.earth!.magnetopause!.from = 7;
    expect(verifyFields(f, pages).join('\n')).toMatch(/earth magnetopause: from 7 radii not in quote/);
    f.bodies.earth!.magnetopause!.from = 6; f.bodies.earth!.magnetopause!.to = 11;
    expect(verifyFields(f, pages).join('\n')).toMatch(/earth magnetopause: to 11 radii not in quote/);
    f.bodies.earth!.auroraLatitude!.to = 75;
    expect(verifyFields(f, pages).join('\n')).toMatch(/earth auroraLatitude: to 75 degrees not in quote/);
  });
  it('checks km values in km form and radii values in radii form', () => {
    const f = file();
    f.bodies.jupiter!.magnetopause!.unit = 'radii';
    expect(verifyFields(f, pages).join('\n')).toMatch(/jupiter magnetopause: from 3000000 radii not in quote/);
  });
  it('fails to below from', () => {
    const f = file();
    f.bodies.earth!.magnetopause = { sourceId: 'p', quote: Q_EARTH, from: 10, to: 6, unit: 'radii' };
    expect(verifyFields(f, pages).join('\n')).toMatch(/earth magnetopause: to 6 is below from 10/);
  });
  it('fails a paper source and an unofficial host', () => {
    const paper = { ...src, kind: 'paper' as const, doi: '10.1038/x1', journal: 'Nature', publisher: 'Nature', url: 'https://doi.org/10.1038/x1' };
    expect(verifyFields({ ...file(), sources: [paper] }, pages).join('\n')).toMatch(/papers are not allowed for fields/);
    expect(verifyFields({ ...file(), sources: [{ ...src, url: 'https://example.com/x' }] }, pages).join('\n')).toMatch(/not on an official host/);
  });
  it('fails an unregistered source', () => {
    const f = file();
    f.bodies.mars!.note = { sourceId: 'nope', quote: 'Mars has no global magnetic field, but does have pockets.' };
    expect(verifyFields(f, pages).join('\n')).toMatch(/mars note: source nope is not registered/);
  });
});
