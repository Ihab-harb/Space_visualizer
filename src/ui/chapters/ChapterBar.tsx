import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import { StylizedTag } from '../StylizedTag';
import type { BodyDetails } from '../../core/details/schema';
import { useChapterStore } from '../../state/chapterStore';
import { useExploreStore } from '../../state/exploreStore';
import { citationModel } from '../citations';
import { CiteTargetContext, type CiteTarget } from '../explore/CompositionChart';
import { SourcesList, sourceTitle } from '../explore/SourcesList';
import { useNarrowViewport } from '../explore/narrowViewport';
import { Caption } from './Caption';
import { stepBeat } from './chapterModel';
import type { ChapterPlayer } from './useChapterPlayer';

/** Prefix of the bar's source items: the target of every `[n]` in the caption. */
export const CHAPTER_SOURCE = 'chapter-source-';

const NO_NUMBERS: ReadonlyMap<string, number> = new Map();

/**
 * The beat's progress line. Its start offset is read once, when it is shown: after that the paused or running CSS animation
 * keeps its own time, so a resume (when the player reports the time already played) does not move it on a second time.
 */
function Progress({ durationS, elapsedS, playing }: { durationS: number; elapsedS: number; playing: boolean }) {
  const [startS] = useState(elapsedS);
  const style: CSSProperties = { animationDuration: `${durationS}s`, animationDelay: `-${startS}s`, animationPlayState: playing ? 'running' : 'paused' };
  return <span className="chapter-bar__progress" aria-hidden="true" style={style} />;
}

/**
 * The chapter bar (spec §5, §6). Idle: one "Play chapters" button. In a session: the caption, the controls, the chapter list
 * (a count on phones), a progress hairline for the current beat and the sources of the caption.
 */
export function ChapterBar({ catalog, body, details, unavailable, player }: { catalog: Catalog; body: Body; details: BodyDetails | null; unavailable: boolean; player: ChapterPlayer }) {
  const narrow = useNarrowViewport();
  const beatSeq = useChapterStore((s) => s.beatSeq);
  const ref = useRef<HTMLElement>(null);
  const { active, chapters, pos, beat, playing, finished } = player;

  // Publish the bar's height (and the space under it) so the missions panel can sit above it. The bar also moves without
  // changing size when the stack under it changes (the strip goes while playing), so its parent and the window are watched too.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const { setChapterInsetBottom } = useExploreStore.getState();
    const publish = () => {
      const height = window.innerHeight - el.getBoundingClientRect().top;
      root.setProperty('--chapter-bar-height', `${Math.ceil(height)}px`);
      setChapterInsetBottom(active ? height / window.innerHeight : 0);
    };
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(el);
    if (el.parentElement) observer?.observe(el.parentElement);
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      root.removeProperty('--chapter-bar-height');
      setChapterInsetBottom(0);
    };
  }, [active]);

  const numbers = useMemo(() => (details ? citationModel(catalog, body, details).numbers : NO_NUMBERS), [catalog, body, details]);
  const citeTarget = useMemo<CiteTarget>(
    () => ({
      prefix: CHAPTER_SOURCE,
      title: (id) => sourceTitle(catalog, id),
      follow: (id) => {
        useChapterStore.getState().pause();
        document.getElementById(`${CHAPTER_SOURCE}${id}`)?.focus();
      },
    }),
    [catalog],
  );

  if (!active) {
    return (
      <section ref={ref} className="chapter-bar chapter-bar--idle glass" aria-label="Chapters" data-chapter-control data-explore-reserved="chapters">
        <StylizedTag body={body} />
        <button
          type="button"
          className="chapter-bar__play"
          aria-keyshortcuts="C"
          title="Play chapters (key C)"
          aria-disabled={unavailable ? 'true' : undefined}
          onClick={() => {
            if (!unavailable) useChapterStore.getState().start(body.id);
          }}
        >
          Play chapters
        </button>
      </section>
    );
  }

  const store = useChapterStore.getState();
  const ready = details !== null && beat !== null && pos !== null;
  const prev = pos ? stepBeat(chapters, pos, -1) : null;
  const next = pos ? stepBeat(chapters, pos, 1) : null;
  const current = chapters.findIndex((c) => c.id === pos?.chapterId);
  const sourceIds = beat ? [...new Set(beat.caption.flatMap((p) => (p.kind === 'text' ? [] : [p.sourceId])))] : [];
  const playLabel = finished ? 'Replay' : playing ? 'Pause' : 'Play';

  return (
    <section ref={ref} className="chapter-bar glass" aria-label="Chapters" data-chapter-control data-explore-reserved="chapters">
      <CiteTargetContext.Provider value={citeTarget}>
        <p className="chapter-bar__caption" aria-live="polite">
          {ready ? <Caption parts={beat.caption} numbers={numbers} /> : 'Loading chapters…'}
        </p>
        {ready && !finished && <Progress key={beatSeq} durationS={player.durationS} elapsedS={player.elapsedS} playing={playing} />}
        <div className="chapter-bar__controls">
          <StylizedTag body={body} />
          <button type="button" className="chapter-bar__step" disabled={!prev} onClick={() => prev && store.goTo(prev)}>
            Previous beat
          </button>
          <button type="button" className="chapter-bar__step" disabled={!next} onClick={() => next && store.goTo(next)}>
            Next beat
          </button>
          <button type="button" className="chapter-bar__play" aria-keyshortcuts="C" title={`${playLabel} (key C)`} disabled={!ready} onClick={() => store.toggle()}>
            {playLabel}
          </button>
          {narrow ? (
            ready && current >= 0 && (
              <span className="chapter-bar__where num">
                {current + 1} / {chapters.length} · {chapters[current]!.title}
              </span>
            )
          ) : (
            <ol className="chapter-bar__chapters" aria-label="Chapter list">
              {chapters.map((c, i) => (
                <li key={c.id}>
                  <button type="button" aria-current={i === current ? 'step' : undefined} onClick={() => store.goTo({ chapterId: c.id, beatIndex: 0 })}>
                    {c.title}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <button type="button" className="chapter-bar__close explore-icon-button" aria-label="Close chapters" title="Close chapters" onClick={() => store.stop()}>
            ✕
          </button>
        </div>
        <SourcesList catalog={catalog} numbers={numbers} ids={sourceIds} idPrefix={CHAPTER_SOURCE} className="chapter-bar__sources" />
      </CiteTargetContext.Provider>
    </section>
  );
}
