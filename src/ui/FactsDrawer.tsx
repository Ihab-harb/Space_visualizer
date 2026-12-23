import { isCraft } from '../state/spacecraftStore';
import { useEffect, useRef } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import { FACT_DEFS, FACT_KEYS, type FactGroup } from '../core/catalog/facts';
import type { BodyCategory } from '../core/catalog/schema';
import { useSelectionStore } from '../state/selectionStore';
import { readyDetails, useBodyDetails } from '../state/detailsStore';
import { prefersReducedMotion } from '../state/reducedMotion';
import { useViewStore } from '../state/viewStore';
import { useExhibitStore } from '../state/exhibitStore';
import { useUiStore } from '../state/uiStore';
import { accuracyLines } from './accuracy';
import { ShapeButton } from './MissionShape';
import { DetailsSections } from './DetailsSections';
import { citationModel } from './citations';
import { formatDistanceKm, formatFact, formatLightTime } from './format';
import { EXHIBIT_PLACEHOLDER, exhibitLines, exhibitListState, illustrativeNotes, imageryLines } from './imagery';
import { liveStats, outOfRangeNote } from './liveStats';
import { useThrottledJd } from './useThrottledJd';

const CATEGORY_LABELS: Record<BodyCategory, string> = {
  star: 'Star', planet: 'Planet', 'dwarf-planet': 'Dwarf planet', moon: 'Moon', asteroid: 'Asteroid', comet: 'Comet', spacecraft: 'Spacecraft',
};
const GROUP_TITLES: Record<FactGroup, string> = { physical: 'Physical characteristics', orbit: 'Orbit' };

export function FactsDrawer({ catalog }: { catalog: Catalog }) {
  const selectedId = useSelectionStore((s) => s.selectedId);
  const open = useUiStore((s) => s.drawerOpen);
  const setOpen = useUiStore((s) => s.setDrawerOpen);
  const venusRadar = useViewStore((s) => s.venusRadar);
  const style = useViewStore((s) => s.style);
  const exhibit = useExhibitStore(s => selectedId ? s.entries[selectedId] : undefined);
  const setVenusRadar = useViewStore((s) => s.setVenusRadar);
  const focusSource = useUiStore((s) => s.focusSource);
  const clearFocusSource = useUiStore((s) => s.clearFocusSource);
  const ref = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const clearHighlight = useRef<(() => void) | null>(null);
  const visible = open && selectedId !== null;
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (visible === wasVisible.current) return;
    wasVisible.current = visible;
    const active = document.activeElement;
    if (visible) {
      opener.current = active;
      if (!focusSource) heading.current?.focus({ preventScroll: true });
    } else {
      // Opening another control can close the drawer. Keep focus there when it has already moved.
      const needsFocus = !active || active === document.body || ref.current?.contains(active);
      if (needsFocus && opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [visible, focusSource]);

  // A consumed source request clears immediately. Its highlight lasts until the timeout, close or body change.
  useEffect(() => () => clearHighlight.current?.(), [open, selectedId]);
  useEffect(() => {
    if (!open || !focusSource) return;
    // jsdom has no CSS.escape; source ids are kebab-case so the raw id is safe there.
    const id = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(focusSource) : focusSource;
    const el = ref.current?.querySelector<HTMLElement>(`#source-${id}`);
    if (el) {
      clearHighlight.current?.();
      el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      el.classList.add('is-highlighted');
      const finish = () => {
        el.classList.remove('is-highlighted');
        clearHighlight.current = null;
      };
      const timer = window.setTimeout(finish, 1500);
      clearHighlight.current = () => {
        window.clearTimeout(timer);
        finish();
      };
    }
    clearFocusSource();
  }, [open, focusSource, clearFocusSource]);
  const jdTdb = useThrottledJd();
  const body = selectedId ? catalog.bodyById.get(selectedId) : undefined;
  const detailsEntry = useBodyDetails(isCraft(body) ? undefined : body?.id);
  // A spacecraft tells its whole story in the header card.
  if (!body || isCraft(body)) return null;

  const { order, numbers } = citationModel(catalog, body, readyDetails(detailsEntry));
  const cite = (sourceId: string) => (
    <sup className="cite">
      <a href={`#source-${sourceId}`} aria-label={`Source ${numbers.get(sourceId)}`}>
        [{numbers.get(sourceId)}]
      </a>
    </sup>
  );
  const parent = body.parentId ? catalog.bodyById.get(body.parentId) : undefined;
  const shape = body.shape.model;
  const shapeSource = shape && catalog.sources.get(shape.sourceId);
  const maps = shape?.mapsSourceId ? catalog.sources.get(shape.mapsSourceId) : undefined;
  const modelState = exhibitListState(body, style, exhibit);
  const live = liveStats(catalog, body, jdTdb);
  const liveSource = live.sourceId;

  return (
    <aside ref={ref} className={open ? 'glass drawer is-open' : 'glass drawer'} aria-label="Body information" aria-hidden={!open} inert={!open} role="complementary">
      <header className="info-panel__header">
        <div>
          <h2 ref={heading} tabIndex={-1}>{body.name}</h2>
          <p className="info-panel__kind">
            {CATEGORY_LABELS[body.category]}
            {parent ? ` · orbits the ${parent.name}` : ''}
          </p>
        </div>
        <button type="button" aria-label="Close facts" onClick={() => setOpen(false)}>
          ×
        </button>
      </header>

      {open && shape && shapeSource && (
        <div className="shape-launch">
          <span>{shape.instrument}{cite(shape.sourceId)}</span>
          <ShapeButton key={body.id} name={body.name} model={shape} source={shapeSource} maps={maps} />
        </div>
      )}

      {body.description && (
        <blockquote className="info-panel__description">
          {body.description.text}
          {cite(body.description.sourceId)}
        </blockquote>
      )}

      {(['physical', 'orbit'] as const).map((group) => {
        const keys = FACT_KEYS.filter((k) => FACT_DEFS[k].group === group && body.facts[k] !== undefined);
        if (keys.length === 0) return null;
        return (
          <section key={group}>
            <h3>{GROUP_TITLES[group]}</h3>
            <dl className="facts">
              {keys.map((key) => {
                const fact = body.facts[key]!;
                return (
                  <div className="facts__row" key={key}>
                    <dt>{FACT_DEFS[key].label}</dt>
                    <dd>
                      {formatFact(FACT_DEFS[key], fact.value)}
                      {cite(fact.sourceId)}
                      {fact.conversionSourceId && cite(fact.conversionSourceId)}
                      {fact.note && <span className="facts__note">{fact.note}</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}

      {!live.inRange && (
        <section>
          <h3>At the simulation time</h3>
          <p className="facts__note">{outOfRangeNote(body)}</p>
        </section>
      )}

      {liveSource && (live.fromSunKm !== null || live.fromEarthKm !== null) && (
        <section>
          <h3>At the simulation time</h3>
          <dl className="facts">
            {live.fromSunKm !== null && (
              <div className="facts__row">
                <dt>Distance from the Sun</dt>
                <dd>
                  {formatDistanceKm(live.fromSunKm)}
                  {cite(liveSource)}
                </dd>
              </div>
            )}
            {live.fromEarthKm !== null && (
              <>
                <div className="facts__row">
                  <dt>Distance from Earth</dt>
                  <dd>
                    {formatDistanceKm(live.fromEarthKm)}
                    {cite(liveSource)}
                  </dd>
                </div>
                <div className="facts__row">
                  <dt>Light travel time from Earth</dt>
                  <dd>
                    {formatLightTime(live.lightTimeS ?? 0)}
                    {cite(liveSource)}
                    <span className="facts__note">Distance ÷ speed of light (299,792.458 km/s, exact SI value).</span>
                  </dd>
                </div>
              </>
            )}
          </dl>
        </section>
      )}

      <section>
        <h3>Position accuracy</h3>
        <ul className="info-panel__accuracy">
          {accuracyLines(body, catalog).map((line) => (
            <li key={line.text}>
              {line.text}
              {line.sourceIds.map((id) => (
                <span key={id}>{cite(id)}</span>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <DetailsSections body={body} entry={detailsEntry} cite={cite} />

      <section>
        <h3>Imagery</h3>
        {maps && (
          <p>
            <a href={maps.url} target="_blank" rel="noreferrer">{maps.title} ↗</a>{cite(maps.id)}
          </p>
        )}
        {imageryLines(body).length > 0 && (
          <ul className="info-panel__imagery">
            {imageryLines(body).map((l) => (
              <li key={l.label}>
                <strong>{l.label}</strong>
                {l.illustrative && <span className="tag">illustrative</span>}
                {cite(l.sourceId)}
                {l.derivation && <span className="info-panel__derivation"> — {l.derivation}</span>}
              </li>
            ))}
          </ul>
        )}
        <h4 id="exhibit-model-heading">Exhibit model (stylized)</h4>
        {modelState === 'lines' ? (
          <ul className="info-panel__imagery" aria-labelledby="exhibit-model-heading">
            {exhibitLines(body).map(line => (
              <li key={line.label}>
                <strong>{line.label}</strong>
                <span className="tag">stylized</span>
                {line.illustrative && <span className="tag">illustrative</span>}
                {line.sourceId && cite(line.sourceId)}
                <span className="info-panel__derivation"> — {line.derivation}</span>
              </li>
            ))}
          </ul>
        ) : <>
          {modelState === 'none' && <p>No stylized model</p>}
          {style === 'exhibit' && <p>{EXHIBIT_PLACEHOLDER[modelState]}</p>}
        </>}
        {style === 'realistic' && body.imagery?.radar && (
          <label className="toggle">
            <input type="checkbox" checked={venusRadar} onChange={(e) => setVenusRadar(e.target.checked)} />
            Show Magellan radar (surface under the clouds)
          </label>
        )}
        {illustrativeNotes(body, { venusRadar, style, modelState, ...(parent ? { parent } : {}) }).map((note) => (
          <p key={note} className="info-panel__note">
            {note}
          </p>
        ))}
      </section>

      <section>
        <h3>Sources</h3>
        <ol className="sources">
          {order.map((id) => {
            const source = catalog.sources.get(id);
            if (!source) return null;
            return (
              <li key={id} id={`source-${id}`}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>{' '}
                — {source.publisher}. Retrieved {source.retrievedAt}.
              </li>
            );
          })}
        </ol>
      </section>
    </aside>
  );
}
