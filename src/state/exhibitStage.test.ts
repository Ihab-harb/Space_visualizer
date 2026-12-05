// @vitest-environment jsdom
import { act, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { sectionVisible } from '../core/interior/geometry';
import { CLOSED, stepTransition } from '../scene/interior/exploreTransition';
import { spotFeature } from '../scene/materials/useBodyUniforms';
import { pinLayerShown } from '../scene/surface/pinAnchors';
import { realCatalog, realDetails } from '../test/realData';
import { useHotkeys } from '../ui/hotkeys';
import { stageOf, useStage } from './exhibitStage';
import { geometryView, tabOf, useExploreStore, type ExploreView } from './exploreStore';
import { applyUrlOverrides, parseUrlOverrides } from './urlParams';
import { useRadarShown, useViewStore } from './viewStore';

afterEach(() => {
  act(() => {
    useExploreStore.getState().leave();
    useViewStore.getState().setStyle('realistic');
  });
});

it.each([
  ['whole', 'lab'], ['exploded', 'exploded'], ['section', 'exploded'], ['fields', 'fields'], ['studio', 'studio'],
] as const)('assigns the %s stage only to an active Exhibit session', (view, stage) => {
  expect(stageOf('exhibit', { active: true, view })).toBe(stage);
  expect(stageOf('realistic', { active: true, view })).toBeNull();
  expect(stageOf('exhibit', { active: false, view })).toBeNull();
});

it('enters Studio from the tab and falls back to Surface when either style control selects Realistic', () => {
  const { result } = renderHook(() => useStage());
  const ex = useExploreStore.getState();
  act(() => {
    useViewStore.getState().setStyle('exhibit');
    ex.enter('mars');
    ex.setView('section');
    ex.selectFeature('olympus-mons');
    ex.toggleFeatureList(true);
    ex.selectLayer('core');
    ex.closeFieldsCard();
    ex.setTab('studio');
  });
  expect(tabOf(useExploreStore.getState().view)).toBe('studio');
  expect(result.current).toBe('studio');
  expect(useExploreStore.getState()).toMatchObject({
    view: 'studio', lastInteriorView: 'section', selectedFeatureId: null, selectedLayerId: null,
    featureListOpen: false, fieldsCardOpen: false,
  });
  act(() => useViewStore.getState().toggleStyle());
  expect(result.current).toBeNull();
  expect(useExploreStore.getState().view).toBe('whole');
  act(() => {
    useViewStore.getState().setStyle('exhibit');
    ex.setView('studio');
    useViewStore.getState().setStyle('realistic');
  });
  expect(useExploreStore.getState().view).toBe('whole');
  act(() => {
    useViewStore.getState().setStyle('exhibit');
    ex.leave();
  });
  expect(result.current).toBeNull();
});

it('applies Studio links and key 5 only in Exhibit Explore', () => {
  const catalog = realCatalog();
  renderHook(() => useHotkeys());
  for (const style of ['realistic', 'exhibit'] as const) {
    const url = '?target=mars&explore=1&view=studio&style=' + style;
    const overrides = parseUrlOverrides(url);
    expect(overrides.exploreView).toBe('studio');
    act(() => applyUrlOverrides(overrides, catalog));
    expect(useExploreStore.getState().view).toBe(style === 'exhibit' ? 'studio' : 'whole');
    act(() => useExploreStore.getState().setView('fields'));
    fireEvent.keyDown(window, { key: '5' });
    expect(useExploreStore.getState().view).toBe(style === 'exhibit' ? 'studio' : 'fields');
  }
});

it('keeps Studio geometry closed under both motion settings', () => {
  const view: ExploreView = 'studio';
  expect(geometryView(view)).toBe('whole');
  expect(sectionVisible(geometryView(view), 1)).toEqual(sectionVisible('whole', 1));
  for (const reducedMotion of [false, true]) {
    const next = stepTransition(CLOSED, { active: true, bodyId: 'mars', view, sectionSeq: 0, ready: true, reducedMotion }, 1 / 60);
    expect(next.view).toBe('whole');
    expect(next.t).toBe(0);
  }
});

it('keeps radar preference, feature pins and feature lighting out of Studio', () => {
  useViewStore.getState().setVenusRadar(true);
  useViewStore.getState().setStyle('exhibit');
  useExploreStore.getState().enter('venus');
  useExploreStore.getState().setView('studio');
  const radar = renderHook(() => useRadarShown());
  expect(radar.result.current).toBe(false);
  expect(useViewStore.getState().venusRadar).toBe(true);
  const store = useExploreStore.getState();
  expect(pinLayerShown({ store, explore: { bodyId: 'venus', view: 'whole', progress: 0 }, ready: true })).toBe(false);
  expect(spotFeature('venus', { ...store, selectedFeatureId: 'maxwell-montes' }, realDetails('venus'))).toBeNull();
  act(() => useViewStore.getState().setStyle('realistic'));
  expect(radar.result.current).toBe(true);
  act(() => useViewStore.getState().setVenusRadar(false));
});
