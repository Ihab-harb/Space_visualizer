import { beforeEach, describe, expect, it } from 'vitest';
import { chapterPlayingFor, startChapters, useChapterStore } from './chapterStore';
import { useExploreStore } from './exploreStore';
import { useSelectionStore } from './selectionStore';
import { useTimeStore } from './timeStore';

describe('chapterStore', () => {
  beforeEach(() => {
    useExploreStore.getState().leave();
    useChapterStore.getState().stop();
    useChapterStore.setState({ applySeq: 0, beatSeq: 0 });
    useTimeStore.setState({ playing: true, rateIndex: 3 });
    useSelectionStore.setState({ selectedId: 'mars' });
  });

  it('start plays from Overview beat 0 and bumps both seqs', () => {
    useChapterStore.getState().start('mars');
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', pos: { chapterId: 'overview', beatIndex: 0 }, playing: true, finished: false, applySeq: 1, beatSeq: 1 });
  });

  it('open starts paused on the named chapter', () => {
    useChapterStore.getState().open('mars', 'fields');
    expect(useChapterStore.getState()).toMatchObject({ pos: { chapterId: 'fields', beatIndex: 0 }, playing: false });
  });

  it('pause keeps pos and seqs; play after it bumps applySeq only', () => {
    const s = useChapterStore.getState();
    s.start('mars');
    s.pause();
    expect(useChapterStore.getState()).toMatchObject({ playing: false, pos: { chapterId: 'overview', beatIndex: 0 }, applySeq: 1, beatSeq: 1 });
    useChapterStore.getState().play();
    expect(useChapterStore.getState()).toMatchObject({ playing: true, applySeq: 2, beatSeq: 1 });
  });

  it('play after finish goes back to Overview and bumps beatSeq', () => {
    const s = useChapterStore.getState();
    s.start('mars', 'fields');
    s.finish();
    expect(useChapterStore.getState()).toMatchObject({ playing: false, finished: true });
    useChapterStore.getState().play();
    expect(useChapterStore.getState()).toMatchObject({ playing: true, finished: false, pos: { chapterId: 'overview', beatIndex: 0 }, beatSeq: 2 });
  });

  it('goTo keeps playing as it was and bumps both seqs', () => {
    useChapterStore.getState().open('mars', 'overview');
    useChapterStore.getState().goTo({ chapterId: 'surface', beatIndex: 2 });
    expect(useChapterStore.getState()).toMatchObject({ playing: false, finished: false, pos: { chapterId: 'surface', beatIndex: 2 }, applySeq: 2, beatSeq: 2 });
    useChapterStore.getState().play();
    useChapterStore.getState().goTo({ chapterId: 'interior', beatIndex: 0 });
    expect(useChapterStore.getState().playing).toBe(true);
  });

  it('toggle flips playing', () => {
    useChapterStore.getState().start('mars');
    useChapterStore.getState().toggle();
    expect(useChapterStore.getState().playing).toBe(false);
    useChapterStore.getState().toggle();
    expect(useChapterStore.getState().playing).toBe(true);
  });

  it('play with no session leaves playing false', () => {
    useChapterStore.getState().play();
    expect(useChapterStore.getState()).toMatchObject({ playing: false, bodyId: null });
  });

  it('ignores a late position or finish after the session stops', () => {
    const s = useChapterStore.getState();
    s.goTo({ chapterId: 'fields', beatIndex: 0 });
    s.finish();
    expect(useChapterStore.getState()).toMatchObject({ pos: null, applySeq: s.applySeq, beatSeq: s.beatSeq, finished: false });
  });

  it('chapterPlayingFor is true only for the playing body', () => {
    useChapterStore.getState().start('mars');
    expect(chapterPlayingFor('mars')).toBe(true);
    expect(chapterPlayingFor('venus')).toBe(false);
    useChapterStore.getState().pause();
    expect(chapterPlayingFor('mars')).toBe(false);
  });

  it('startChapters enters Explore and plays; leaving Explore stops', () => {
    startChapters('mars');
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'mars' });
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'mars', playing: true });
    useExploreStore.getState().leave();
    expect(useChapterStore.getState()).toMatchObject({ bodyId: null, pos: null, playing: false });
  });

  it('choosing another body stops the chapters', () => {
    startChapters('mars');
    useSelectionStore.getState().select('venus');
    expect(useChapterStore.getState().bodyId).toBeNull();
    expect(useExploreStore.getState().active).toBe(false);
  });
});
