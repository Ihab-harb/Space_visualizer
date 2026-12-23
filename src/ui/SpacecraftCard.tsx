import { useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import { formatDay } from '../core/time/format';
import { tdbToUtc } from '../core/time/timescales';
import { showCloseUp, showCraft, showMoment, useSpacecraft, type Craft } from '../state/spacecraftStore';
import { useSelectionStore } from '../state/selectionStore';
import { craftAccuracy, craftFacts, missionDates } from './craftFacts';
import { useThrottledJd } from './useThrottledJd';

/** What the header shows for a spacecraft: where it is, its moments, and how well its path is known. */
export function SpacecraftCard({ catalog, body }: { catalog: Catalog; body: Craft }) {
  const status = useSpacecraft(s => s.status[body.id]);
  const load = useSpacecraft(s => s.load);
  const modelStatus = useSpacecraft(s => s.models[body.id]);
  const select = useSelectionStore(s => s.select);
  const jdTdb = useThrottledJd();
  /** Phones show less until asked, so that the card does not cover the spacecraft. */
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  const expanded = expandedFor === body.id;
  const { chips, away, predicted } = craftFacts(catalog, body, jdTdb);
  const { mission, orbit, description } = body;
  // The last moment that has passed. A second of slack covers the rounding of the date on the way there and back.
  const current = mission.moments.filter(m => m.jdTdb <= jdTdb + 1 / 86400).at(-1);
  const sources = [...new Set([orbit.table.sourceId, ...(description ? [description.sourceId] : []), ...mission.moments.map(m => m.sourceId), ...mission.notes.flatMap(n => n.sourceIds),
    ...(mission.model ? [mission.model.sourceId, mission.model.sizeSourceId, ...(mission.model.released ? [mission.model.released.sourceId] : [])] : [])])]
    .flatMap(id => catalog.sources.get(id) ?? []);
  return <>
    <p className="header__subtitle">Spacecraft · {missionDates(body)}{predicted && ' · Predicted path'}</p>
    <h1 key={body.id} className="header__headline" data-object>{body.name}</h1>
    {status === 'loading' && <p role="status">Loading the path…</p>}
    {status === 'error' && <p role="alert">Could not load the path. <button type="button" onClick={() => void load(body.id)}>Retry</button></p>}
    {modelStatus === 'loading' && <p role="status">Loading the 3D model…</p>}
    {modelStatus === 'error' && <p role="alert">Could not load the 3D model. <button type="button" onClick={() => useSpacecraft.getState().reportModel(body.id, undefined)}>Retry</button></p>}
    {away && <p className="spacecraft-card__away">{away} Choose a moment to go there.</p>}
    {chips.length > 0 && <ul className="chips">
      {chips.map(([label, value]) => <li className="chip" key={label}><span className="chip__label">{label}</span><span className="num">{value}</span></li>)}
    </ul>}
    <ol className="moments" aria-label="Moments of the mission">
      {mission.moments.map(m => <li key={m.id}>
        <button type="button" aria-current={m === current && !away ? 'step' : undefined} onClick={() => void showMoment(body.id, m.id)}>
          <span className="num">{formatDay(tdbToUtc(m.jdTdb))}</span> {m.label}
        </button>
      </li>)}
    </ol>
    <div id="spacecraft-card" className={expanded ? 'object-card is-expanded' : 'object-card'}>
      {description && <p>{description.text}</p>}
      {mission.notes.map(n => <p key={n.text}>{n.text}</p>)}
      {craftAccuracy(body).map(text => <p key={text}>{text}</p>)}
      <p>Sources: {sources.map((s, i) => <span key={s.id}>{i > 0 && ', '}<a href={s.url} title={s.publisher} target="_blank" rel="noreferrer">{s.title}</a></span>)}</p>
    </div>
    <button type="button" className="header__narrative-toggle" aria-expanded={expanded} aria-controls="spacecraft-card" onClick={() => setExpandedFor(expanded ? null : body.id)}>
      {expanded ? 'Show less' : 'Show more'}
    </button>
    <div className="header__actions">
      <button type="button" disabled={chips.length === 0} onClick={() => showCraft(body.id)}>Centre view</button>
      {mission.model && <button type="button" disabled={chips.length === 0} onClick={() => void showCloseUp(body.id)}>Close-up</button>}
      <button type="button" aria-label="Deselect" onClick={() => select(null)}>×</button>
    </div>
  </>;
}
