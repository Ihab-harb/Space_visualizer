// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useChapterStore } from '../../state/chapterStore';
import { useExploreStore } from '../../state/exploreStore';
import { realCatalog, realDetails } from '../../test/realData';
import { ChapterBar } from './ChapterBar';
import { beatAt, buildChapters, type ChapterPos } from './chapterModel';
import type { ChapterPlayer } from './useChapterPlayer';

const catalog = realCatalog();
const mars = catalog.bodyById.get('mars')!;
const details = realDetails('mars');
const chapters = buildChapters(catalog, mars, details);

function playerAt(pos: ChapterPos | null, over: Partial<ChapterPlayer> = {}): ChapterPlayer {
  return { active: true, chapters, pos, beat: pos ? beatAt(chapters, pos) : null, durationS: 8, elapsedS: 0, playing: false, finished: false, ...over };
}

function renderBar(player: ChapterPlayer, opts: { details?: typeof details | null; unavailable?: boolean } = {}) {
  return render(<ChapterBar catalog={catalog} body={mars} details={opts.details === undefined ? details : opts.details} unavailable={opts.unavailable ?? false} player={player} />);
}

describe('ChapterBar', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    act(() => useChapterStore.getState().stop());
  });

  it('idle: one Play chapters button that starts the chapters', async () => {
    renderBar({ ...playerAt(null), active: false, chapters: [] });
    const region = screen.getByRole('region', { name: 'Chapters' });
    expect(region).toHaveAttribute('data-chapter-control');
    expect(region).toHaveAttribute('data-explore-reserved', 'chapters');
    const button = screen.getByRole('button', { name: 'Play chapters' });
    expect(button).toHaveAttribute('aria-keyshortcuts', 'C');
    expect(button).toHaveAttribute('title', 'Play chapters (key C)');
    await userEvent.click(button);
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
  });

  it('reserves space for the active bar, then releases it when idle or removed', () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, window.innerHeight * 0.75, 500, 100));
    try {
      const active = playerAt({ chapterId: 'overview', beatIndex: 0 });
      const { rerender, unmount } = renderBar(active);
      expect(useExploreStore.getState().chapterInsetBottom).toBe(0.25);
      const barWith = (player: ChapterPlayer) => <ChapterBar catalog={catalog} body={mars} details={details} unavailable={false} player={player} />;
      rerender(barWith({ ...active, active: false }));
      expect(useExploreStore.getState().chapterInsetBottom).toBe(0);
      rerender(barWith(active));
      expect(useExploreStore.getState().chapterInsetBottom).toBe(0.25);
      unmount();
      expect(useExploreStore.getState().chapterInsetBottom).toBe(0);
    } finally {
      rect.mockRestore();
    }
  });

  it('idle: aria-disabled and inert when the details are missing or failed', async () => {
    renderBar({ ...playerAt(null), active: false, chapters: [] }, { details: null, unavailable: true });
    const button = screen.getByRole('button', { name: 'Play chapters' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(button);
    expect(useChapterStore.getState().bodyId).toBeNull();
  });

  it('session: the caption, and the current chapter marked', () => {
    renderBar(playerAt({ chapterId: 'interior', beatIndex: 0 }));
    expect(screen.getByText(/Crust/)).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Chapter list' });
    expect(within(list).getByRole('button', { name: 'Interior' })).toHaveAttribute('aria-current', 'step');
    expect(within(list).getByRole('button', { name: 'Fields' })).not.toHaveAttribute('aria-current');
  });

  it('a chapter button goes to its first beat', async () => {
    renderBar(playerAt({ chapterId: 'interior', beatIndex: 0 }));
    act(() => useChapterStore.getState().start('mars'));
    await userEvent.click(screen.getByRole('button', { name: 'Fields' }));
    expect(useChapterStore.getState().pos).toEqual({ chapterId: 'fields', beatIndex: 0 });
  });

  it('Previous beat is disabled on the first beat; Next beat is disabled on the last', () => {
    const { unmount } = renderBar(playerAt({ chapterId: 'overview', beatIndex: 0 }));
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeEnabled();
    unmount();
    const last = chapters.at(-1)!;
    renderBar(playerAt({ chapterId: last.id, beatIndex: last.beats.length - 1 }));
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
  });

  it('labels the play button Pause, Play or Replay', () => {
    const pos = { chapterId: 'overview', beatIndex: 0 } as const;
    const { unmount } = renderBar(playerAt(pos, { playing: true }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    unmount();
    const second = renderBar(playerAt(pos));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    second.unmount();
    renderBar(playerAt(pos, { finished: true }));
    expect(screen.getByRole('button', { name: 'Replay' })).toBeInTheDocument();
  });

  it('shows Loading chapters… while the details are null', () => {
    renderBar(playerAt({ chapterId: 'overview', beatIndex: 0 }, { chapters: [], beat: null }), { details: null });
    expect(screen.getByText('Loading chapters…')).toBeInTheDocument();
  });

  it('closes with ✕', async () => {
    act(() => useChapterStore.getState().start('mars'));
    renderBar(playerAt({ chapterId: 'overview', beatIndex: 0 }, { playing: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Close chapters' }));
    expect(useChapterStore.getState().bodyId).toBeNull();
  });

  it('a caption citation pauses and focuses the source item', async () => {
    act(() => useChapterStore.getState().start('mars'));
    renderBar(playerAt({ chapterId: 'overview', beatIndex: 0 }, { playing: true }));
    const link = screen.getAllByRole('link', { name: /^Source \d+$/ })[0]!;
    const id = link.getAttribute('href')!.slice(1);
    expect(id.startsWith('chapter-source-')).toBe(true);
    await userEvent.click(link);
    expect(useChapterStore.getState().playing).toBe(false);
    expect(document.activeElement).toBe(document.getElementById(id));
  });

  it('publishes the space it takes from the bottom, again when the stack under it changes (the bar moves, same size)', () => {
    const observed: Array<{ el: Element; cb: () => void }> = [];
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(private cb: () => void) {}
      observe(el: Element) { observed.push({ el, cb: this.cb }); }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      const host = document.createElement('div');
      document.body.appendChild(host);
      let top = 500;
      const proto = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        return this.classList.contains('chapter-bar') ? ({ top } as DOMRect) : proto.call(this);
      });
      render(<ChapterBar catalog={catalog} body={mars} details={details} unavailable={false} player={playerAt({ chapterId: 'overview', beatIndex: 0 })} />, { container: host });
      const height = () => document.documentElement.style.getPropertyValue('--chapter-bar-height');
      expect(height()).toBe(`${window.innerHeight - 500}px`);
      // The strip under the bar goes (chapters play): the bottom stack shrinks and the bar moves down without changing size.
      expect(observed.map((o) => o.el)).toContain(host);
      top = 560;
      act(() => observed.find((o) => o.el === host)!.cb());
      expect(height()).toBe(`${window.innerHeight - 560}px`);
      // A window resize moves it too.
      top = 600;
      act(() => void window.dispatchEvent(new Event('resize')));
      expect(height()).toBe(`${window.innerHeight - 600}px`);
    } finally {
      globalThis.ResizeObserver = original;
      vi.restoreAllMocks();
    }
  });

  it('the progress line keeps its own time across a pause and a resume (no jump when the elapsed time is updated)', () => {
    const pos = { chapterId: 'overview', beatIndex: 0 } as const;
    const { rerender } = renderBar(playerAt(pos, { playing: true, elapsedS: 0 }));
    const line = () => document.querySelector<HTMLElement>('.chapter-bar__progress')!;
    expect(line().style.animationDelay).toBe('0s');
    expect(line().style.animationPlayState).toBe('running');
    rerender(<ChapterBar catalog={catalog} body={mars} details={details} unavailable={false} player={playerAt(pos, { playing: false, elapsedS: 0 })} />);
    expect(line().style.animationPlayState).toBe('paused');
    // On resume the player reports the 3 s already played; the paused animation already holds them.
    rerender(<ChapterBar catalog={catalog} body={mars} details={details} unavailable={false} player={playerAt(pos, { playing: true, elapsedS: 3 })} />);
    expect(line().style.animationDelay).toBe('0s');
    expect(line().style.animationPlayState).toBe('running');
  });

  it('a progress line shown mid-beat (the bar back after a card closed) starts from the time already played', () => {
    renderBar(playerAt({ chapterId: 'overview', beatIndex: 0 }, { playing: false, elapsedS: 2.5 }));
    expect(document.querySelector<HTMLElement>('.chapter-bar__progress')!.style.animationDelay).toBe('-2.5s');
  });

  it('on a phone, the chapter list becomes "n / total · title"', () => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({ matches: true, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    renderBar(playerAt({ chapterId: 'interior', beatIndex: 0 }));
    expect(screen.queryByRole('list', { name: 'Chapter list' })).toBeNull();
    const n = chapters.findIndex((c) => c.id === 'interior') + 1;
    expect(screen.getByText(`${n} / ${chapters.length} · Interior`)).toBeInTheDocument();
  });
});
