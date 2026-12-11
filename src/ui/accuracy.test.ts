import { describe, expect, it } from 'vitest';
import { createCatalog } from '../core/catalog/catalog';
import { makeCatalogFiles, makeEllipseMoon, makeMoon } from '../test/fixtures';
import { accuracyLines } from './accuracy';

const f = makeCatalogFiles();
f.bodies.bodies.push(makeMoon());
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);
const moon = catalog.bodyById.get('moon')!;
const earth = catalog.bodyById.get('earth')!;

describe('accuracyLines for the Moon', () => {
  const lines = accuracyLines(moon, catalog);
  it('cites Horizons for the table and jpl-sats-elem for the mean elements', () => {
    expect(lines[0]!.text).toContain('JPL Horizons, compressed to Chebyshev polynomials');
    expect(lines[0]!.text).toContain("as seen from Earth's centre");
    expect(lines[0]!.sourceIds).toEqual(['jpl-horizons']);
    expect(lines[1]!.text).toMatch(/^Other dates: JPL mean elements\./);
    expect(lines[1]!.sourceIds).toEqual(['jpl-sats-elem']);
  });
  it('ends with the mean-elements note', () => {
    expect(lines[2]!.text).toBe(moon.orbit.type === 'satellite' ? moon.orbit.meanElements?.note : '');
  });
  it('states a large mean-elements error in degrees', () => {
    const m = structuredClone(moon);
    if (m.orbit.type !== 'satellite' || !m.orbit.meanElements) throw new Error('fixture');
    m.orbit.meanElements.horizonsCheck = { sampleCount: 3, maxAngularErrorArcsec: 631297, maxDistanceErrorKm: 784535, sourceId: 'jpl-horizons' };
    const l = accuracyLines(m, catalog)[1]!;
    expect(l.text).toContain('up to 175°');
    expect(l.text).toContain('784,535 km');
    expect(l.sourceIds).toEqual(['jpl-sats-elem', 'jpl-horizons']);
  });
});

describe('accuracyLines for Earth', () => {
  it('no longer says the Moon arrives later, and explains the barycentre offset with mu', () => {
    const text = accuracyLines(earth, catalog).map((l) => l.text).join(' ');
    expect(text).not.toContain('arrives in a later release');
    expect(text).toContain("Earth is drawn at its own centre: the barycentre position minus the Moon's share (μ = 0.01215)");
    expect(text).toContain("The orbit line shows the Earth–Moon barycentre's path.");
  });
});

describe('accuracyLines for a system barycentre', () => {
  const g = makeCatalogFiles();
  const jupiter = g.bodies.bodies.find((b) => b.id === 'jupiter')!;
  if (jupiter.orbit.type !== 'planet-approx') throw new Error('fixture');
  jupiter.orbit = { ...jupiter.orbit, represents: 'system-barycentre', centreCheck: { sampleCount: 6, maxAngularErrorArcsec: 0.4, maxDistanceErrorKm: 1234, sourceId: 'jpl-horizons' } };
  const mus = { io: 4.7e-5, europa: 2.5e-5, ganymede: 7.8e-5, callisto: 5.7e-5 };
  for (const [id, mu] of Object.entries(mus)) g.bodies.bodies.push({ ...makeEllipseMoon(id, 'jupiter', mu), name: id[0]!.toUpperCase() + id.slice(1) });
  const jc = createCatalog(g.regions, g.sources, [g.bodies]);
  const lines = accuracyLines(jc.bodyById.get('jupiter')!, jc);
  const text = lines.map((l) => l.text).join(' ');

  it('names the moons in catalogue order with their mu, then the measured clause', () => {
    expect(text).toContain('Jupiter is drawn at its own centre: the barycentre position minus the shares of Io, Europa, Ganymede and Callisto (μ = 0.000047, 0.000025, 0.000078, 0.000057).');
    expect(text).toContain('Measured against JPL Horizons at 6 dates: up to 1,234 km in distance');
    expect(text).toContain("The orbit line shows the Jupiter system barycentre's path.");
    expect(lines.find((l) => l.text.startsWith('Jupiter is drawn'))!.sourceIds).toEqual(['naif-gm-de440', 'jpl-horizons']);
  });
  it('keeps the Earth wording for one moon (the Moon)', () => {
    const earthText = accuracyLines(earth, catalog).map((l) => l.text).join(' ');
    expect(earthText).toContain("Earth is drawn at its own centre: the barycentre position minus the Moon's share (μ = 0.01215).");
    expect(earthText).toContain("the Earth–Moon barycentre's path");
  });
  it('gives a planet with no modelled moons no barycentre line', () => {
    const uranus = { ...structuredClone(jupiter), id: 'uranus', name: 'Uranus' };
    if (uranus.orbit.type !== 'planet-approx') throw new Error('fixture');
    uranus.orbit = { ...uranus.orbit, represents: 'planet', centreCheck: undefined };
    const u = accuracyLines(uranus, jc).map((l) => l.text).join(' ');
    expect(u).not.toContain('drawn at its own centre');
    expect(u).not.toContain('barycentre');
  });
});
