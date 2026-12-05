import { useEffect, useMemo, useRef } from 'react';
import { useChapterStore } from '../../state/chapterStore';
import { useExploreStore } from '../../state/exploreStore';
import { useViewStore } from '../../state/viewStore';
import { beatAt, beatDurationS, normalisePos, stagedBeatScene, stepBeat, type Beat, type BeatScene, type Chapter, type ChapterPos } from './chapterModel';

/** Put Explore into the beat's scene, in a fixed order. */
export function applyBeatScene(scene: BeatScene): void {
  const ex = useExploreStore.getState();
  ex.toggleChart(false);
  ex.toggleFeatureList(false);
  if (useExploreStore.getState().view !== scene.view) useExploreStore.getState().setView(scene.view);
  if (scene.featureId !== null) useExploreStore.getState().selectFeature(scene.featureId);
  else if (useExploreStore.getState().selectedFeatureId !== null) useExploreStore.getState().selectFeature(null);
  useExploreStore.getState().selectLayer(scene.layerId);
  useExploreStore.getState().showMissions(scene.missionsOpen, scene.missionId);
}

export interface ChapterPlayer {
  active: boolean;
  chapters: readonly Chapter[];
  pos: ChapterPos | null;
  beat: Beat | null;
  durationS: number;
  elapsedS: number;
  playing: boolean;
  finished: boolean;
}

const NONE: readonly Chapter[] = [];

/** Plays the chapters of one body: applies each beat, times it, steps on. `chapters` is null while the details load. */
export function useChapterPlayer(bodyId: string, chapters: readonly Chapter[] | null): ChapterPlayer {
  const s = useChapterStore();
  const style = useViewStore(s => s.style);
  const active = s.bodyId === bodyId;
  const ready = active && chapters !== null && chapters.length > 0;
  const list = chapters ?? NONE;
  const pos = active ? s.pos : null;
  const beat = ready && pos ? beatAt(list, pos) : null;

  // Beat length, fixed for each beatSeq (a resume must not change it).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const durationS = useMemo(() => {
    if (!ready || !pos || !beat) return 0;
    const prev = stepBeat(list, pos, -1);
    const prevBeat = prev ? beatAt(list, prev) : null;
    const prevView = prev && prevBeat ? stagedBeatScene(prevBeat.scene, prev.chapterId, style).view : useExploreStore.getState().view;
    return beatDurationS(beat, stagedBeatScene(beat.scene, pos.chapterId, style).view !== prevView);
  }, [ready, bodyId, s.beatSeq, beat === null]);

  const clock = useRef({ key: '', elapsedMs: 0, resumeAt: 0 });
  const applied = useRef({ key: '', style });

  // Make the position valid; end the session when the body has no chapters.
  useEffect(() => {
    if (!active || chapters === null) return;
    if (chapters.length === 0) { useChapterStore.getState().stop(); return; }
    const fixed = normalisePos(chapters, s.pos);
    if (fixed && s.pos && (fixed.chapterId !== s.pos.chapterId || fixed.beatIndex !== s.pos.beatIndex)) useChapterStore.getState().goTo(fixed);
  }, [active, chapters, s.pos]);

  // A paused session leaves the view the reader chose in place until playback resumes.
  useEffect(() => {
    if (!ready || !pos || !beat) return;
    const key = `${bodyId}:${s.applySeq}`;
    if (applied.current.key === key && (!s.playing || applied.current.style === style)) return;
    applied.current = { key, style };
    applyBeatScene(stagedBeatScene(beat.scene, pos.chapterId, style));
  }, [ready, bodyId, s.applySeq, s.playing, pos, beat, style]);

  // One timer for the time left in the beat; elapsed time builds up across pauses.
  const running = ready && s.playing && beat !== null;
  useEffect(() => {
    if (!running) return;
    const c = clock.current;
    const key = `${bodyId}:${s.beatSeq}`;
    if (c.key !== key) { c.key = key; c.elapsedMs = 0; }
    c.resumeAt = Date.now();
    const seq = s.beatSeq;
    const timer = setTimeout(() => {
      const st = useChapterStore.getState();
      if (st.bodyId !== bodyId || !st.playing || st.beatSeq !== seq || !st.pos) return;
      const next = stepBeat(list, st.pos, 1);
      if (next) st.goTo(next); else st.finish();
    }, Math.max(0, durationS * 1000 - c.elapsedMs));
    return () => {
      clearTimeout(timer);
      c.elapsedMs += Date.now() - c.resumeAt;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, bodyId, s.beatSeq, durationS]);

  return {
    active,
    chapters: list,
    pos,
    beat,
    durationS,
    elapsedS: clock.current.key === `${bodyId}:${s.beatSeq}` ? clock.current.elapsedMs / 1000 : 0,
    playing: active && s.playing,
    finished: active && s.finished,
  };
}
