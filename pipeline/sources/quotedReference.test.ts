import { describe, expect, it } from 'vitest';
import { OFFICIAL_HOSTS, OPEN_COPY_HOSTS, TRUSTED_JOURNALS, canonicalJournal, quotePageUrl, type CuratedSource, degreesIn, kmIn, normaliseQuote, numbersIn, pageText, percentIn, radiiIn, quoteHasDate, quoteHasKm, quoteHasNumber, quoteHasPercent, quoteOnPage, verifyInteriors, verifyMissions, checkQuote, checkSources } from './quotedReference';

const html = '<html><script>x</script><p>Mars has a core about 2,100 miles (3,400 km)&nbsp;wide &mdash; it&rsquo;s liquid.</p><p>Mariner 4 launched on Nov. 28, 1964, and flew past Mars on July 14, 1965.</p></html>';

describe('quoted references (Review Focus #1)', () => {
  it('normalises page text and finds quotes regardless of entities and dashes', () => {
    expect(pageText(html)).toContain("about 2,100 miles (3,400 km) wide - it's liquid.");
    expect(quoteOnPage('a core about 2,100 miles (3,400 km) wide', pageText(html))).toBe(true);
    expect(quoteOnPage('a core about 2,200 miles', pageText(html))).toBe(false);
  });
  it('matches whole numbers only, so km is accepted and miles is not mistaken for km', () => {
    const q = 'a core about 2,100 miles (3,400 km) wide';
    expect(numbersIn(q)).toEqual([2100, 3400]);
    expect(quoteHasNumber(q, 3400)).toBe(true);
    expect(quoteHasNumber(q, 340)).toBe(false);
    expect(numbersIn('between 1650–1675 km')).toEqual([1650, 1675]);
  });
  it('accepts only numbers stated in kilometres (the miles-first trap)', () => {
    const q = 'a core about 2,100 miles (3,400 km) wide';
    expect(kmIn(q)).toEqual([3400]);
    expect(quoteHasKm(q, 3400)).toBe(true);
    expect(quoteHasKm(q, 2100)).toBe(false);
    expect(kmIn('a core radius between 1,650 and 1,675 km')).toEqual([1650, 1675]);
    expect(kmIn('roughly 1650 to 1675 kilometers')).toEqual([1650, 1675]);
  });
  it('finds mission dates written several ways', () => {
    const q = ['Mariner 4 launched on Nov. 28, 1964, and flew past Mars on July 14, 1965.'];
    expect(quoteHasDate(q, '1964-11-28')).toBe(true);
    expect(quoteHasDate(q, '1965-07-14')).toBe(true);
    expect(quoteHasDate(q, '1965-07-15')).toBe(false);
  });
  it('reports a layer whose number is not in its quote', () => {
    const pages = new Map([['p', pageText(html)]]);
    const file = {
      sources: [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/mars', license: 'l' }],
      bodies: { mars: { layers: [{ id: 'core', name: 'Core', from: 'radius' as const, outer: { min: 2100, max: 2100, sourceId: 'p', quote: 'a core about 2,100 miles (3,400 km) wide' }, inner: { min: 0, max: 0, sourceId: 'p', quote: 'a core about 2,100 miles (3,400 km) wide' }, state: 'liquid' as const, composition: null, uncertain: false }] } },
    };
    expect(verifyInteriors(file, pages).join()).toMatch(/2100 km not in quote/); // 2,100 is miles in the quote
    file.bodies.mars.layers[0]!.outer.min = 3400;
    file.bodies.mars.layers[0]!.outer.max = 3400;
    expect(verifyInteriors(file, pages)).toEqual([]);
  });
  it('reports a mission quote missing from the page and an arrival date not in any quote', () => {
    const pages = new Map([['p', pageText(html)]]);
    const file = {
      sources: [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/mars', license: 'l' }],
      bodies: { mars: { discovery: { kind: 'antiquity' as const, sourceId: 'p', quote: 'a core about 2,100 miles (3,400 km) wide' }, missions: [{ id: 'mariner-4', name: 'Mariner 4', agency: 'NASA', type: 'flyby' as const, launchDate: '1964-11-28', arrivalDate: '1965-07-15', endDate: null, outcome: 'success' as const, sourceId: 'p', quotes: ['Mariner 4 launched on Nov. 28, 1964, and flew past Mars on July 14, 1965.'] }] } },
    };
    expect(verifyMissions(file, pages).join()).toMatch(/mariner-4.*arrival 1965-07-15/);
  });
});

describe('page text and quote normalisation', () => {
  it('straightens curly quotes, dashes and NBSP in both page and quote', () => {
    expect(normaliseQuote('“it’s” a—b–c d')).toBe('"it\'s" a-b-c d');
    expect(quoteOnPage('it’s  a—b', pageText('<p>it&#8217;s a&ndash;b</p>'))).toBe(true);
  });
  it('excludes script, style and noscript content', () => {
    const h = '<style>.a{}</style><script>var secret = 1;</script><noscript>nojs</noscript><p>shown</p>';
    const t = pageText(h);
    expect(t).toBe('shown');
    expect(quoteOnPage('secret', t)).toBe(false);
  });
  it('finds a quote that straddles tag boundaries', () => {
    const t = pageText('<p>The core is <b>about 3,400</b> <a href="#">km</a> across.</p>');
    expect(quoteOnPage('core is about 3,400 km across', t)).toBe(true);
  });
  it('is case-insensitive and rejects an empty quote', () => {
    expect(quoteOnPage('CORE IS', 'the core is hot')).toBe(true);
    expect(quoteOnPage('', 'anything')).toBe(false);
  });
});

describe('numbers', () => {
  it('handles thousands commas, decimals and whole-number boundaries', () => {
    expect(numbersIn('3.25 and 2,100')).toEqual([3.25, 2100]);
    expect(quoteHasNumber('about 18300 km', 1830)).toBe(false);
    expect(quoteHasNumber('about 1830 km', 1830)).toBe(true);
  });
});

describe('kmIn and percentIn', () => {
  it('reads each range form', () => {
    expect(kmIn('1,650–1,675 km')).toEqual([1650, 1675]);
    expect(kmIn('1650-1675 km')).toEqual([1650, 1675]);
    expect(kmIn('between 1,650 and 1,675 km')).toEqual([1650, 1675]);
    expect(kmIn('1650 to 1675 kilometers')).toEqual([1650, 1675]);
    expect(kmIn('1650 to 1675 kilometres')).toEqual([1650, 1675]);
  });
  it('accepts attached and spaced units, decimals, and ignores speeds and miles', () => {
    expect(kmIn('1737.4km')).toEqual([1737.4]);
    expect(kmIn('about 2,100 miles (3,400 km)')).toEqual([3400]);
    expect(kmIn('2,100 miles to 3,400 km')).toEqual([3400]);
    expect(kmIn('moving 5 km/s over 40 km')).toEqual([40]);
  });
  it('reads numbers right after a (km) table label', () => {
    expect(kmIn('Core radius (km) 3485')).toEqual([3485]);
    expect(kmIn('Core radius (km) 1830 3485')).toEqual([1830, 3485]);
    expect(kmIn('Core radius (km) 1830 ** 3485 Ellipticity 0.5')).toEqual([1830, 3485]);
    expect(kmIn('Mean radius (km) 6371.000 Core radius (km) 3485')).toEqual([6371, 3485]);
    expect(kmIn('(km) is the unit used. In 1965 Mariner flew by')).toEqual([]);
    expect(kmIn('Radius (km) of Mars is 3389 and 1965')).toEqual([]);
  });
  it('reads percentages the same way', () => {
    expect(percentIn('about 55% of the radius')).toEqual([55]);
    expect(percentIn('from 20 to 25 percent of the radius')).toEqual([20, 25]);
    expect(percentIn('55 km and 30 %')).toEqual([30]);
    expect(quoteHasPercent('about 55% of the radius', 55)).toBe(true);
    expect(quoteHasPercent('about 55% of the radius', 5)).toBe(false);
  });
});

describe('number words and "million"', () => {
  it('reads number words one to twenty as a range with a unit', () => {
    expect(kmIn('which extends three to seven million kilometers toward the Sun')).toEqual([3e6, 7e6]);
    expect(kmIn('a depth of twelve kilometers')).toEqual([12]);
    expect(kmIn('between nineteen and twenty km')).toEqual([19, 20]);
  });
  it('reads a million multiplier on digits and decimals', () => {
    expect(kmIn('about 2 million kilometers away')).toEqual([2e6]);
    expect(kmIn('1.5 million km')).toEqual([1.5e6]);
  });
  it('does not read a word inside another word, or a word without the unit', () => {
    expect(kmIn('someone walked tenfold farther than eleven miles')).toEqual([]);
    expect(kmIn('one of the craters is 40 km wide')).toEqual([40]);
  });
  it('reads radii, including "N to M times the radius of ..."', () => {
    expect(radiiIn('a distance of only 6 to 10 times the radius of the Earth')).toEqual([6, 10]);
    expect(radiiIn('about six to 10 times the radius of the Earth')).toEqual([6, 10]);
    expect(radiiIn("between 20 and 35 times Saturn's radius")).toEqual([20, 35]);
    expect(radiiIn('at 18 Uranus radii and 3 radii')).toEqual([18, 3]);
    expect(radiiIn('a radius of 6371 km')).toEqual([]);
  });
  it('reads degrees', () => {
    expect(degreesIn('lies at around 65–70 degrees north or south of the equator')).toEqual([65, 70]);
    expect(degreesIn('tilted by 47° toward the east')).toEqual([47]);
    expect(degreesIn('about 65 percent of 70 km')).toEqual([]);
    expect(degreesIn('a mean of 15 degrees Celsius, up to 40 degrees F and 300 degrees Kelvin')).toEqual([]);
    expect(degreesIn('about 464 °C at the surface')).toEqual([]);
  });
});

const Y = { yearOnly: true };

describe('quoteHasDate formats', () => {
  it.each([
    'It launched on November 28, 1964.',
    'It launched on Nov. 28, 1964.',
    'It launched on Nov 28, 1964.',
    'It launched on 28 November 1964.',
    'It launched on 1964-11-28.',
    'It launched on November 28th, 1964.',
    'It launched on Nov. 28 1964.',
  ])('finds 1964-11-28 in %s', (q) => {
    expect(quoteHasDate([q], '1964-11-28')).toBe(true);
  });
  it('handles abbreviations and ordinals', () => {
    expect(quoteHasDate(['on Sept. 5, 1977'], '1977-09-05')).toBe(true);
    expect(quoteHasDate(['on Sep 5, 1977'], '1977-09-05')).toBe(true);
    expect(quoteHasDate(['on Jan. 3, 2004'], '2004-01-03')).toBe(true);
    expect(quoteHasDate(['on Feb. 3, 2004'], '2004-02-03')).toBe(true);
    expect(quoteHasDate(['on Aug. 20, 1975'], '1975-08-20')).toBe(true);
    expect(quoteHasDate(['on July 14th, 1965'], '1965-07-14')).toBe(true);
    expect(quoteHasDate(['on 1st June 1990'], '1990-06-01')).toBe(true);
  });
  it('does not confuse months, days or years', () => {
    expect(quoteHasDate(['on Nov. 28, 1964'], '1964-12-28')).toBe(false);
    expect(quoteHasDate(['on Nov. 28, 1964'], '1964-11-29')).toBe(false);
    expect(quoteHasDate(['on Nov. 28, 1964'], '1965-11-28')).toBe(false);
    expect(quoteHasDate(['on Nov. 128, 1964'], '1964-11-28')).toBe(false);
    expect(quoteHasDate(['on Nov. 28, 19640'], '1964-11-28')).toBe(false);
    expect(quoteHasDate([], '1964-11-28')).toBe(false);
  });
  it('applies the year-only rule only to dates ending -01-01', () => {
    expect(quoteHasDate(['planned for launch in 2028'], '2028-01-01')).toBe(false); // day-level by default
    expect(quoteHasDate(['planned for launch in 2028'], '2028-01-01', Y)).toBe(true);
    expect(quoteHasDate(['planned for launch in 2028'], '2028-03-01', Y)).toBe(false);
    expect(quoteHasDate(['planned for launch in 2028'], '2028-01-02', Y)).toBe(false);
    expect(quoteHasDate(['launched January 2, 2028'], '2028-01-01', Y)).toBe(false);
    expect(quoteHasDate(['launched January 1, 2028'], '2028-01-01', Y)).toBe(true);
    expect(quoteHasDate(['planned for launch in 2029'], '2028-01-01', Y)).toBe(false);
  });
});

describe('verify messages', () => {
  const src = [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/mars', license: 'l' }];
  const layer = (over: Record<string, unknown>) => ({
    id: 'l', name: 'L', from: 'radius' as const,
    outer: { min: 10, max: 10, sourceId: 'p', quote: 'the inner layer radius is 10 km' },
    inner: { min: 0, max: 0, sourceId: 'p', quote: 'the inner layer radius is 10 km' },
    state: 'solid' as const, composition: null, uncertain: false, ...over,
  });
  it('reports a range whose min is over its max', () => {
    const pages = new Map([['p', 'the inner layer radius is 10 km and more']]);
    const q = 'the inner layer radius is 10 km';
    const out = verifyInteriors({ sources: src, bodies: { x: { layers: [layer({ outer: { min: 100, max: 50, sourceId: 'p', quote: q } })] } } }, pages);
    expect(out.filter((e) => /min 100 is over max 50/.test(e))).toEqual(['x/l: outer min 100 is over max 50']);
  });
  it('reports a reversed bound even when its source page is missing', () => {
    const outer = { min: 100, max: 50, sourceId: 'p', quote: 'the layer is 50 to 100 km thick' };
    const out = verifyInteriors({ sources: src, bodies: { x: { layers: [layer({ outer })] } } }, new Map());
    expect(out).toContain('x/l: outer min 100 is over max 50');
  });
  it('reports unregistered sources, missing pages, quotes off the page and bad composition', () => {
    const pages = new Map([['p', 'the inner layer radius is 10 km and more']]);
    const bad = layer({
      outer: { min: 10, max: 10, sourceId: 'zzz', quote: 'the inner layer radius is 10 km' },
      inner: { min: 0, max: 0, sourceId: 'p', quote: 'this sentence is not on the page' },
      composition: { sourceId: 'p', quote: 'mostly iron and nickel in the core', text: 'iron' },
    });
    const out = verifyInteriors({ sources: src, bodies: { x: { layers: [bad] } } }, pages).join('\n');
    expect(out).toMatch(/zzz is not registered/);
    expect(out).toMatch(/inner: quote not on page/);
    expect(out).toMatch(/composition: quote not on page/);
    expect(verifyInteriors({ sources: src, bodies: { x: { layers: [layer({})] } } }, new Map()).join()).toMatch(/no page text/);
  });
  it('checks percent layers as percentages and exempts zero', () => {
    const pages = new Map([['p', 'the core is 55% of the radius']]);
    const q = 'the core is 55% of the radius';
    const ok = layer({ from: 'percent', outer: { min: 55, max: 55, sourceId: 'p', quote: q }, inner: { min: 0, max: 0, sourceId: 'p', quote: q } });
    expect(verifyInteriors({ sources: src, bodies: { x: { layers: [ok] } } }, pages)).toEqual([]);
    const bad = layer({ from: 'percent', outer: { min: 56, max: 55, sourceId: 'p', quote: q }, inner: { min: 0, max: 0, sourceId: 'p', quote: q } });
    expect(verifyInteriors({ sources: src, bodies: { x: { layers: [bad] } } }, pages).join()).toMatch(/56 percent not in quote/);
  });
  it('checks discovery dates and mission launch dates', () => {
    const pages = new Map([['p', 'Found by Galileo on January 7, 1610. The probe is planned for launch in 2028.']]);
    const file = {
      sources: src,
      bodies: {
        jupiter: {
          discovery: { kind: 'discovered' as const, sourceId: 'p', quote: 'Found by Galileo on January 7, 1610', by: 'Galileo', date: '1610-01-08', method: 'telescope' },
          missions: [{ id: 'm', name: 'M', agency: 'NASA', type: 'probe' as const, launchDate: '2028-01-01', arrivalDate: null, endDate: null, outcome: 'planned' as const, sourceId: 'p', quotes: ['The probe is planned for launch in 2028.'] }],
        },
      },
    };
    const out = verifyMissions(file, pages);
    expect(out.join()).toMatch(/discovery: date 1610-01-08 not in quote/);
    expect(out).toHaveLength(1);
  });
});

describe('false-pass guards', () => {
  it('does not read a mission number as the day', () => {
    expect(quoteHasDate(['Voyager 2 August 1977 was launched'], '1977-08-02')).toBe(false);
    expect(quoteHasDate(['Apollo 11 July 1969'], '1969-07-11')).toBe(false);
    expect(quoteHasDate(['Pioneer 10 March 1972'], '1972-03-10')).toBe(false);
    expect(quoteHasDate(['launched on 20 August 1977'], '1977-08-20')).toBe(true);
    expect(quoteHasDate(['Voyager 2 launched (20 August 1977)'], '1977-08-20')).toBe(true);
    expect(quoteHasDate(['On 20 August 1977, Voyager 2 launched'], '1977-08-20')).toBe(true);
    expect(quoteHasDate(['Voyager 2 20 August 1977'], '1977-08-20')).toBe(true);
  });
  it('does not count km squared, cubed or to a power as kilometres', () => {
    expect(kmIn('area 3,400 km² and 12 km^3 and 5 km³ and 4 km⁴')).toEqual([]);
    expect(kmIn('area 3,400 km² over 12 km')).toEqual([12]);
  });
  it('does not let a range leak into an unrelated leading number', () => {
    expect(kmIn('Apollo 11 - 3,400 km')).toEqual([3400]);
    expect(kmIn('Mars 4 and 3,400 km')).toEqual([3400]);
    expect(kmIn('Mars 4 to 3,400 km')).toEqual([3400]);
    expect(kmIn('from 1,650 to 1,675 km')).toEqual([1650, 1675]);
    expect(kmIn('a radius of 1,650-1,675 km')).toEqual([1650, 1675]);
    expect(kmIn('1,650 and 1,675 km')).toEqual([1675]);
  });
  it('restricts the year-only rule to a bare year', () => {
    expect(quoteHasDate(['launched in July 1965'], '1965-01-01', Y)).toBe(false);
    expect(quoteHasDate(['launched in 1965 July'], '1965-01-01', Y)).toBe(false);
    expect(quoteHasDate(['launch is set for 2028'], '2028-01-01', Y)).toBe(true);
  });
  it('allows the year-only rule only for the launch date of a planned mission', () => {
    const base = { id: 'm', name: 'M', agency: 'NASA', type: 'probe' as const, arrivalDate: null, endDate: null, sourceId: 'p' };
    const q = 'The probe is planned for launch in 2028 and more';
    const pages = new Map([['p', q]]);
    const src = [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/x', license: 'l' }];
    const run = (m: object) => verifyMissions({ sources: src, bodies: { x: { discovery: null, missions: [{ ...base, launchDate: '2028-01-01', outcome: 'planned' as const, quotes: [q], ...m }] } } }, pages);
    expect(run({})).toEqual([]);
    expect(run({ outcome: 'success' }).join()).toMatch(/launch 2028-01-01 not in any quote/);
    expect(run({ arrivalDate: '2028-01-01' }).join()).toMatch(/arrival 2028-01-01 not in any quote/);
  });
});

describe('source and quote gates', () => {
  const quote = 'the inner layer radius is 10 km across';
  const layerFile = (url: string, extra: Partial<CuratedSource>[] = []) => ({
    sources: [{ id: 'p', title: 't', publisher: 'p', url, license: 'l' }, ...extra.map((e) => ({ id: 'q', title: 't', publisher: 'p', url, license: 'l', ...e }))],
    bodies: { x: { layers: [{ id: 'l', name: 'L', from: 'radius' as const, outer: { min: 10, max: 10, sourceId: 'p', quote }, inner: { min: 0, max: 0, sourceId: 'p', quote }, state: 'solid' as const, composition: null as { sourceId: string; quote: string; text: string } | null, uncertain: false }] } },
  });
  const pages = new Map([['p', quote]]);
  it.each(['https://science.nasa.gov/a', 'https://nssdc.gsfc.nasa.gov/b', 'https://planetarynames.wr.usgs.gov/c', 'https://nasa.gov/d'])('accepts %s', (url) => {
    expect(verifyInteriors(layerFile(url), pages)).toEqual([]);
  });
  it.each([
    ['https://en.wikipedia.org/wiki/Mars', 'en.wikipedia.org'],
    ['https://notnasa.gov.evil.com/x', 'notnasa.gov.evil.com'],
    ['https://evilnasa.gov/x', 'evilnasa.gov'],
  ])('rejects %s', (url, host) => {
    expect(verifyInteriors(layerFile(url), pages).join()).toContain('source p is not on an official host: ' + host);
  });
  it('lists the official hosts', () => {
    expect(OFFICIAL_HOSTS).toContain('esa.int');
  });
  it('reports duplicate source ids', () => {
    expect(verifyInteriors(layerFile('https://science.nasa.gov/a', [{ id: 'p' }]), pages).join()).toMatch(/duplicate source id p/);
  });
  it('reports quotes shorter than six words, including composition and discovery', () => {
    const f = layerFile('https://science.nasa.gov/a');
    f.bodies.x.layers[0]!.outer.quote = 'core 10 km';
    f.bodies.x.layers[0]!.composition = { sourceId: 'p', quote: 'the inner', text: 'x' };
    const out = verifyInteriors(f, new Map([['p', quote + ' core 10 km the inner']])).join('\n');
    expect(out).toMatch(/outer: quote too short \(3 words\)/);
    expect(out).toMatch(/composition: quote too short \(2 words\)/);
    const m = verifyMissions({ sources: f.sources, bodies: { x: { discovery: { kind: 'antiquity', sourceId: 'p', quote: 'the inner' }, missions: [] } } }, new Map([['p', 'the inner']]));
    expect(m.join()).toMatch(/discovery: quote too short \(2 words\)/);
  });
});

describe('peer-reviewed paper sources (ADR 0009)', () => {
  const Q = 'the dilute core extends to about 50% of the planet radius in this model';
  const paper = (over: Record<string, unknown> = {}): CuratedSource => ({
    id: 'juno', title: 'Jupiter dilute core', publisher: 'Nature', url: 'https://doi.org/10.1038/s41586-000-0000-0', license: 'Peer-reviewed article; quoted under fair use',
    kind: 'paper', doi: '10.1038/s41586-000-0000-0', journal: 'Nature', ...over,
  } as CuratedSource);
  const file = (s: CuratedSource, layers: unknown[] = []) => ({ sources: [s], bodies: { jupiter: { layers } } }) as unknown as Parameters<typeof verifyInteriors>[0];
  const estLayer = (over: Record<string, unknown> = {}) => ({
    id: 'dilute-core', name: 'Dilute core', from: 'percent', sizeKind: 'estimate', estimate: true,
    outer: { min: 50, max: 50, sourceId: 'juno', quote: Q }, inner: { min: 0, max: 0, sourceId: 'juno', quote: Q },
    state: 'unknown', composition: null, uncertain: true, ...over,
  });
  const pages = new Map([['juno', Q + ' and more words']]);

  it('accepts a paper on a listed journal with a DOI url', () => {
    expect(verifyInteriors(file(paper(), [estLayer()]), pages)).toEqual([]);
    expect(TRUSTED_JOURNALS).toContain('Nature Astronomy');
    expect(OPEN_COPY_HOSTS).toEqual(['arxiv.org', 'ncbi.nlm.nih.gov', 'ui.adsabs.harvard.edu']);
  });
  it('rejects a paper without a DOI, with a mismatched url, or on a journal not listed', () => {
    expect(verifyInteriors(file(paper({ doi: undefined })), pages).join()).toMatch(/needs a DOI/);
    expect(verifyInteriors(file(paper({ doi: 'not-a-doi' })), pages).join()).toMatch(/needs a DOI/);
    expect(verifyInteriors(file(paper({ url: 'https://doi.org/10.1038/other' })), pages).join()).toMatch(/url must be https:\/\/doi.org\/10.1038\/s41586-000-0000-0/);
    expect(verifyInteriors(file(paper({ journal: 'Journal of Made Up Results', publisher: 'Journal of Made Up Results' })), pages).join()).toMatch(/journal "Journal of Made Up Results" is not in the trusted list/);
    expect(verifyInteriors(file(paper({ publisher: 'Science' })), pages).join()).toMatch(/publisher must equal the canonical journal title "Nature"/);
  });
  it('accepts a journal by full title or alias, with publisher the canonical title', () => {
    expect(TRUSTED_JOURNALS).toContain('Journal of Geophysical Research: Planets');
    expect(canonicalJournal('JGR Planets')).toBe('Journal of Geophysical Research: Planets');
    expect(canonicalJournal('jgr: planets')).toBe('Journal of Geophysical Research: Planets');
    expect(canonicalJournal('A&A')).toBe('Astronomy & Astrophysics');
    expect(canonicalJournal('Astronomy and Astrophysics')).toBe('Astronomy & Astrophysics');
    expect(canonicalJournal('ApJ')).toBe('The Astrophysical Journal');
    expect(canonicalJournal('PSJ')).toBe('The Planetary Science Journal');
    expect(canonicalJournal('Made Up')).toBeNull();
    const full = { journal: 'Journal of Geophysical Research: Planets', publisher: 'Journal of Geophysical Research: Planets' };
    expect(verifyInteriors(file(paper(full)), pages)).toEqual([]);
    expect(verifyInteriors(file(paper({ journal: 'JGR Planets', publisher: 'Journal of Geophysical Research: Planets' })), pages)).toEqual([]);
    expect(verifyInteriors(file(paper({ journal: 'JGR Planets', publisher: 'JGR Planets' })), pages).join()).toMatch(/publisher must equal the canonical journal title "Journal of Geophysical Research: Planets"/);
  });
  it('requires https for url and quoteUrl', () => {
    expect(verifyInteriors(file(paper({ url: 'http://doi.org/10.1038/s41586-000-0000-0' })), pages).join()).toMatch(/url must be https:\/\/doi\.org/);
    expect(verifyInteriors(file(paper({ quoteUrl: 'http://arxiv.org/abs/1' })), pages).join()).toMatch(/quoteUrl must use https/);
    const off = { id: 'n', title: 't', publisher: 'NASA', url: 'http://science.nasa.gov/x', license: 'l' };
    expect(verifyInteriors(file(off), pages).join()).toMatch(/url must use https/);
  });
  it('requires estimate: true on any layer that cites a paper in a bound, stateSource or composition', () => {
    const off = { id: 'o', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/o', license: 'l' };
    const f = (layer: unknown) => ({ sources: [paper(), off], bodies: { jupiter: { layers: [layer] } } }) as unknown as Parameters<typeof verifyInteriors>[0];
    const pg = new Map([['juno', Q + ' and more words'], ['o', Q + ' and more words']]);
    const offLayer = (over: Record<string, unknown> = {}) => ({ ...estLayer({ sizeKind: undefined, estimate: undefined, outer: { min: 50, max: 50, sourceId: 'o', quote: Q }, inner: { min: 0, max: 0, sourceId: 'o', quote: Q } }), ...over });
    expect(verifyInteriors(f(offLayer()), pg)).toEqual([]);
    const note = 'cites a paper source: estimate must be true';
    expect(verifyInteriors(f(estLayer({ estimate: undefined })), pg).join()).toContain(note);
    expect(verifyInteriors(f(offLayer({ stateSource: { sourceId: 'juno', quote: Q } })), pg).join()).toContain(note);
    expect(verifyInteriors(f(offLayer({ composition: { sourceId: 'juno', quote: Q, text: 'x' } })), pg).join()).toContain(note);
    expect(verifyInteriors(f(offLayer({ estimate: true, composition: { sourceId: 'juno', quote: Q, text: 'x' } })), pg)).toEqual([]);
    expect(verifyInteriors(f(offLayer({ estimate: true, stateSource: { sourceId: 'juno', quote: Q } })), pg)).toEqual([]);
  });
  it('rejects a quoteUrl on a host that is not an open-copy host, and accepts listed ones', () => {
    expect(verifyInteriors(file(paper({ quoteUrl: 'https://example.com/paper.html' })), pages).join()).toMatch(/quoteUrl host example.com is not an open-copy host/);
    expect(verifyInteriors(file(paper({ quoteUrl: 'https://arxiv.org/abs/2000.00000' })), pages)).toEqual([]);
    expect(verifyInteriors(file(paper({ quoteUrl: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1/' })), pages)).toEqual([]);
    expect(verifyInteriors(file(paper({ quoteUrl: 'https://ui.adsabs.harvard.edu/abs/2020Natur/abstract' })), pages)).toEqual([]);
  });
  it('keeps the official-host rule for official sources, and bars doi/journal/quoteUrl on them', () => {
    const off = { id: 'n', title: 't', publisher: 'NASA', url: 'https://doi.org/10.1/x', license: 'l' };
    expect(verifyInteriors(file(off), pages).join()).toMatch(/not on an official host: doi.org/);
    const withDoi = { ...off, url: 'https://science.nasa.gov/x', doi: '10.1/x' } as CuratedSource;
    expect(verifyInteriors(file(withDoi), pages).join()).toMatch(/only a paper source may carry doi/);
  });
  it('requires sizeKind estimate for a layer sized by a paper, and a paper for an estimate', () => {
    expect(verifyInteriors(file(paper(), [estLayer({ sizeKind: undefined })]), pages).join()).toMatch(/sized by a paper source: sizeKind must be "estimate"/);
    const off = { id: 'o', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/o', license: 'l' };
    const f = { sources: [off], bodies: { jupiter: { layers: [estLayer({ outer: { min: 50, max: 50, sourceId: 'o', quote: Q }, inner: { min: 0, max: 0, sourceId: 'o', quote: Q } })] } } } as unknown as Parameters<typeof verifyInteriors>[0];
    expect(verifyInteriors(f, new Map([['o', Q]])).join()).toMatch(/sizeKind "estimate" needs a bound from a paper source/);
  });
  it('illustrative layers carry no bounds', () => {
    const ill = { id: 'mantle', name: 'Mantle', from: 'radius', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: true };
    expect(verifyInteriors(file(paper(), [ill]), pages)).toEqual([]);
    expect(verifyInteriors(file(paper(), [{ ...ill, outer: estLayer().outer }]), pages).join()).toMatch(/illustrative layer must not carry bounds/);
    expect(verifyInteriors(file(paper(), [{ ...estLayer(), outer: undefined }]), pages).join()).toMatch(/needs outer and inner bounds/);
  });
  it('checks the quote against the page fetched for the paper', () => {
    expect(verifyInteriors(file(paper(), [estLayer()]), new Map([['juno', 'something else entirely']])).join()).toMatch(/quote not on page of juno/);
  });
  it('checks a gradual boundary like any quote: on the page, six words, saying so, never the surface layer, estimate for a paper', () => {
    const off = { id: 'o', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/o', license: 'l' };
    const G = 'it is partially dissolved, with no clear separation from the metallic hydrogen around it';
    const pg = new Map([['juno', Q + ' and more words'], ['o', G + '. More text.']]);
    const top = { id: 'envelope', name: 'Envelope', from: 'percent', sizeKind: 'illustrative', state: 'unknown', composition: null, uncertain: false };
    const f = (layers: unknown[]) => ({ sources: [paper(), off], bodies: { jupiter: { layers } } }) as unknown as Parameters<typeof verifyInteriors>[0];
    expect(verifyInteriors(f([top, estLayer({ gradual: { sourceId: 'o', quote: G } })]), pg)).toEqual([]);
    expect(verifyInteriors(f([top, estLayer({ gradual: { sourceId: 'o', quote: 'a quote that is not on the page at all' } })]), pg).join()).toMatch(/dilute-core gradual: quote not on page of o/);
    expect(verifyInteriors(f([top, estLayer({ gradual: { sourceId: 'o', quote: 'no clear separation' } })]), pg).join()).toMatch(/gradual: quote too short/);
    const plain = 'The composition of the core region is similar to the Sun in many ways';
    const pg2 = new Map([...pg, ['o', plain]]);
    expect(verifyInteriors(f([top, estLayer({ gradual: { sourceId: 'o', quote: plain } })]), pg2).join()).toMatch(/gradual: the quote does not describe a gradual boundary/);
    expect(verifyInteriors(f([{ ...top, gradual: { sourceId: 'o', quote: G } }, estLayer()]), pg).join()).toMatch(/jupiter\/envelope gradual: the outermost layer's outer edge is the surface/);
    const offCore = estLayer({ sizeKind: undefined, estimate: undefined, outer: { min: 50, max: 50, sourceId: 'o', quote: G }, inner: { min: 0, max: 0, sourceId: 'o', quote: G } });
    const pg3 = new Map([...pg, ['o', G + ' to 50% of the radius.']]);
    const offCoreQ = { ...offCore, outer: { ...offCore.outer, quote: G + ' to 50% of the radius' }, inner: { ...offCore.inner, quote: G + ' to 50% of the radius' } };
    expect(verifyInteriors(f([top, { ...offCoreQ, gradual: { sourceId: 'juno', quote: Q } }]), pg3).join()).toMatch(/cites a paper source: estimate must be true/);
  });
  it('fetches quoteUrl when present, else the url', () => {
    expect(quotePageUrl(paper({ quoteUrl: 'https://arxiv.org/abs/1' }))).toBe('https://arxiv.org/abs/1');
    expect(quotePageUrl(paper())).toBe('https://doi.org/10.1038/s41586-000-0000-0');
  });
});

describe('stricter quote checks (M3.2 Task 5, rows 123 to 131)', () => {
  it('rejects a lower-case word before a day number, but accepts a launch phrase (rows 123 and 125)', () => {
    expect(quoteHasDate(['the probe 2 August 1977'], '1977-08-02')).toBe(false);
    expect(quoteHasDate(['voyager 2 August 1977 was the launch'], '1977-08-02')).toBe(false);
    expect(quoteHasDate(['Launched 20 August 1977 from Florida'], '1977-08-20')).toBe(true);
    expect(quoteHasDate(['launched 20 August 1977 from Florida'], '1977-08-20')).toBe(true);
    expect(quoteHasDate(['It landed on 20 July 1976 at Chryse'], '1976-07-20')).toBe(true);
  });
  it('fails the year-only rule for "July of 1965", "July, 1965" and "summer 1965" (row 124)', () => {
    const opts = { yearOnly: true };
    expect(quoteHasDate(['It will launch in 1965 from Florida'], '1965-01-01', opts)).toBe(true);
    for (const q of ['It will launch in July of 1965', 'It will launch in July, 1965', 'It will launch in summer 1965', 'It will launch in the summer of 1965', 'It will launch in fall, 1965']) {
      expect(quoteHasDate([q], '1965-01-01', opts), q).toBe(false);
    }
  });
  it('reads an unspaced range after a capital word (row 125)', () => {
    expect(kmIn('Radius 100-200 km at the equator')).toEqual([100, 200]);
    expect(kmIn('Apollo 11 - 3,400 km')).toEqual([3400]);
  });
  it('accepts an official host with a trailing dot (row 125)', () => {
    const errors: string[] = [];
    checkSources([{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov./mars', license: 'l' }], errors);
    expect(errors).toEqual([]);
    checkSources([{ id: 'q', title: 't', publisher: 'x', url: 'https://notnasa.gov./mars', license: 'l' }], errors);
    expect(errors.join()).toMatch(/not on an official host/);
  });
  it('counts only words of the quote toward the six-word minimum (row 126)', () => {
    const count = (q: string) => { const e: string[] = []; checkQuote(q, q, 'p', 'x', e); return e; };
    expect(count('core * * * * * 10 km').join()).toMatch(/too short \(3 words\)/);
    expect(count('- - - - - - - -').join()).toMatch(/too short \(0 words\)/);
    expect(count('the core is 10 km wide').filter((e) => /too short/.test(e))).toEqual([]);
  });
  describe('the zero exemption (row 128)', () => {
    const src = [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/mars', license: 'l' }];
    const q = 'the inner layer radius is 10 km';
    const pages = new Map([['p', q]]);
    const run = (from: 'radius' | 'depth' | 'percent', outer: { min: number; max: number }, inner: { min: number; max: number }) =>
      verifyInteriors({ sources: src, bodies: { x: { layers: [{ id: 'l', name: 'L', from, outer: { ...outer, sourceId: 'p', quote: q }, inner: { ...inner, sourceId: 'p', quote: q }, state: 'solid', composition: null, uncertain: false }] } } }, pages);
    it('allows zero for the centre (an inner radius or percent) and the surface (an outer depth)', () => {
      expect(run('radius', { min: 10, max: 10 }, { min: 0, max: 0 })).toEqual([]);
      expect(run('depth', { min: 0, max: 0 }, { min: 10, max: 10 })).toEqual([]);
    });
    it('rejects zero for a bound that is not at the centre or the surface', () => {
      expect(run('radius', { min: 0, max: 10 }, { min: 0, max: 0 }).join()).toMatch(/outer\.min: 0 km not in quote/);
      expect(run('depth', { min: 10, max: 10 }, { min: 0, max: 0 }).join()).toMatch(/inner\.min: 0 km not in quote/);
      expect(run('percent', { min: 0, max: 0 }, { min: 0, max: 0 }).join()).toMatch(/outer\.min: 0 percent not in quote/);
    });
  });
  it('counts a number after a "(km)" label only when it stands as a table value (row 131)', () => {
    expect(kmIn('Core radius (km) 3485')).toEqual([3485]);
    expect(kmIn('Volumetric mean radius (km) 6371.000 Core radius (km) 3485')).toEqual([6371, 3485]);
    expect(kmIn('Core radius (km) 12 % of the total')).toEqual([]);
    expect(kmIn('Core radius (km) 40 degrees north')).toEqual([]);
  });
});

describe('curated atmospheres, bound wording and date-only quotes (M3.2 Task 6)', () => {
  const src = [{ id: 'p', title: 't', publisher: 'NASA', url: 'https://science.nasa.gov/titan', license: 'l' }];
  const PAGE = 'Titan has a thick atmosphere of nitrogen and some methane. The ice shell is about 20 km thick on global average.';
  const pages = new Map([['p', PAGE]]);
  const shell = (outer: Record<string, unknown>) => ({
    id: 'shell', name: 'Ice shell', from: 'depth' as const,
    outer: { min: 0, max: 0, sourceId: 'p', quote: 'The ice shell is about 20 km thick on global average.' },
    inner: { min: 20, max: 20, sourceId: 'p', quote: 'The ice shell is about 20 km thick on global average.', ...outer },
    state: 'solid' as const, composition: null, uncertain: false,
  });

  it('checks a curated atmosphere quote against its page', () => {
    const ok = { kind: 'atmosphere' as const, sourceId: 'p', quote: 'Titan has a thick atmosphere of nitrogen and some methane.' };
    expect(verifyInteriors({ sources: src, bodies: { titan: { layers: [], atmosphere: ok } } }, pages)).toEqual([]);
    const off = { ...ok, quote: 'Titan has a thin atmosphere of pure argon gas.' };
    expect(verifyInteriors({ sources: src, bodies: { titan: { layers: [], atmosphere: off } } }, pages).join()).toMatch(/titan atmosphere: quote not on page/);
    const short = { ...ok, quote: 'a thick atmosphere' };
    expect(verifyInteriors({ sources: src, bodies: { titan: { layers: [], atmosphere: short } } }, new Map([['p', 'a thick atmosphere']])).join()).toMatch(/titan atmosphere: quote too short/);
    const unregistered = { ...ok, sourceId: 'zzz' };
    expect(verifyInteriors({ sources: src, bodies: { titan: { layers: [], atmosphere: unregistered } } }, pages).join()).toMatch(/titan atmosphere: source zzz is not registered/);
  });

  it('accepts "about" and a note only when the quote says them', () => {
    expect(verifyInteriors({ sources: src, bodies: { titan: { layers: [shell({ about: true, note: 'global average' })] } } }, pages)).toEqual([]);
    const noAbout = 'The ice shell is 20 km thick in this page text.';
    const p2 = new Map([['p', noAbout]]);
    const bad = shell({ quote: noAbout, about: true });
    const out = verifyInteriors({ sources: src, bodies: { titan: { layers: [{ ...bad, outer: { ...bad.outer, quote: noAbout } }] } } }, p2).join('\n');
    expect(out).toMatch(/titan\/shell inner: "about" is set but the quote has no word like about or approximately/);
    const badNote = verifyInteriors({ sources: src, bodies: { titan: { layers: [shell({ note: 'at the south pole' })] } } }, pages).join('\n');
    expect(badNote).toMatch(/titan\/shell inner: note "at the south pole" is not in the quote/);
  });

  it('accepts a quote that starts with a day-first date only as the end of a fuller quote of the same mission', () => {
    const line = 'Artemis 1 - 16 November 2022 - Lunar test Flight';
    const tail = '16 November 2022 - Lunar test Flight';
    const p = new Map([['p', `${line} and more. 16 November 2022 - Lunar test Flight of another kind`]]);
    const mission = (quotes: string[]) => ({ sources: src, bodies: { moon: { discovery: null, missions: [{ id: 'a', name: 'A', agency: 'NASA', type: 'orbiter' as const, launchDate: '2022-11-16', arrivalDate: null, endDate: null, outcome: 'success' as const, sourceId: 'p', quotes }] } } });
    expect(verifyMissions(mission([line, tail]), p)).toEqual([]);
    expect(verifyMissions(mission([tail]), p).join()).toMatch(/moon\/a: quote ".*" starts with a date: it must be the end of another quote of the mission/);
  });
});
