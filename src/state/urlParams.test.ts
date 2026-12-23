import { beforeEach, describe, expect, it } from 'vitest';
import { createCatalog } from '../core/catalog/catalog';
import { makeCatalogFiles } from '../test/fixtures';
import { useLayers } from './layers';
import { useChapterStore } from './chapterStore';
import { useExploreStore } from './exploreStore';
import { useRenderStore } from './renderStore';
import { useSelectionStore } from './selectionStore';
import { useTimeStore } from './timeStore';
import { applyUrlOverrides, parseUrlOverrides } from './urlParams';
import { useViewStore } from './viewStore';

const f = makeCatalogFiles();
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);

describe('parseUrlOverrides', () => {
  it('accepts the curated groups and falls back to all for a malformed filter', () => {
    for (const id of ['near-earth', 'main-belt', 'comet', 'none']) {
      expect(parseUrlOverrides('?small=' + id).smallFilter).toBe(id);
    }
    expect(parseUrlOverrides('?small=unknown').smallFilter).toBe('all');
  });
  it('reads the camera, the From-body site and hidden layers, and ignores bad values', () => {
    for (const cam of ['orbit', 'follow', 'top', 'ground', 'fly'] as const) expect(parseUrlOverrides('?cam=' + cam).camera).toBe(cam);
    for (const cam of ['Top', 'ground2', '']) expect(parseUrlOverrides('?cam=' + cam)).not.toHaveProperty('camera');
    expect(parseUrlOverrides('?lat=-89&lon=10.5')).toMatchObject({ latitude: -89, longitude: 10.5 });
    expect(parseUrlOverrides('?lat=-90&lon=-180')).toMatchObject({ latitude: -90, longitude: -180 });
    const bad = parseUrlOverrides('?lat=91&lon=abc');
    expect(bad).not.toHaveProperty('latitude');
    expect(bad).not.toHaveProperty('longitude');
    expect(parseUrlOverrides('?hide=orbits,labels,nothing,stars').hiddenLayers).toEqual(['orbits', 'labels', 'stars']);
    expect(parseUrlOverrides('?hide=').hiddenLayers).toEqual([]);
    expect(parseUrlOverrides('?target=earth')).not.toHaveProperty('hiddenLayers');
  });
  it('applies either body style and ignores unsupported values', () => {
    for (const style of ['exhibit', 'realistic']) {
      const overrides = parseUrlOverrides('?style=' + style);
      expect(overrides.style).toBe(style);
      applyUrlOverrides(overrides, catalog);
      expect(useViewStore.getState().style).toBe(style);
    }
    for (const value of ['Exhibit', 'foo', '']) expect(parseUrlOverrides('?style=' + value)).not.toHaveProperty('style');
  });

  it('opens an old Explore link with the default Realistic style', () => {
    const overrides = parseUrlOverrides('?target=mars&explore=1&view=exploded');
    expect(overrides).not.toHaveProperty('style');
    applyUrlOverrides(overrides, catalog);
    expect(useViewStore.getState().style).toBe('realistic');
  });
  it('reads golden-view parameters', () => {
    expect(parseUrlOverrides('?jd=2451545&pause=1&target=jupiter&dist=300000&azSun=90&el=20&tier=4k')).toEqual({
      jdTdb: 2451545, paused: true, target: 'jupiter', distanceKm: 300000, azFromSunDeg: 90, elDeg: 20, tier: '4k',
    });
  });
  it('converts a UTC date to TDB and ignores invalid values', () => {
    const o = parseUrlOverrides('?date=2000-01-01%2012:00&tier=16k&dist=-5&jd=abc&rate=99');
    expect(o.jdTdb).toBeCloseTo(2451545 + 64.184 / 86400, 9);
    expect(o).not.toHaveProperty('tier');
    expect(o).not.toHaveProperty('distanceKm');
    expect(o).not.toHaveProperty('rateIndex');
  });
});

describe('quality and effects parameters', () => {  it('reads quality and camera-effects parameters', () => {    expect(parseUrlOverrides('?quality=low&fx=0')).toEqual({ quality: 'low', effects: false });    expect(parseUrlOverrides('?quality=ultra&fx=2')).toEqual({});  });});
describe('radar parameter', () => {
  it('reads radar=1 and applies it to the view store', () => {
    expect(parseUrlOverrides('?radar=1')).toEqual({ venusRadar: true });
    expect(parseUrlOverrides('?radar=0')).toEqual({});
    useViewStore.setState({ venusRadar: false });
    applyUrlOverrides({ venusRadar: true }, catalog);
    expect(useViewStore.getState().venusRadar).toBe(true);
    useViewStore.setState({ venusRadar: false });
  });
});
describe('applyUrlOverrides', () => {
  beforeEach(() => useViewStore.setState({ cameraOverride: null, textureTierOverride: null }));
  it('sets time, selection, texture tier and a camera override', () => {
    applyUrlOverrides({ jdTdb: 2451545, paused: true, target: 'jupiter', distanceKm: 1e6, elDeg: 10, tier: '1k' }, catalog);
    expect(useTimeStore.getState()).toMatchObject({ jdTdb: 2451545, playing: false });
    expect(useSelectionStore.getState().selectedId).toBe('jupiter');
    expect(useViewStore.getState().textureTierOverride).toBe('1k');
    expect(useViewStore.getState().cameraOverride).toMatchObject({ targetId: 'jupiter', distanceKm: 1e6, elDeg: 10 });
  });
it('applies quality and effects', () => {    applyUrlOverrides({ quality: 'medium', effects: false }, catalog);    expect(useRenderStore.getState()).toMatchObject({ mode: 'medium', level: 'medium', effects: false });  });
  it('ignores unknown targets', () => {
    applyUrlOverrides({ target: 'vulcan' }, catalog);
    expect(useViewStore.getState().cameraOverride).toBeNull();
  });
});

describe('explore parameters', () => {
  it('reads explore=1 and view', () => {
    expect(parseUrlOverrides('?target=earth&explore=1&view=section')).toEqual({ target: 'earth', explore: true, exploreView: 'section' });
    expect(parseUrlOverrides('?explore=0&view=bogus')).toEqual({});
  });
  it('enters Explore after the target is applied, and ignores explore without a valid target', () => {
    useExploreStore.getState().leave();
    applyUrlOverrides({ explore: true, exploreView: 'exploded' }, catalog);
    expect(useExploreStore.getState().active).toBe(false);
    applyUrlOverrides({ target: 'nowhere', explore: true }, catalog);
    expect(useExploreStore.getState().active).toBe(false);
    applyUrlOverrides({ target: 'jupiter', explore: true, exploreView: 'exploded' }, catalog);
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'jupiter', view: 'exploded' });
    expect(useSelectionStore.getState().selectedId).toBe('jupiter');
    useExploreStore.getState().leave();
  });
});

describe('surface and feature parameters', () => {
  it('view=surface and view=whole both open Surface', () => {
    expect(parseUrlOverrides('?view=surface').exploreView).toBe('whole');
    expect(parseUrlOverrides('?view=whole').exploreView).toBe('whole');
  });
  it('view=fields opens Fields', () => {
    expect(parseUrlOverrides('?target=earth&explore=1&view=fields')).toEqual({ target: 'earth', explore: true, exploreView: 'fields' });
    useExploreStore.getState().leave();
    applyUrlOverrides({ target: 'earth', explore: true, exploreView: 'fields' }, catalog);
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'earth', view: 'fields' });
    useExploreStore.getState().leave();
  });
  it('feature=olympus-mons selects it; a malformed id is ignored', () => {
    expect(parseUrlOverrides('?target=mars&explore=1&feature=olympus-mons')).toMatchObject({ featureId: 'olympus-mons' });
    expect(parseUrlOverrides('?feature=Olympus_Mons')).not.toHaveProperty('featureId');
    expect(parseUrlOverrides('?feature=')).not.toHaveProperty('featureId');
  });
  it('applies the feature after Explore opens, and ignores it without explore=1', () => {
    useExploreStore.getState().leave();
    applyUrlOverrides({ target: 'jupiter', featureId: 'olympus-mons' }, catalog);
    expect(useExploreStore.getState()).toMatchObject({ active: false, selectedFeatureId: null });
    applyUrlOverrides({ target: 'jupiter', explore: true, exploreView: 'exploded', featureId: 'olympus-mons' }, catalog);
    expect(useExploreStore.getState()).toMatchObject({ active: true, view: 'whole', selectedFeatureId: 'olympus-mons' });
    useExploreStore.getState().leave();
  });
});

describe('chapter parameter', () => {
  it('reads chapter and ignores unknown values', () => {
    expect(parseUrlOverrides('?target=mars&chapter=interior').chapterId).toBe('interior');
    expect(parseUrlOverrides('?target=mars&chapter=bogus')).not.toHaveProperty('chapterId');
  });
  it('opens Explore paused on the chapter, and chapter wins over view', () => {
    useExploreStore.getState().leave();
    useChapterStore.getState().stop();
    applyUrlOverrides(parseUrlOverrides('?target=jupiter&chapter=fields&view=section'), catalog);
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'jupiter' });
    expect(useExploreStore.getState().view).not.toBe('section');
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'jupiter', pos: { chapterId: 'fields', beatIndex: 0 }, playing: false });
    useExploreStore.getState().leave();
  });
  it('works with explore=1 too, and not without a valid target', () => {
    useExploreStore.getState().leave();
    applyUrlOverrides({ target: 'jupiter', explore: true, chapterId: 'surface' }, catalog);
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'jupiter', playing: false });
    useExploreStore.getState().leave();
    applyUrlOverrides({ target: 'nowhere', chapterId: 'surface' }, catalog);
    expect(useExploreStore.getState().active).toBe(false);
    expect(useChapterStore.getState().bodyId).toBeNull();
  });
});

it('restores category and property filters before resolving a camera or Explore link', () => {
  useSelectionStore.getState().select(null);
  useViewStore.getState().setView('orbit');
  applyUrlOverrides(parseUrlOverrides('?cat=moon&period=,5&unknown=period&cam=follow&target=jupiter&explore=1'), catalog);
  expect(useLayers.getState().filters).toEqual({ categories: ['moon'], period: { max: 5 }, unknown: ['period'] });
  expect(useSelectionStore.getState().selectedId).toBeNull();
  expect(useViewStore.getState().view).toBe('orbit');
  expect(useExploreStore.getState().active).toBe(false);
  applyUrlOverrides({}, catalog);
  expect(useLayers.getState().filters).toEqual({});
});
