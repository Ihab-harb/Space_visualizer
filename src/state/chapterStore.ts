import { create } from 'zustand';
import type { ChapterId, ChapterPos } from '../ui/chapters/chapterModel';
import { useExploreStore } from './exploreStore';

interface ChapterState {
  bodyId: string | null;
  pos: ChapterPos | null;
  playing: boolean;
  finished: boolean;
  /** Bumped when the current beat must be applied (again): start, play, goTo. */
  applySeq: number;
  /** Bumped when the position jumped (start, goTo, replay), so the player re-plans the beat. */
  beatSeq: number;
  start(bodyId: string, chapterId?: ChapterId): void;
  open(bodyId: string, chapterId: ChapterId): void;
  play(): void;
  pause(): void;
  toggle(): void;
  goTo(pos: ChapterPos): void;
  finish(): void;
  stop(): void;
}

const IDLE = { bodyId: null, pos: null, playing: false, finished: false };

export const useChapterStore = create<ChapterState>()((set, get) => ({
  ...IDLE,
  applySeq: 0,
  beatSeq: 0,
  start: (bodyId, chapterId) =>
    set((s) => ({ bodyId, pos: { chapterId: chapterId ?? 'overview', beatIndex: 0 }, playing: true, finished: false, applySeq: s.applySeq + 1, beatSeq: s.beatSeq + 1 })),
  open: (bodyId, chapterId) =>
    set((s) => ({ bodyId, pos: { chapterId, beatIndex: 0 }, playing: false, finished: false, applySeq: s.applySeq + 1, beatSeq: s.beatSeq + 1 })),
  play: () =>
    set((s) => {
      if (s.bodyId === null) return {};
      return {
        ...(s.finished ? { pos: { chapterId: 'overview' as ChapterId, beatIndex: 0 }, beatSeq: s.beatSeq + 1 } : {}),
        playing: true,
        finished: false,
        applySeq: s.applySeq + 1,
      };
    }),
  pause: () => set({ playing: false }),
  toggle: () => (get().playing ? get().pause() : get().play()),
  goTo: (pos) => set((s) => s.bodyId === null ? s : { pos, finished: false, applySeq: s.applySeq + 1, beatSeq: s.beatSeq + 1 }),
  finish: () => set((s) => s.bodyId === null ? s : { playing: false, finished: true }),
  stop: () => set({ ...IDLE }),
}));

/** True while the chapters play on this body (read with getState, for the camera). */
export function chapterPlayingFor(bodyId: string): boolean {
  const s = useChapterStore.getState();
  return s.bodyId === bodyId && s.playing;
}

/** Enter Explore on the body and play its chapters from the start. */
export function startChapters(bodyId: string): void {
  if (!useExploreStore.getState().enter(bodyId)) return;
  useChapterStore.getState().start(bodyId);
}

// One place: a session ends when Explore ends or moves to another body.
useExploreStore.subscribe((e) => {
  const c = useChapterStore.getState();
  if (c.bodyId !== null && (!e.active || e.bodyId !== c.bodyId)) c.stop();
});
