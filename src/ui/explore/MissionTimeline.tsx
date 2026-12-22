import { useEffect, useId, useMemo, useRef, type CSSProperties } from 'react';
import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import type { BodyDetails } from '../../core/details/schema';
import { isCraft, showMoment } from '../../state/spacecraftStore';
import { useExploreStore } from '../../state/exploreStore';
import { prefersReducedMotion } from '../../state/reducedMotion';
import { citationModel } from '../citations';
import { Cite, CiteTargetContext, type CiteTarget } from './CompositionChart';
import { missionTypeText } from '../chapters/chapterModel';
import { missionTimeline } from './timelineLayout';
import { SourcesList, sourceTitle } from './SourcesList';

/** Prefix of the panel's source items: the target of every `[n]` inside it. */
export const MISSIONS_SOURCE = 'missions-source-';

const pct = (f: number) => `${(f * 100).toFixed(3)}%`;

/**
 * Every mission to a body on one time axis (spec §7), slid up like the chart (a bottom sheet on phones), with the sources
 * the rows cite. The highlighted mission (set by the chapter player) is marked. With `autoFocus`, focus goes to ✕.
 */
export function MissionTimeline({ catalog, body, details, autoFocus, onClose }: { catalog: Catalog; body: Body; details: BodyDetails; autoFocus: boolean; onClose: () => void }) {
  const highlighted = useExploreStore((s) => s.highlightedMissionId);
  const close = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { numbers } = citationModel(catalog, body, details);
  // The present, for open-ended missions: presentation only.
  const layout = useMemo(() => missionTimeline(details.missions, new Date().getUTCFullYear()), [details.missions]);
  const sourceIds = [...new Set(details.missions.map((m) => m.sourceId))];
  const citeTarget = useMemo<CiteTarget>(
    () => ({
      prefix: MISSIONS_SOURCE,
      title: (id) => sourceTitle(catalog, id),
      follow: (id) => document.getElementById(`${MISSIONS_SOURCE}${id}`)?.focus(),
    }),
    [catalog],
  );
  /** The spacecraft the app can show, and the moment of its mission that belongs to this body. */
  const flight = (missionId: string) => {
    const craft = catalog.bodyById.get(missionId === 'cassini-huygens' ? 'cassini' : missionId);
    if (!isCraft(craft)) return null;
    const { moments } = craft.mission;
    const moment = moments.find(m => m.id !== 'launch' && m.bodyId === body.id) ?? moments.find(m => m.id !== 'launch' && m.bodyId === body.parentId) ?? moments[0]!;
    return { craft, moment };
  };
  const seeIt = (craftId: string, momentId: string) => {
    useExploreStore.getState().leave();
    void showMoment(craftId, momentId);
  };
  const rows = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!highlighted) return;
    const row = Array.from(rows.current?.querySelectorAll<HTMLElement>('li[data-mission]') ?? []).find((el) => el.dataset.mission === highlighted);
    row?.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [highlighted]);
  useEffect(() => {
    if (autoFocus) close.current?.focus();
  }, [autoFocus]);
  return (
    <CiteTargetContext.Provider value={citeTarget}>
      <section className="explore-missions glass" role="dialog" aria-labelledby={titleId} data-explore-reserved="missions">
        <div className="explore-chart__head">
          <p id={titleId} className="explore-kicker">
            Missions
          </p>
          <button ref={close} type="button" className="explore-icon-button" aria-label="Close missions" title="Close missions (Esc)" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="explore-missions__body">
          {layout && (
            <div className="explore-missions__plot">
              <div className="explore-missions__axis" aria-hidden="true">
                {layout.ticks.map((t) => (
                  <span key={t.year} className="explore-missions__tick num" style={{ left: pct(t.at) } as CSSProperties}>
                    {t.year}
                  </span>
                ))}
              </div>
              <div className="explore-missions__grid" aria-hidden="true">
                {layout.ticks.map((t) => (
                  <span key={t.year} className="explore-missions__line" style={{ left: pct(t.at) } as CSSProperties} />
                ))}
              </div>
              <ol ref={rows} className="explore-missions__rows" aria-label="Missions">
                {layout.rows.map(({ mission, start, arrival, end, open }) => { const seen = flight(mission.id); return (
                  <li key={mission.id} data-mission={mission.id} className="explore-missions__row" aria-current={highlighted === mission.id ? 'true' : undefined}>
                    <div className="explore-missions__line1">
                      <strong>{mission.name}</strong>
                      <span className="explore-missions__agency">{mission.agency}</span>
                      <span className="tag">{missionTypeText(mission.type)}</span>
                      <span className={`tag tag--${mission.outcome}`}>{mission.outcome}</span>
                      {seen && <button type="button" className="explore-missions__see" title={`${seen.craft.name}: ${seen.moment.label}`} aria-label={`See ${seen.craft.name}: ${seen.moment.label}`} onClick={() => seeIt(seen.craft.id, seen.moment.id)}>See it</button>}
                    </div>
                    <div className="explore-missions__line2 num">
                      Launched {mission.launchDate}
                      {mission.arrivalDate && ` · arrived ${mission.arrivalDate}`}
                      <Cite sourceId={mission.sourceId} numbers={numbers} />
                    </div>
                    <div className="explore-missions__track" aria-hidden="true">
                      <span className={open ? 'explore-missions__bar is-open' : 'explore-missions__bar'} style={{ left: pct(start), width: pct(Math.max(end - start, 0)) } as CSSProperties} />
                      {arrival !== null && <span className="explore-missions__arrival" style={{ left: pct(arrival) } as CSSProperties} />}
                      <span className="explore-missions__launch" style={{ left: pct(start) } as CSSProperties} />
                    </div>
                  </li>
                ); })}
              </ol>
            </div>
          )}
          <SourcesList catalog={catalog} numbers={numbers} ids={sourceIds} idPrefix={MISSIONS_SOURCE} className="explore-sources" />
        </div>
      </section>
    </CiteTargetContext.Provider>
  );
}
