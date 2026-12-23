import { describe, expect, it } from 'vitest';
import type { Body } from '../core/catalog/schema';
import { makeEarth, makeJupiter, makeSun } from '../test/fixtures';
import { realCatalog } from '../test/realData';
import { exhibitLines, exhibitListState, illustrativeNotes, imageryLines, radarShown } from './imagery';

describe('Exhibit imagery', () => {
  const bodies = realCatalog().bodyById;
  const mars = bodies.get('mars')!;
  it('uses the committed derivations and keeps an uncited solar colour', () => {
    expect(exhibitLines(mars)).toMatchObject([
      { label: 'Stylized relief', sourceId: 'usgs-mars-mola-dem', derivation: expect.stringContaining('relief ×' + mars.exhibit!.reliefExaggeration) },
      { label: 'Stylized colours', sourceId: 'usgs-mars-viking-color' },
    ]);
    expect(exhibitLines(bodies.get('sun')!)).toMatchObject([{ sourceId: null, illustrative: true }]);
  });
  it('distinguishes failed model loads from the unloaded Realistic state', () => {
    expect(exhibitListState({ ...mars, exhibit: undefined }, 'realistic')).toBe('none');
    expect(exhibitListState(mars, 'exhibit', { status: 'missing' })).toBe('none');
    expect(exhibitListState(mars, 'exhibit', { status: 'error', message: 'failed' })).toBe('none');
    expect(exhibitListState(mars, 'realistic')).toBe('lines');
  });
  it('introduces the Venus tint and gap notes with radar enabled', () => {
    const venus = bodies.get('venus')!;
    expect(radarShown(venus, true, 'exhibit')).toBe(false);
    const notes = illustrativeNotes(venus, { style: 'exhibit', venusRadar: true });
    expect(notes.slice(0, 2)).toEqual(['Exhibit style: a stylized model built from official data. No value is read from it.', venus.exhibit!.noData]);
    expect(notes.join(' ')).not.toMatch(/cloud deck|Radar view:/);
  });
  it('describes the effects that are drawn on each Exhibit body', () => {
    const notes = (id: string, parent?: Body) => illustrativeNotes(bodies.get(id)!, { style: 'exhibit', parent }).join(' ');
    expect(notes('earth')).not.toMatch(/Cloud drift|Night-light tint/);
    expect(notes('jupiter')).not.toMatch(/Cloud-band motion/);
    expect(notes('venus')).not.toMatch(/Atmosphere tint/);
    expect(notes('mars')).toContain('Atmosphere tint');
    const lunar = notes('moon', bodies.get('earth'));
    expect(lunar).not.toMatch(/Earthshine/);
    expect(lunar).toContain('Eclipse colour');
    expect(notes('sun')).toMatch(/corona/i);
    expect(notes('sun')).not.toMatch(/limb darkening/);
  });
});

const earth: Body = {
  ...makeEarth(),
  imagery: {
    color: { tiers: { '2k': 'textures/earth/color_2k.webp' }, sourceId: 'nasa-blue-marble' },
    normal: { tiers: { '2k': 'textures/earth/normal_2k.webp' }, sourceId: 'gebco-topography', derivation: 'Normal map from GEBCO elevation; relief exaggerated.', illustrative: true },
    night: { tiers: { '2k': 'textures/earth/night_2k.webp' }, sourceId: 'nasa-black-marble' },
  },
};

const venus: Body = {
  ...makeEarth(),
  id: 'venus',
  render: { ...makeEarth().render, shader: 'venus' },
  imagery: { radar: { tiers: { '2k': 'textures/venus/radar_2k.webp' }, sourceId: 'usgs-venus-magellan-c3', derivation: 'Magellan C3-MDIR radar backscatter mosaic; radar brightness, not visible light.' } },
};

const RADAR_NOTE = 'Radar view: Magellan radar backscatter of the surface under the clouds — brightness is radar roughness, not visible light.';
const venusFull: Body = { ...venus, render: { ...venus.render, atmosphere: 'venus' } };

describe('Venus radar', () => {
  it('shows the radar mosaic only for Venus with the switch on and a map', () => {
    expect(radarShown(venus, true)).toBe(true);
    expect(radarShown(venus, false)).toBe(false);
    expect(radarShown({ ...venus, imagery: null }, true)).toBe(false);
    expect(radarShown(realCatalog().bodyById.get('mars')!, true)).toBe(false);
  });
  it('lists the radar layer', () => {
    expect(imageryLines(venus)).toEqual([{ label: 'Radar (Magellan)', sourceId: 'usgs-venus-magellan-c3', derivation: 'Magellan C3-MDIR radar backscatter mosaic; radar brightness, not visible light.', illustrative: false }]);
  });
  it('with radar on, explains only the radar view (no cloud-deck or atmosphere notes)', () => {
    const notes = illustrativeNotes(venusFull, { venusRadar: true });
    expect(notes).toEqual([RADAR_NOTE]);
  });
  it('with radar off, explains the cloud deck and atmosphere, not the radar view', () => {
    for (const notes of [illustrativeNotes(venusFull), illustrativeNotes(venusFull, { venusRadar: false })]) {
      expect(notes.join(' ')).toMatch(/Illustrative cloud deck/);
      expect(notes.join(' ')).toMatch(/Atmosphere tint is illustrative/);
      expect(notes.join(' ')).not.toMatch(/Radar view/);
    }
  });
  it('adds no radar note without a radar layer, even when radar is requested', () => {
    expect(illustrativeNotes({ ...venus, imagery: null }, { venusRadar: true }).join(' ')).not.toMatch(/Radar view/);
  });
});

describe('imagery lines', () => {
  it('identifies the illustrative tint only on Earth with night imagery', () => {
    const note = 'Night-light tint is illustrative.';
    expect(illustrativeNotes(earth)).toContain(note);
    expect(illustrativeNotes({ ...earth, imagery: null })).not.toContain(note);
    expect(illustrativeNotes(realCatalog().bodyById.get('mars')!)).not.toContain(note);
  });
  it("says Neptune's far north is filled, in the Realistic style only", () => {
    const neptune: Body = { ...realCatalog().bodyById.get('neptune')!, imagery: { color: { tiers: { '1k': 'c' }, sourceId: 'neptune-opal' } } };
    const note = "Neptune's far north is illustrative. Hubble's map stops near 32° north, so the colour there comes from the nearest mapped latitude.";
    expect(illustrativeNotes(neptune)).toContain(note);
    expect(illustrativeNotes(neptune, { style: 'exhibit' })).not.toContain(note);
    expect(illustrativeNotes({ ...neptune, imagery: null })).not.toContain(note);
    expect(illustrativeNotes(realCatalog().bodyById.get('uranus')!).join(' ')).not.toMatch(/far north/);
  });
  it('lists each layer with its source, in display order', () => {
    expect(imageryLines(earth)).toEqual([
      { label: 'Surface', sourceId: 'nasa-blue-marble', illustrative: false },
      { label: 'Relief', sourceId: 'gebco-topography', derivation: 'Normal map from GEBCO elevation; relief exaggerated.', illustrative: true },
      { label: 'Night lights', sourceId: 'nasa-black-marble', illustrative: false },
    ]);
  });
  it('includes rings and flags illustrative layers', () => {
    const saturn: Body = {
      ...makeJupiter(),
      imagery: {
        rings: {
          texture: { tiers: { '2k': 'r' }, sourceId: 'nssdca-saturn-rings', derivation: 'Radial profile', illustrative: true },
          innerKm: { value: 74658, sourceId: 'nssdca-saturn-rings' },
          outerKm: { value: 139826, sourceId: 'nssdca-saturn-rings' },
        },
      },
    };
    expect(imageryLines(saturn)).toEqual([{ label: 'Rings', sourceId: 'nssdca-saturn-rings', derivation: 'Radial profile', illustrative: true }]);
  });
  it('explains procedural visuals', () => {
    expect(illustrativeNotes(makeSun()).join(' ')).toMatch(/illustrative/i);
    expect(illustrativeNotes(makeJupiter())).toContain('Cloud-band motion is illustrative.');
    expect(illustrativeNotes({ ...makeEarth(), imagery: null }).join(' ')).toMatch(/no official surface map/i);
    const withClouds: Body = { ...earth, imagery: { ...earth.imagery, clouds: { tiers: { '2k': 'c' }, sourceId: 'nasa-blue-marble-clouds' } } };
    expect(illustrativeNotes(withClouds)).toContain('Cloud drift is illustrative.');
    expect(illustrativeNotes(realCatalog().bodyById.get('mars')!)).not.toContain('Cloud drift is illustrative.');
  });
});
