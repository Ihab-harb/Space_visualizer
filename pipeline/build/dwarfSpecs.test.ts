import { expect, it } from 'vitest';
import { hasGround } from '../../src/camera/navigation';
import { findUnresolvedSources } from '../../src/core/catalog/references';
import { BodySchema } from '../../src/core/catalog/schema';
import { makeDwarfCatalog } from '../../src/test/dwarfCatalog';
import { citationModel } from '../../src/ui/citations';
import { illustrativeNotes } from '../../src/ui/imagery';
import { DWARF_SYSTEM_IDS } from './dwarfOrbits';

const catalog = makeDwarfCatalog();
const get = (id: string) => catalog.bodyById.get(id)!;

it.each(DWARF_SYSTEM_IDS)('builds a cited description, physical facts and render model for %s', id => {
  const body = BodySchema.parse(get(id));
  expect(body.description?.sourceId).toBe('nasa-science-' + id);
  expect(Object.keys(body.facts).length).toBeGreaterThanOrEqual(6);
  expect(findUnresolvedSources(body, new Set(catalog.sources.keys()))).toEqual([]);
  for (const fact of Object.values(body.facts)) {
    const model = citationModel(catalog, body);
    expect(model.numbers.has(fact.sourceId)).toBe(true);
    if (fact.conversionSourceId) expect(model.numbers.has(fact.conversionSourceId)).toBe(true);
  }
});

it('uses the active PCK radii and rotation for Pluto, Charon, Ceres and Vesta', () => {
  for (const [id, naifId, eq, polar, pm] of [
    ['pluto', 999, 1188.3, 1188.3, 56.3625225], ['charon', 901, 606, 606, 56.3625225],
    ['ceres', 2000001, 487.3, 446, 952.1532], ['vesta', 2000004, 289, 229, 1617.3329428],
  ] as const) {
    const body = get(id);
    expect(body.naifId).toBe(naifId);
    expect(body.shape).toMatchObject({ equatorialRadiusKm: eq, polarRadiusKm: polar, sourceId: 'naif-pck00011' });
    expect(body.rotation?.pm[1]).toBe(pm);
    expect(hasGround(body)).toBe(true);
  }
  expect(get('vesta').shape.triaxialRadiiKm).toEqual([289, 280, 229]);
  expect(get('vesta').category).toBe('asteroid');
  expect(get('charon').parentId).toBe('pluto');
});

it('draws the three outer bodies as unoriented spheres with cited diameters', () => {
  for (const [id, radius, hours, years] of [
    ['eris', 1200, 25.9, 557], ['makemake', 715, 22.5, 305], ['haumea', 870, 4, 285],
  ] as const) {
    const body = get(id);
    expect(body.shape).toEqual({ equatorialRadiusKm: radius, polarRadiusKm: radius, sourceId: 'nasa-science-' + id });
    expect(body.facts.siderealRotationHours?.value).toBe(hours);
    expect(body.facts.orbitalPeriodYears?.value).toBe(years);
    expect(body.rotation).toBeNull();
    expect(hasGround(body)).toBe(false);
    expect(illustrativeNotes(body).join(' ')).toContain('plain colour');
  }
  expect(get('makemake').facts.equatorialDiameterKm).toBeUndefined();
  expect(get('makemake').facts.diameterKm?.value).toBe(1430);
  expect(illustrativeNotes(get('haumea')).join(' ')).toContain('sphere');
});

it('converts only known GM values, with both the kernel and G cited', () => {
  for (const [id, gm] of [['eris', 1098.9], ['haumea', 265.6]] as const) {
    const mass = get(id).facts.massKg!;
    expect(mass).toMatchObject({ sourceId: 'naif-gm-de440', conversionSourceId: 'jpl-astro-parameters' });
    expect(Number(mass.value) / (gm * 1e9 / 6.6743e-11)).toBeCloseTo(1, 3);
  }
  expect(get('makemake').facts.massKg).toBeUndefined();
});
