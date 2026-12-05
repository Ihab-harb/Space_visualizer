// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChapterStore } from '../../state/chapterStore';
import { useExploreStore } from '../../state/exploreStore';
import { useSelectionStore } from '../../state/selectionStore';
import { useTimeStore } from '../../state/timeStore';
import { useViewStore } from '../../state/viewStore';
import { realCatalog, realDetails } from '../../test/realData';
import { beatAt, beatDurationS, buildChapters, type Chapter } from './chapterModel';
import { useChapterPlayer } from './useChapterPlayer';

const catalog = realCatalog();
const build = (id: string): Chapter[] => buildChapters(catalog, catalog.bodyById.get(id)!, realDetails(id));
const mars = build('mars');
const jupiter = build('jupiter');
const chap = useChapterStore;
const pos = () => chap.getState().pos;
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('useChapterPlayer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useViewStore.setState({ style: 'realistic' });
    useExploreStore.getState().leave();
    chap.getState().stop();
    chap.setState({ applySeq: 0, beatSeq: 0 });
    useTimeStore.setState({ playing: true, rateIndex: 3 });
    useSelectionStore.setState({ selectedId: 'mars' });
    useExploreStore.getState().enter('mars');
  });
  afterEach(() => { vi.useRealTimers(); });

  it('applies beat 0, then steps on after the beat time', () => {
    const { result } = renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars'));
    expect(useExploreStore.getState().view).toBe('whole');
    expect(useExploreStore.getState().selectedFeatureId).toBeNull();
    const d = beatDurationS(mars[0]!.beats[0]!, false);
    expect(result.current.durationS).toBe(d);
    advance(d * 1000 - 5);
    expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 0 });
    advance(10);
    if (mars[0]!.beats.length === 1) expect(pos()).toEqual({ chapterId: 'surface', beatIndex: 0 });
    else expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 1 });
  });

  it('selects a feature when a landmark beat applies', () => {
    renderHook(() => useChapterPlayer('mars', mars));
    const surface = mars.find((c) => c.id === 'surface')!;
    act(() => chap.getState().start('mars', 'surface'));
    expect(useExploreStore.getState().selectedFeatureId).toBe(surface.beats[0]!.scene.featureId);
    expect(useExploreStore.getState().view).toBe('whole');
  });

  it('plays Earth Overview in Studio and its first Surface landmark in Lab', () => {
    const earth = build('earth');
    useExploreStore.getState().leave();
    useSelectionStore.setState({ selectedId: 'earth' });
    useExploreStore.getState().enter('earth');
    useViewStore.setState({ style: 'exhibit' });
    const { result } = renderHook(() => useChapterPlayer('earth', earth));
    act(() => chap.getState().start('earth'));
    for (const _ of earth[0]!.beats) {
      expect(useExploreStore.getState().view).toBe('studio');
      advance(Math.ceil(result.current.durationS * 1000));
    }
    expect(pos()).toEqual({ chapterId: 'surface', beatIndex: 0 });
    expect(useExploreStore.getState().view).toBe('whole');
    expect(useExploreStore.getState().selectedFeatureId).toBe(earth[1]!.beats[0]!.scene.featureId);
    expect(result.current.durationS).toBe(beatDurationS(earth[1]!.beats[0]!, true));
  });

  it('switches the current Overview scene without changing its deadline', () => {
    useViewStore.setState({ style: 'exhibit' });
    const { result } = renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars'));
    const ms = Math.floor(result.current.durationS * 1000);
    advance(1000);
    act(() => useViewStore.getState().setStyle('realistic'));
    expect(useExploreStore.getState().view).toBe('whole');
    advance(ms - 1001);
    expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 0 });
    advance(1);
    expect(pos()).not.toEqual({ chapterId: 'overview', beatIndex: 0 });
  });

  it('pause keeps elapsed time: resume finishes after the remaining half only', () => {
    renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars'));
    const d = beatDurationS(mars[0]!.beats[0]!, false) * 1000;
    const first = pos();
    advance(d / 2);
    act(() => chap.getState().pause());
    advance(60000);
    expect(pos()).toEqual(first);
    act(() => chap.getState().play());
    advance(d / 2 - 2);
    expect(pos()).toEqual(first);
    advance(4);
    expect(pos()).not.toEqual(first);
  });

  it('play after a pause applies the beat scene again', () => {
    renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars', 'interior'));
    expect(useExploreStore.getState().view).toBe('exploded');
    act(() => chap.getState().pause());
    act(() => useExploreStore.getState().setView('fields'));
    act(() => useViewStore.getState().setStyle('exhibit'));
    expect(useExploreStore.getState().view).toBe('fields');
    act(() => chap.getState().play());
    expect(useExploreStore.getState().view).toBe('exploded');
  });

  it('finishes after the last beat and stays on it', () => {
    renderHook(() => useChapterPlayer('mars', mars));
    const last = mars[mars.length - 1]!;
    act(() => chap.getState().start('mars', 'missions'));
    act(() => chap.getState().goTo({ chapterId: 'missions', beatIndex: last.beats.length - 1 }));
    advance(20000);
    expect(chap.getState()).toMatchObject({ finished: true, playing: false, pos: { chapterId: 'missions', beatIndex: last.beats.length - 1 } });
  });

  it('with null chapters nothing applies and no timer runs; ready applies; [] stops', () => {
    const { rerender } = renderHook(({ c }: { c: readonly Chapter[] | null }) => useChapterPlayer('mars', c), { initialProps: { c: null as readonly Chapter[] | null } });
    act(() => chap.getState().start('mars', 'surface'));
    expect(useExploreStore.getState().selectedFeatureId).toBeNull();
    advance(60000);
    expect(pos()).toEqual({ chapterId: 'surface', beatIndex: 0 });
    expect(vi.getTimerCount()).toBe(0);
    rerender({ c: mars });
    expect(useExploreStore.getState().selectedFeatureId).not.toBeNull();
    expect(vi.getTimerCount()).toBe(1);
    rerender({ c: [] });
    expect(chap.getState().bodyId).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('open on a chapter the body lacks falls back to Overview beat 0', () => {
    useExploreStore.getState().leave();
    useSelectionStore.setState({ selectedId: 'jupiter' });
    useExploreStore.getState().enter('jupiter');
    renderHook(() => useChapterPlayer('jupiter', jupiter));
    act(() => chap.getState().open('jupiter', 'surface'));
    expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 0 });
    expect(chap.getState().playing).toBe(false);
    expect(beatAt(jupiter, pos()!)).not.toBeNull();
  });

  it('Review Focus 1: the user changes the view and pauses, no timer changes anything', () => {
    renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars'));
    const before = pos();
    act(() => { useExploreStore.getState().setView('fields'); chap.getState().pause(); });
    advance(60000);
    expect(useExploreStore.getState().view).toBe('fields');
    expect(pos()).toEqual(before);
  });

  it('does nothing for a session on another body', () => {
    renderHook(() => useChapterPlayer('jupiter', jupiter));
    act(() => chap.getState().start('mars'));
    advance(60000);
    expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('unmount mid-beat clears the timer', () => {
    const { unmount } = renderHook(() => useChapterPlayer('mars', mars));
    act(() => chap.getState().start('mars'));
    unmount();
    advance(60000);
    expect(pos()).toEqual({ chapterId: 'overview', beatIndex: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });
});
