import { describe, expect, it } from 'vitest';
import type { Body } from '../core/catalog/schema';
import { createCatalog } from '../core/catalog/catalog';
import { makeCatalogFiles, makeEarth, makeMoon } from '../test/fixtures';
import { makeJupiterDetails, makeMarsDetails } from '../test/detailsFixtures';
import { realCatalog, realDetails } from '../test/realData';
import { useViewStore } from '../state/viewStore';
import { accuracyLines } from './accuracy';
import { citationModel, citationOrder, detailsSourceOrder } from './citations';

describe('citationOrder', () => {
  it('appends the Venus topography once in both styles and preserves Mars chapter numbers', () => {
    const catalog = realCatalog();
    const venus = catalog.bodyById.get('venus')!;
    const mars = catalog.bodyById.get('mars')!;
    const originalStyle = useViewStore.getState().style;
    try {
      useViewStore.getState().setStyle('realistic');
      const before = citationModel(catalog, venus, realDetails('venus'));
      const previousOrder = citationOrder({ ...venus, exhibit: undefined });
      expect(citationOrder(venus)).toEqual([...previousOrder, 'usgs-venus-magellan-topography']);
      useViewStore.getState().setStyle('exhibit');
      expect(citationModel(catalog, venus, realDetails('venus')).numbers).toEqual(before.numbers);
      const details = realDetails('mars');
      expect(citationModel(catalog, mars, details).numbers).toEqual(citationModel(catalog, { ...mars, exhibit: undefined }, details).numbers);
    } finally {
      useViewStore.getState().setStyle(originalStyle);
    }
  });
  it('puts imagery sources after the data sources, without duplicates', () => {
    const base = citationOrder(makeEarth());
    const earth: Body = {
      ...makeEarth(),
      imagery: {
        color: { tiers: { '2k': 'a' }, sourceId: 'nasa-blue-marble' },
        clouds: { tiers: { '2k': 'b' }, sourceId: 'nasa-blue-marble' },
        night: { tiers: { '2k': 'c' }, sourceId: 'nasa-black-marble' },
      },
    };
    expect(citationOrder(earth)).toEqual([...base, 'nasa-blue-marble', 'nasa-black-marble']);
  });
});

describe('citationModel', () => {
  it('numbers the live source after the body’s own sources, once', () => {
    const f = makeCatalogFiles();
    const catalog = createCatalog(f.regions, f.sources, [f.bodies]);
    const jupiter = catalog.bodyById.get('jupiter')!;
    const m = citationModel(catalog, jupiter);
    expect(m.order.slice(0, citationOrder(jupiter).length)).toEqual(citationOrder(jupiter));
    expect(new Set(m.order).size).toBe(m.order.length);
    expect(m.liveSource).toBe('jpl-approx-pos');
    expect(m.numbers.get(m.order[0]!)).toBe(1);
  });
});

describe('citationModel with details', () => {
  const f = makeCatalogFiles();
  const catalog = createCatalog(f.regions, f.sources, [f.bodies]);
  it('only appends: numbers shown before the details load never change', () => {
    const jupiter = catalog.bodyById.get('jupiter')!;
    const before = citationModel(catalog, jupiter);
    const after = citationModel(catalog, jupiter, makeJupiterDetails());
    for (const [id, n] of before.numbers) expect(after.numbers.get(id)).toBe(n);
    const added = after.order.filter((id) => !before.order.includes(id));
    for (const id of added) expect(after.numbers.get(id)!).toBeGreaterThan(before.order.length);
    expect(new Set(after.order).size).toBe(after.order.length);
  });
  it('appends Mars details sources even when the body has none of them, without duplicates', () => {
    const mars = { ...catalog.bodyById.get('jupiter')!, id: 'mars', name: 'Mars' };
    const before = citationModel(catalog, mars);
    const after = citationModel(catalog, mars, makeMarsDetails());
    for (const [id, n] of before.numbers) expect(after.numbers.get(id)).toBe(n);
    expect(new Set(after.order).size).toBe(after.order.length);
  });
  it('lists details sources in display order', () => {
    expect(detailsSourceOrder(makeJupiterDetails())).toEqual(['nssdca-planetary-fact-sheet', 'nasa-science-jupiter']);
    expect(detailsSourceOrder(null)).toEqual([]);
  });
  it('appends landmark sources after every existing details source', () => {
    const base = makeMarsDetails();
    const before = detailsSourceOrder(base);
    const withLandmarks = {
      ...base,
      landmarks: [{
        id: 'a', name: 'A', type: 'Mons', latDeg: 1, lonDegE: 2, diameterKm: 3, origin: null, approvedYear: null,
        position: { kind: 'quoted' as const, sourceId: 'pos-page', text: '1 N, 2 E' }, sizeSourceId: 'size-page', quote: { text: 'A sentence of at least six words here', sourceId: 'quote-page' },
      }],
      featureTypes: { Mons: { meaning: 'Mountain', sourceId: 'type-page' } },
    };
    const after = detailsSourceOrder(withLandmarks);
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.slice(before.length)).toEqual(['quote-page', 'pos-page', 'size-page', 'type-page']);
    // A landmark that cites an existing source adds nothing new, and moves nothing.
    const reuse = { ...withLandmarks.landmarks[0]!, quote: { text: 'x', sourceId: before[0]! } };
    expect(detailsSourceOrder({ ...base, landmarks: [reuse] }).slice(0, before.length)).toEqual(before);
  });
  it('lists a layer state source right after the layer bounds', () => {
    const d = makeMarsDetails();
    d.interior!.layers[2]!.stateSourceId = 'insight-page';
    const order = detailsSourceOrder(d);
    expect(order).toContain('insight-page');
    expect(order.indexOf('insight-page')).toBe(order.indexOf('nssdca-planetary-fact-sheet') + 1);
  });
});

describe('citationModel for a satellite', () => {
  it('lists the table, mean-elements, check and mass-ratio sources, and uses the table as the live source', () => {
    const f = makeCatalogFiles();
    f.bodies.bodies.push(makeMoon());
    const catalog = createCatalog(f.regions, f.sources, [f.bodies]);
    const m = citationModel(catalog, catalog.bodyById.get('moon')!);
    expect(m.liveSource).toBe('jpl-horizons');
    expect(m.order).toEqual(expect.arrayContaining(['jpl-horizons', 'jpl-sats-elem', 'naif-gm-de440']));
    expect(new Set(m.order).size).toBe(m.order.length);
  });
});

describe('citationModel covers every accuracy source', () => {
  it('lists every source id used by the accuracy lines of Earth and the Moon', () => {
    const f = makeCatalogFiles();
    f.bodies.bodies.push(makeMoon());
    const earth = f.bodies.bodies.find((b) => b.id === 'earth')!;
    if (earth.orbit.type !== 'planet-approx') throw new Error('fixture');
    earth.orbit.centreCheck = { sampleCount: 6, maxAngularErrorArcsec: 11.8, maxDistanceErrorKm: 2190, sourceId: 'nasa-science-earth' };
    const catalog = createCatalog(f.regions, f.sources, [f.bodies]);
    for (const id of ['earth', 'moon']) {
      const body = catalog.bodyById.get(id)!;
      const order = citationModel(catalog, body).order;
      const used = accuracyLines(body, catalog).flatMap((l) => l.sourceIds);
      expect(used.length).toBeGreaterThan(0);
      for (const s of used) expect(order, `${id} cites ${s}`).toContain(s);
    }
    expect(citationModel(catalog, catalog.bodyById.get('earth')!).order).toContain('naif-gm-de440');
  });
});

describe('detailsSourceOrder with fields', () => {
  const ids = ['mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'sun'];
  it('appends the fields sources last, so no earlier number moves, for every body', () => {
    for (const id of ids) {
      const details = realDetails(id);
      const without = detailsSourceOrder({ ...details, fields: { magnetopause: null, aurora: null, auroraLatitude: null, note: null } });
      const order = detailsSourceOrder(details);
      expect(order.slice(0, without.length), id).toEqual(without);
      const f = details.fields;
      for (const s of [f.magnetopause?.sourceId, f.aurora?.sourceId, f.auroraLatitude?.sourceId, f.note?.sourceId]) if (s) expect(order, id).toContain(s);
    }
  });
  it('puts the last Earth fields source at the end', () => {
    expect(detailsSourceOrder(realDetails('earth')).at(-1)).toBe('esa-cluster-high-latitude-auroras');
  });
});
