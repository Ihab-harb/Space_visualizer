// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useChapterStore } from '../../state/chapterStore';
import { useExploreStore } from '../../state/exploreStore';
import { useChapterInterrupt } from './useChapterInterrupt';

const fire = (el: Element, type: string) => act(() => { el.dispatchEvent(new Event(type, { bubbles: true })); });

describe('useChapterInterrupt', () => {
  let box: HTMLDivElement;
  let button: HTMLButtonElement;
  beforeEach(() => {
    useExploreStore.getState().leave();
    useChapterStore.getState().stop();
    box = document.createElement('div');
    box.setAttribute('data-chapter-control', '');
    button = document.createElement('button');
    box.appendChild(button);
    document.body.appendChild(box);
  });
  afterEach(() => { box.remove(); });

  it('pauses on input outside a chapter control', () => {
    renderHook(() => useChapterInterrupt());
    for (const type of ['pointerdown', 'wheel', 'touchstart']) {
      act(() => useChapterStore.getState().start('mars'));
      fire(document.body, type);
      expect(useChapterStore.getState().playing).toBe(false);
    }
  });

  it('keeps playing for input inside a chapter control', () => {
    renderHook(() => useChapterInterrupt());
    act(() => useChapterStore.getState().start('mars'));
    fire(button, 'pointerdown');
    expect(useChapterStore.getState().playing).toBe(true);
  });

  it('changes nothing while paused, and stops listening on unmount', () => {
    const { unmount } = renderHook(() => useChapterInterrupt());
    act(() => useChapterStore.getState().open('mars', 'fields'));
    const before = useChapterStore.getState();
    fire(document.body, 'pointerdown');
    expect(useChapterStore.getState()).toBe(before);
    unmount();
    act(() => useChapterStore.getState().start('mars'));
    fire(document.body, 'pointerdown');
    expect(useChapterStore.getState().playing).toBe(true);
  });
});
