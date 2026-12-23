// @vitest-environment jsdom
import { fireEvent, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useExploreStore } from '../state/exploreStore';
import { useChapterStore } from '../state/chapterStore';
import { useRenderStore } from '../state/renderStore';
import { useSelectionStore } from '../state/selectionStore';
import { useTourStore } from '../state/tourStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { hotkeyAction, isTypingTarget, useHotkeys } from './hotkeys';
import { useCatalogStore } from '../state/catalogStore';
import { createCatalog } from '../core/catalog/catalog';
import { makeEarth, makeJupiter, makeSun, makeCatalogFiles } from '../test/fixtures';

const key = (k: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean; target: EventTarget | null }> = {}) => ({
  key: k, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: document.body, ...extra,
});

describe('hotkeyAction (spec §4 keyboard)', () => {
  it('maps S in either view and preserves modified browser shortcuts', () => {
    for (const active of [true, false]) {
      expect(hotkeyAction(key('s'), { active })).toBe('style');
      expect(hotkeyAction(key('S'), { active })).toBe('style');
      expect(hotkeyAction(key('s', { ctrlKey: true }), { active })).toBeNull();
    }
  });
  it('maps the spec keys', () => {
    expect(['1', '2', 'Escape', 't', 'T', 'q', 'E', 'f'].map((k) => hotkeyAction(key(k)))).toEqual(['orbit', 'follow', 'orbit', 'tour', 'tour', 'quality', 'effects', 'drawer']);
    expect(hotkeyAction(key('x'))).toBe('explore');
    expect(hotkeyAction(key('z'))).toBeNull();
  });
  it('ignores modifiers and auto-repeat', () => {
    expect(hotkeyAction(key('f', { ctrlKey: true }))).toBeNull();
    expect(hotkeyAction(key('e', { metaKey: true }))).toBeNull();
    expect(hotkeyAction(key('q', { altKey: true }))).toBeNull();
    expect(hotkeyAction(key('t', { repeat: true }))).toBeNull();
  });
  it('ignores keys while typing', () => {
    for (const tag of ['input', 'select', 'textarea']) {
      expect(hotkeyAction(key('f', { target: document.createElement(tag) }))).toBeNull();
    }
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    expect(hotkeyAction(key('t', { target: editable }))).toBeNull();
  });

  it('keys still work while a range slider, checkbox or button has focus (I4)', () => {
    for (const type of ['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file']) {
      const el = document.createElement('input');
      el.type = type;
      expect(isTypingTarget(el), type).toBe(false);
      expect(hotkeyAction(key('t', { target: el })), type).toBe('tour');
    }
  });
  it('text-entry inputs still count as typing (I4)', () => {
    for (const type of ['text', 'search', 'email', 'number', 'date', 'datetime-local', 'month', 'week', 'time', 'url', 'tel', 'password']) {
      const el = document.createElement('input');
      el.type = type;
      expect(isTypingTarget(el), type).toBe(true);
    }
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
  });
});

describe('useHotkeys', () => {
  beforeEach(() => {
    useViewStore.setState({ view: 'orbit' });
    useRenderStore.setState({ mode: 'auto', level: 'high', effects: true });
    useUiStore.setState({ drawerOpen: false, controlsOpen: false, focusSource: null });
    useTourStore.setState({ active: false, seq: 0 });
    useSelectionStore.setState({ selectedId: 'earth' });
  });

  it('supports keys 1, 2 and Escape, but not while typing', async () => {
    const user = userEvent.setup();
    renderHook(() => useHotkeys());
    const input = document.createElement('input');
    document.body.append(input);
    await user.keyboard('2');
    expect(useViewStore.getState().view).toBe('follow');
    await user.keyboard('{Escape}');
    expect(useViewStore.getState().view).toBe('orbit');
    await user.click(input);
    await user.keyboard('2');
    expect(useViewStore.getState().view).toBe('orbit');
    input.remove();
  });

  it('cycles quality with Q and toggles effects with E, but not while typing', async () => {
    const user = userEvent.setup();
    renderHook(() => useHotkeys());
    const input = document.createElement('input');
    document.body.append(input);
    await user.keyboard('q');
    expect(useRenderStore.getState().mode).toBe('high');
    await user.keyboard('e');
    expect(useRenderStore.getState().effects).toBe(false);
    await user.click(input);
    await user.keyboard('qe');
    expect(useRenderStore.getState()).toMatchObject({ mode: 'high', effects: false });
    input.remove();
  });

  it('ignores Q and E with Ctrl, Cmd or Alt, and on key auto-repeat', () => {
    renderHook(() => useHotkeys());
    for (const k of ['q', 'Q', 'e', 'E']) {
      for (const extra of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }]) {
        fireEvent.keyDown(window, { key: k, ...extra });
        expect(useRenderStore.getState(), `${k} ${JSON.stringify(extra)}`).toMatchObject({ mode: 'auto', effects: true });
      }
    }
    fireEvent.keyDown(window, { key: 'q' });
    fireEvent.keyDown(window, { key: 'E', shiftKey: true });
    expect(useRenderStore.getState()).toMatchObject({ mode: 'high', effects: false });
  });

  it('fires each action once per key press', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'f' });
    expect(useUiStore.getState().drawerOpen).toBe(true);
    fireEvent.keyDown(window, { key: 'q' });
    expect(useRenderStore.getState().mode).toBe('high');
  });

  it('T toggles the tour; any other key stops it before acting', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 't' });
    expect(useTourStore.getState()).toMatchObject({ active: true, seq: 1 });
    fireEvent.keyDown(window, { key: 'Shift' });
    expect(useTourStore.getState().active).toBe(true);
    fireEvent.keyDown(window, { key: '2' });
    expect(useTourStore.getState().active).toBe(false);
    expect(useViewStore.getState().view).toBe('follow');
    fireEvent.keyDown(window, { key: 't' });
    fireEvent.keyDown(window, { key: 't' });
    expect(useTourStore.getState().active).toBe(false);
  });

  it('auto-repeat never stops or toggles the tour', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 't' });
    fireEvent.keyDown(window, { key: 't', repeat: true });
    expect(useTourStore.getState().active).toBe(true);
    fireEvent.keyDown(window, { key: 'x', repeat: true });
    expect(useTourStore.getState().active).toBe(true);
  });

  it('a modifier chord stops the tour; typing targets do not', () => {
    renderHook(() => useHotkeys());
    useTourStore.getState().start();
    const input = document.createElement('input');
    document.body.append(input);
    fireEvent.keyDown(input, { key: 'f' });
    expect(useTourStore.getState().active).toBe(true);
    input.remove();
    fireEvent.keyDown(window, { key: 't', ctrlKey: true });
    expect(useTourStore.getState().active).toBe(false);
  });

  it('Space or Enter on the focused Tour button leaves stopping to the button (I1)', () => {
    renderHook(() => useHotkeys());
    useTourStore.getState().start();
    const button = document.createElement('button');
    button.setAttribute('data-tour-toggle', '');
    document.body.append(button);
    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(useTourStore.getState().active).toBe(true);
    fireEvent.keyDown(button, { key: 'ArrowLeft' });
    expect(useTourStore.getState().active).toBe(false);
    button.remove();
  });

  it('keys drive the app after the timeline slider had focus (I4)', async () => {
    const user = userEvent.setup();
    renderHook(() => useHotkeys());
    const slider = document.createElement('input');
    slider.type = 'range';
    document.body.append(slider);
    await user.click(slider);
    await user.keyboard('q');
    expect(useRenderStore.getState().mode).toBe('high');
    await user.keyboard('t');
    expect(useTourStore.getState().active).toBe(true);
    slider.remove();
  });

  it('F is a no-op without a selection, so the drawer does not pop open later (M1)', () => {
    useSelectionStore.setState({ selectedId: null });
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'f' });
    expect(useUiStore.getState().drawerOpen).toBe(false);
    useSelectionStore.setState({ selectedId: 'earth' });
    fireEvent.keyDown(window, { key: 'f' });
    expect(useUiStore.getState().drawerOpen).toBe(true);
  });
});

describe('Explore keys', () => {
  beforeEach(() => {
    useExploreStore.getState().leave();
    useViewStore.setState({ view: 'orbit' });
    useTourStore.setState({ active: false, seq: 0 });
    useSelectionStore.setState({ selectedId: 'earth' });
  });

  it('X enters only with a selection, and only when not already active', () => {
    renderHook(() => useHotkeys());
    useSelectionStore.setState({ selectedId: null });
    fireEvent.keyDown(window, { key: 'x' });
    expect(useExploreStore.getState().active).toBe(false);
    useSelectionStore.setState({ selectedId: 'earth' });
    fireEvent.keyDown(window, { key: 'X' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'earth' });
  });

  it('1/2/3 pick views only when active; otherwise 1/2 keep orbit/follow and 3 is nothing', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: '3' });
    expect(useExploreStore.getState().view).toBe('whole');
    fireEvent.keyDown(window, { key: '2' });
    expect(useViewStore.getState().view).toBe('follow');
    useExploreStore.getState().enter('earth');
    fireEvent.keyDown(window, { key: '2' });
    expect(useExploreStore.getState().view).toBe('exploded');
    fireEvent.keyDown(window, { key: '3' });
    expect(useExploreStore.getState().view).toBe('section');
    fireEvent.keyDown(window, { key: '1' });
    expect(useExploreStore.getState().view).toBe('whole');
    expect(useViewStore.getState().view).toBe('follow');
  });

  it('4 picks Fields in Explore only', () => {
    renderHook(() => useHotkeys());
    expect(hotkeyAction(key('4'))).toBe('ground');
    expect(hotkeyAction(key('4'), { active: true })).toBe('exploreView4');
    fireEvent.keyDown(window, { key: '4' });
    expect(useExploreStore.getState()).toMatchObject({ active: false, view: 'whole' });
    useExploreStore.getState().enter('earth');
    fireEvent.keyDown(window, { key: '4' });
    expect(useExploreStore.getState().view).toBe('fields');
    fireEvent.keyDown(window, { key: '1' });
    expect(useExploreStore.getState().view).toBe('whole');
  });

  it('Esc steps back one thing at a time: the chart, then the layer card, then Explore', () => {
    renderHook(() => useHotkeys());
    useExploreStore.getState().enter('earth');
    useExploreStore.getState().selectLayer('mantle');
    useExploreStore.getState().toggleChart(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, chartOpen: false, selectedLayerId: 'mantle' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, chartOpen: false, selectedLayerId: null });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState().active).toBe(false);
  });

  it('Esc closes the missions panel before the chart', () => {
    renderHook(() => useHotkeys());
    useExploreStore.getState().enter('earth');
    useExploreStore.getState().toggleChart(true);
    useExploreStore.getState().showMissions(true, 'apollo-11');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, missionsOpen: false, highlightedMissionId: null, chartOpen: true });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, chartOpen: false });
  });

  it('Esc on Fields closes the field card first, then leaves Explore', () => {
    renderHook(() => useHotkeys());
    useExploreStore.getState().enter('earth');
    useExploreStore.getState().setView('fields');
    expect(useExploreStore.getState().fieldsCardOpen).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, view: 'fields', fieldsCardOpen: false });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState().active).toBe(false);
  });

  it('T and X are ignored while active', () => {
    renderHook(() => useHotkeys());
    useExploreStore.getState().enter('earth');
    fireEvent.keyDown(window, { key: 't' });
    expect(useTourStore.getState().active).toBe(false);
    expect(hotkeyAction(key('t'))).toBe('tour');
    expect(hotkeyAction(key('t'), { active: true })).toBeNull();
    expect(hotkeyAction(key('x'), { active: true })).toBeNull();
    expect(hotkeyAction(key('f'), { active: true })).toBeNull();
    expect(hotkeyAction(key('q'), { active: true })).toBe('quality');
    expect(hotkeyAction(key('1'), { active: true })).toBe('exploreView1');
  });

  it('F does not toggle the drawer while active, so it does not pop open on leave', () => {
    renderHook(() => useHotkeys());
    useUiStore.setState({ drawerOpen: false });
    useExploreStore.getState().enter('earth');
    fireEvent.keyDown(window, { key: 'f' });
    useExploreStore.getState().leave();
    expect(useUiStore.getState().drawerOpen).toBe(false);
  });
});

describe('Explore keys with features', () => {
  beforeEach(() => {
    useExploreStore.getState().leave();
    useSelectionStore.setState({ selectedId: 'mars' });
  });

  it('Esc closes the chart, then the layer card, then the feature card, then the list, then Explore', () => {
    renderHook(() => useHotkeys());
    const ex = useExploreStore.getState();
    ex.enter('mars');
    ex.toggleFeatureList(true);
    ex.selectFeature('olympus-mons');
    ex.toggleChart(true);
    const esc = () => fireEvent.keyDown(window, { key: 'Escape' });
    esc();
    expect(useExploreStore.getState()).toMatchObject({ chartOpen: false, selectedFeatureId: 'olympus-mons' });
    esc();
    expect(useExploreStore.getState()).toMatchObject({ selectedFeatureId: null, featureListOpen: true, active: true });
    esc();
    expect(useExploreStore.getState()).toMatchObject({ featureListOpen: false, active: true });
    esc();
    expect(useExploreStore.getState().active).toBe(false);
  });

  it('keys 1, 2, 3 pick Surface, Exploded, Half-section', () => {
    renderHook(() => useHotkeys());
    useExploreStore.getState().enter('mars');
    fireEvent.keyDown(window, { key: '3' });
    expect(useExploreStore.getState().view).toBe('section');
    fireEvent.keyDown(window, { key: '2' });
    expect(useExploreStore.getState().view).toBe('exploded');
    fireEvent.keyDown(window, { key: '1' });
    expect(useExploreStore.getState().view).toBe('whole');
  });
});

describe('chapter keys', () => {
  beforeEach(() => {
    useExploreStore.getState().leave();
    useChapterStore.getState().stop();
    useViewStore.setState({ view: 'orbit', style: 'realistic' });
    useTourStore.setState({ active: false, seq: 0 });
    useSelectionStore.setState({ selectedId: 'mars' });
  });

  it('S changes style during playback while preserving the open Surface feature', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    useExploreStore.getState().selectFeature('olympus-mons');
    expect(useChapterStore.getState().playing).toBe(true);
    fireEvent.keyDown(window, { key: 'S' });
    expect(useViewStore.getState().style).toBe('exhibit');
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
    expect(useExploreStore.getState()).toMatchObject({ bodyId: 'mars', view: 'whole', selectedFeatureId: 'olympus-mons' });
  });

  it('maps c and C to chapters, in and out of Explore', () => {
    expect(hotkeyAction(key('c'))).toBe('chapters');
    expect(hotkeyAction(key('C'), { active: true })).toBe('chapters');
    expect(hotkeyAction(key('c'), { active: true })).toBe('chapters');
  });

  it('C starts the chapters on the selection, then pauses and resumes them', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'mars' });
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
    fireEvent.keyDown(window, { key: 'c' });
    expect(useChapterStore.getState().playing).toBe(false);
    expect(useExploreStore.getState().active).toBe(true);
    fireEvent.keyDown(window, { key: 'C' });
    expect(useChapterStore.getState().playing).toBe(true);
  });

  it('C in Explore with no session starts one; with no selection outside Explore it does nothing', () => {
    renderHook(() => useHotkeys());
    useSelectionStore.setState({ selectedId: null });
    fireEvent.keyDown(window, { key: 'c' });
    expect(useExploreStore.getState().active).toBe(false);
    expect(useChapterStore.getState().bodyId).toBeNull();
    useExploreStore.getState().enter('mars');
    fireEvent.keyDown(window, { key: 'c' });
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
  });

  it('another key pauses while playing and still acts: 4 sets Fields', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: '4' });
    expect(useChapterStore.getState().playing).toBe(false);
    expect(useExploreStore.getState().view).toBe('fields');
  });

  it('C stops a tour and starts chapters on the selected body', () => {
    renderHook(() => useHotkeys());
    useTourStore.getState().start();
    fireEvent.keyDown(window, { key: 'C' });
    expect(useTourStore.getState().active).toBe(false);
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
  });

  it('typing c neither starts nor pauses chapters', () => {
    renderHook(() => useHotkeys());
    const input = document.createElement('input');
    document.body.append(input);
    try {
      fireEvent.keyDown(input, { key: 'c' });
      expect(useChapterStore.getState()).toMatchObject({ bodyId: null, playing: false });
      fireEvent.keyDown(window, { key: 'c' });
      fireEvent.keyDown(input, { key: 'c' });
      expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
    } finally {
      input.remove();
    }
  });

  it.each([false, true])('Tab within the bar leaves playback running (shift=%s)', (shiftKey) => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    const section = document.createElement('section');
    section.setAttribute('data-chapter-control', '');
    const button = document.createElement('button');
    section.append(button);
    document.body.append(section);
    try {
      fireEvent.keyDown(button, { key: 'Tab', shiftKey });
      expect(useChapterStore.getState().playing).toBe(true);
      fireEvent.keyDown(document.body, { key: 'Tab', shiftKey });
      expect(useChapterStore.getState().playing).toBe(false);
    } finally {
      section.remove();
    }
  });

  it('Esc only pauses while playing; a second Esc steps back', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useChapterStore.getState().playing).toBe(false);
    expect(useExploreStore.getState().active).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useExploreStore.getState().active).toBe(false);
  });

  it('Shift alone and Space on a chapter control do not pause', () => {
    renderHook(() => useHotkeys());
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'Shift' });
    expect(useChapterStore.getState().playing).toBe(true);
    const button = document.createElement('button');
    button.setAttribute('data-chapter-control', '');
    document.body.append(button);
    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(useChapterStore.getState().playing).toBe(true);
    fireEvent.keyDown(button, { key: 'ArrowLeft' });
    expect(useChapterStore.getState().playing).toBe(false);
    button.remove();
  });
});

describe('M3.1 camera keys', () => {
  beforeEach(() => {
    const f = makeCatalogFiles();
    const venus = { ...makeEarth(), id: 'venus', name: 'Venus', render: { ...makeEarth().render, shader: 'venus' as const } };
    useCatalogStore.setState({ catalog: createCatalog(f.regions, f.sources, [{ ...f.bodies, bodies: [makeSun(), makeEarth(), makeJupiter(), venus] }]) });
    useExploreStore.setState({ active: false });
    useViewStore.setState({ view: 'orbit' });
    useSelectionStore.setState({ selectedId: null });
  });

  it('3 opens Top-down and 5 opens Fly outside Explore', () => {
    renderHook(() => useHotkeys());
    expect(hotkeyAction(key('3'))).toBe('top');
    expect(hotkeyAction(key('5'))).toBe('fly');
    fireEvent.keyDown(window, { key: '3' });
    expect(useViewStore.getState().view).toBe('top');
    fireEvent.keyDown(window, { key: '5' });
    expect(useViewStore.getState().view).toBe('fly');
    // In Fly, S moves back: it does not switch the style.
    const style = useViewStore.getState().style;
    fireEvent.keyDown(window, { key: 's' });
    expect(useViewStore.getState().style).toBe(style);
  });

  it('4 opens From-body on Earth but not on the Sun, a giant or Venus', () => {
    renderHook(() => useHotkeys());
    for (const id of ['sun', 'jupiter', 'venus']) {
      useSelectionStore.setState({ selectedId: id });
      fireEvent.keyDown(window, { key: '4' });
      expect(useViewStore.getState().view, id).toBe('orbit');
    }
    useSelectionStore.setState({ selectedId: 'earth' });
    fireEvent.keyDown(window, { key: '4' });
    expect(useViewStore.getState().view).toBe('ground');
  });

  it('leaves every key to an open dialog, wherever the focus is', () => {
    renderHook(() => useHotkeys());
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);
    useViewStore.setState({ view: 'follow' });
    for (const k of ['Escape', '3', 't']) fireEvent.keyDown(window, { key: k });
    expect(useViewStore.getState().view).toBe('follow');
    expect(useTourStore.getState().active).toBe(false);
    dialog.remove();
    fireEvent.keyDown(window, { key: '3' });
    expect(useViewStore.getState().view).toBe('top');
  });
});
