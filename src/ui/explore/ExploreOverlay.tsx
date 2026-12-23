import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type CSSProperties } from 'react';
import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import type { BodyDetails } from '../../core/details/schema';
import { drawnForDetails } from '../../scene/interior/useExploreTransition';
import { readyDetails, useBodyDetails, useDetailsStore } from '../../state/detailsStore';
import { useExhibitStore } from '../../state/exhibitStore';
import { tabOf, useExploreStore, type ExploreTab } from '../../state/exploreStore';
import { useRadarShown, useViewStore } from '../../state/viewStore';
import { StylizedTag } from '../StylizedTag';
import { FEATURE_LIGHT_LABEL, useFeatureLightStore } from '../../state/featureLightStore';
import { useChapterStore } from '../../state/chapterStore';
import { ChapterBar } from '../chapters/ChapterBar';
import { buildChapters } from '../chapters/chapterModel';
import { useChapterInterrupt } from '../chapters/useChapterInterrupt';
import { useChapterPlayer } from '../chapters/useChapterPlayer';
import { citationModel } from '../citations';
import { radarShown } from '../imagery';
import { interiorNotes, layerLabelText } from '../interiorText';
import { CompositionChart, Cite, CiteTargetContext, type CiteTarget } from './CompositionChart';
import { compositionModel, compositionPreview } from './compositionModel';
import { FeatureCard } from './FeatureCard';
import { ExhibitPlaque } from './ExhibitPlaque';
import { FieldsCard } from './FieldsCard';
import { MissionTimeline } from './MissionTimeline';
import { AURORA_LABEL, FIELD_LINES_LABEL, hasAurora, hasDipole } from './fieldsModel';
import { FeatureList } from './FeatureList';
import { isUnknownFeature } from './featureModel';
import { COLOURS_NOTE_ID, LayerCard } from './LayerCard';
import { useNarrowViewport } from './narrowViewport';
import { SourcesList, sourceTitle } from './SourcesList';

type Choice<T extends string> = { value: T; name: string; key?: string; keys?: string[]; disabled?: boolean };

const TABS: Array<Choice<ExploreTab>> = [
  { value: 'surface', name: 'Surface', key: '1' },
  { value: 'interior', name: 'Interior', key: '2', keys: ['2', '3'] },
  { value: 'fields', name: 'Fields', key: '4' },
];
const EXHIBIT_TABS: Array<Choice<ExploreTab>> = [
  { value: 'surface', name: 'Lab', key: '1' },
  ...TABS.slice(1),
  { value: 'studio', name: 'Studio', key: '5' },
];
const INTERIOR_VIEWS: Array<Choice<'exploded' | 'section'>> = [
  { value: 'exploded', name: 'Exploded', key: '2' },
  { value: 'section', name: 'Half-section', key: '3' },
];

/** A radio group of pill buttons with a roving tabindex and arrow keys; shared by the tabs and the interior sub-switch. */
function PillSwitch<T extends string>({ label, className, reserved, choices, value, onChange }: { label: string; className: string; reserved: string; choices: Array<Choice<T>>; value: T; onChange: (v: T) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    let next = (i + step + choices.length) % choices.length;
    // A disabled choice is skipped.
    for (let n = 0; choices[next]!.disabled && n < choices.length; n++) next = (next + step + choices.length) % choices.length;
    if (choices[next]!.disabled) return;
    onChange(choices[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div className={`${className} glass`} role="radiogroup" aria-label={label} data-explore-reserved={reserved}>
      {choices.map((c, i) => (
        <button
          key={c.value}
          ref={(el) => void (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={value === c.value}
          disabled={c.disabled}
          tabIndex={value === c.value ? 0 : -1}
          {...(c.key ? { title: `${c.name} (${c.keys ? 'keys ' + c.keys.join(', ') : 'key ' + c.key})`, 'aria-keyshortcuts': (c.keys ?? [c.key]).join(' ') } : {})}
          onClick={() => onChange(c.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

/** The section switch shares the shortcut labels and section order with Explore's keyboard controls. */
function SectionSwitch({ choices, disableInterior }: { choices: Array<Choice<ExploreTab>>; disableInterior: boolean }) {
  const view = useExploreStore((s) => s.view);
  const setTab = useExploreStore((s) => s.setTab);
  return <PillSwitch label="Explore section" className="explore-switch" reserved="switch" choices={disableInterior ? choices.map((c) => (c.value === 'interior' ? { ...c, disabled: true } : c)) : choices} value={tabOf(view)} onChange={setTab} />;
}

/** Under the tabs, on Interior only: Exploded · Half-section. */
function InteriorSwitch() {
  const view = useExploreStore((s) => s.view);
  const setView = useExploreStore((s) => s.setView);
  return <PillSwitch label="Interior view" className="explore-subswitch" reserved="subswitch" choices={INTERIOR_VIEWS} value={view === 'section' ? 'section' : 'exploded'} onChange={setView} />;
}

/** Bottom strip: the top two gases (or the cited note, or data availability) and the button that opens the full chart. */
function CompositionStrip({ catalog, body, details, openRef }: { catalog: Catalog; body: Body; details: BodyDetails; openRef: React.RefObject<HTMLButtonElement | null> }) {
  const toggleChart = useExploreStore((s) => s.toggleChart);
  const showMissions = useExploreStore((s) => s.showMissions);
  const model = useMemo(() => compositionModel(body, details), [body, details]);
  const { numbers } = citationModel(catalog, body, details);
  const { parts } = compositionPreview(model, details, body);
  const kind = model ? model.title.split(' · ')[0] : details.atmosphere?.kind === 'exosphere' ? 'Exosphere' : 'Atmosphere';
  const lo = model ? Math.log10(model.ticks[0]!.value) : 0;
  const hi = model ? Math.log10(model.ticks.at(-1)!.value) : 1;
  const more = model ? model.bars.length - 2 : 0;
  let bar = 0;
  return (
    <section className="explore-strip glass" aria-label="Composition" data-explore-reserved="strip">
      <span className="explore-kicker">{kind}</span>
      <span className="explore-strip__preview">
        {parts.map((p, i) => {
          if (!p.sourceId) return p.text.trim() === '·' ? null : <span key={i}>{p.text}</span>;
          const b = model?.bars[bar++];
          const frac = b ? Math.min(1, Math.max(0.04, (b.logValue - lo) / Math.max(hi - lo, 1e-9))) : 0;
          return (
            <span key={i} className={b ? 'explore-strip__gas' : 'explore-strip__note'}>
              {b && (
                <span className="explore-strip__track" aria-hidden="true">
                  <span className="explore-strip__bar" style={{ width: `${frac * 100}%` }} />
                </span>
              )}
              <span className={b ? 'num' : undefined}>{p.text}</span>
              <Cite sourceId={p.sourceId} numbers={numbers} />
            </span>
          );
        })}
      </span>
      {model && (
        <button
          ref={openRef}
          type="button"
          className="explore-strip__open"
          aria-haspopup="dialog"
          onClick={() => {
            showMissions(false);
            toggleChart(true);
          }}
        >
          {more > 0 && <span className="explore-strip__more">+{more} more · </span>}
          Open full chart ›
        </button>
      )}
    </section>
  );
}

/** Prefix of the chart panel's source items: the target of every `[n]` in the strip and the chart while exploring. */
const CHART_SOURCE = 'chart-source-';

/**
 * The full ranked-bar chart, slid up over the strip (a bottom sheet on phones), with the sources its values cite. ✕ or Esc
 * closes it. Opened from a strip citation, focus goes to that source; otherwise to ✕.
 */
function ChartPanel({ catalog, body, details, focusSourceId, plaqueShown }: { catalog: Catalog; body: Body; details: BodyDetails | null; focusSourceId: string | null; plaqueShown: boolean }) {
  const toggleChart = useExploreStore((s) => s.toggleChart);
  const close = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const { numbers } = citationModel(catalog, body, details);
  const model = details ? compositionModel(body, details) : null;
  const parts = details ? compositionPreview(model, details, body).parts : [];
  const reliefReady = useExhibitStore(s => plaqueShown && s.entries[body.id]?.status === 'ready');
  const ids = [...new Set([
    ...(model?.bars.map(b => b.sourceId) ?? []),
    ...(model?.note ? [model.note.sourceId] : []),
    ...parts.flatMap(p => p.sourceId ? [p.sourceId] : []),
    ...(plaqueShown ? [body.shape.sourceId] : []),
    ...(reliefReady && body.exhibit?.elevation ? [body.exhibit.elevation.sourceId] : []),
    ...(focusSourceId ? [focusSourceId] : []),
  ])];
  useEffect(() => {
    const target = focusSourceId ? document.getElementById(`${CHART_SOURCE}${focusSourceId}`) : null;
    (target ?? close.current)?.focus();
  }, [focusSourceId]);
  return (
    <section className="explore-chart glass" role="dialog" aria-labelledby={titleId} data-explore-reserved="chart">
      <div className="explore-chart__head">
        <p id={titleId} className="explore-kicker">
          {details ? 'Composition chart' : 'Sources'}
        </p>
        <button ref={close} type="button" className="explore-icon-button" aria-label="Close chart" title="Close chart (Esc)" onClick={() => toggleChart(false)}>
          ✕
        </button>
      </div>
      <div className="composition-box explore-chart__body">
        <CompositionChart catalog={catalog} body={body} details={details} />
        <SourcesList catalog={catalog} numbers={numbers} ids={ids} idPrefix={CHART_SOURCE} className="explore-sources" />
      </div>
    </section>
  );
}

/** Phone: the layers as a numbered list (matching the numbered dots), opened from the bottom. */
function LayerList({ body, details, drawnIds }: { body: Body; details: BodyDetails; drawnIds: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const selectLayer = useExploreStore((s) => s.selectLayer);
  const layers = details.interior?.layers ?? [];
  if (layers.length === 0) return null;
  return (
    <div className="explore-layers" data-explore-reserved="layers">
      {open && (
        <ol className="explore-layers__list glass" aria-label="Layers">
          {layers.map((layer, i) => {
            const t = layerLabelText(body.id, layer, i === layers.length - 1);
            return (
              <li key={layer.id}>
                <button
                  type="button"
                  onClick={() => {
                    selectLayer(layer.id);
                    setOpen(false);
                  }}
                >
                  <span className="explore-dot__n num" aria-hidden="true">
                    {drawnIds.indexOf(layer.id) + 1 || i + 1}
                  </span>
                  <span className="explore-layers__name">{layer.name}</span>
                  {(t.bound || t.tag) && <span className="explore-layers__detail">{t.bound ?? t.tag}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <button type="button" className="explore-layers__toggle glass" aria-expanded={open} onClick={() => setOpen(!open)}>
        Layers {open ? '▾' : '▴'}
      </button>
    </div>
  );
}

/**
 * Explore's own interface (spec §3.3, mockup B "centre stage"): kind and name top left, the view switch top centre, ✕ top
 * right, the composition strip at the bottom with its full-chart panel, and the selected layer's card. The floating labels
 * are drawn by the scene (InteriorLabels). Rendered only while Explore is active.
 */
export function ExploreOverlay({ catalog }: { catalog: Catalog }) {
  const active = useExploreStore((s) => s.active);
  const bodyId = useExploreStore((s) => s.bodyId);
  if (!active || !bodyId) return null;
  const body = catalog.bodyById.get(bodyId);
  if (!body) return null;
  return <Overlay key={bodyId} catalog={catalog} body={body} />;
}

function Overlay({ catalog, body }: { catalog: Catalog; body: Body }) {
  const entry = useBodyDetails(body.id);
  const details = readyDetails(entry);
  const chartOpen = useExploreStore((s) => s.chartOpen);
  const tab = useExploreStore((s) => tabOf(s.view));
  const radarOn = useRadarShown();
  const style = useViewStore(s => s.style);
  const exhibit = style === 'exhibit';
  const tabs = exhibit ? EXHIBIT_TABS : TABS;
  const tabName = tabs.find(choice => choice.value === tab)?.name ?? 'Surface';
  const selectedLayerId = useExploreStore((s) => s.selectedLayerId);
  const selectLayer = useExploreStore((s) => s.selectLayer);
  const selectedFeatureId = useExploreStore((s) => s.selectedFeatureId);
  const selectFeature = useExploreStore((s) => s.selectFeature);
  const featureListOpen = useExploreStore((s) => s.featureListOpen);
  const leave = useExploreStore((s) => s.leave);
  const fieldsCardOpen = useExploreStore((s) => s.fieldsCardOpen);
  const closeFieldsCard = useExploreStore((s) => s.closeFieldsCard);
  const narrow = useNarrowViewport();
  const root = useRef<HTMLDivElement>(null);
  const openChart = useRef<HTMLButtonElement>(null);
  const sourceOpener = useRef<HTMLElement | null>(null);
  const [focusNote, setFocusNote] = useState(false);
  const [chartSourceId, setChartSourceId] = useState<string | null>(null);
  const toggleChart = useExploreStore((s) => s.toggleChart);
  const missionsOpen = useExploreStore((s) => s.missionsOpen);
  const showMissions = useExploreStore((s) => s.showMissions);
  const playing = useChapterStore((s) => s.bodyId === body.id && s.playing);
  const openMissions = useRef<HTMLButtonElement>(null);
  // Focus moves into the panel only when the Missions button opened it; a panel opened from elsewhere leaves focus alone.
  const [missionsByButton, setMissionsByButton] = useState(false);
  // Explore's [n] links: a tooltip naming the source, and a target on screen (the chart panel's Sources list, opened if needed).
  const citeTarget = useMemo<CiteTarget>(
    () => ({
      prefix: CHART_SOURCE,
      title: (id) => sourceTitle(catalog, id),
      follow: (id) => {
        const opener = document.activeElement;
        if (opener instanceof HTMLAnchorElement && !useExploreStore.getState().chartOpen) sourceOpener.current = opener;
        setChartSourceId(id);
        showMissions(false);
        if (!useExploreStore.getState().chartOpen) toggleChart(true);
        else document.getElementById(`${CHART_SOURCE}${id}`)?.focus();
      },
    }),
    [catalog, toggleChart, showMissions],
  );
  // Chapters: null while the details load, [] when there are none to read, otherwise built from the cited details.
  const chapters = useMemo(() => (entry?.status === 'missing' || entry?.status === 'error' ? [] : details ? buildChapters(catalog, body, details) : null), [entry?.status, catalog, body, details]);
  const player = useChapterPlayer(body.id, chapters);
  useChapterInterrupt();
  const retry = useDetailsStore((s) => s.retry);
  const drawn = useMemo(() => drawnForDetails(body, details), [body, details]);
  const layers = details?.interior?.layers ?? [];
  const notes = interiorNotes(layers, drawn);
  // What stands in for the view switch when nothing can open: still loading, no details file, a failed load, or no interior.
  const status = entry?.status ?? 'loading';
  const noInterior = status === 'missing' || (!!details && !details.interior);
  // Ready details that hold no interior: the Interior tab is switched off and the reason is stated.
  const noInteriorData = !!details && !details.interior;
  const onInterior = tab === 'interior';
  // Pins, the feature list and card and the feature light belong to Surface alone, not to Fields.
  const onSurface = tab === 'surface';
  const plaqueShown = exhibit && (onSurface || tab === 'studio');
  const onFields = tab === 'fields';
  // Venus's radar tag wherever the whole globe shows its radar imagery (Surface and Fields), and a plain line on Surface
  // for a body whose ready details name no features at all.
  const radarTag = !onInterior && !!details && radarShown(body, radarOn, style);
  // The feature light is illustrative, so it is labelled while it lights ground.
  const lightTag = useFeatureLightStore((s) => s.shown) && !exhibit && onSurface && selectedFeatureId !== null;
  const noFeatures = onSurface && !!details && details.landmarks.length === 0 && !(details.features && details.features.items.length > 0);
  const showInteriorNotes = onInterior && layers.length > 0;
  // Fields notes: the drawn lines and the aurora are illustrative, so each is labelled while it shows.
  const linesTag = onFields && !!details && hasDipole(details);
  const auroraTag = onFields && !!details && hasAurora(details);

  // Phones: the bar, the cards and the panels all want the bottom. While playing only the bar shows; while paused, an open
  // card, list or panel (a bottom sheet) hides the bar.
  const cardShown =
    !playing &&
    !!details &&
    ((onSurface && !!selectedFeatureId && !(narrow && featureListOpen)) || (onFields && fieldsCardOpen) || !!selectedLayerId || (narrow && onSurface && featureListOpen));
  const missionsShown = !!details && missionsOpen && details.missions.length > 0 && !(narrow && playing);
  const barHidden = narrow && !playing && (cardShown || missionsShown || chartOpen);
  const barWasHidden = useRef(barHidden);
  const cardWasShown = useRef(cardShown);
  const wasPlaying = useRef(playing);

  // On entry, focus moves into the overlay: the checked view.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
  }, []);
  // When the focused control goes away (Retry once the data loads, the card closed by Esc), focus stays in the overlay.
  useEffect(() => {
    const el = document.activeElement;
    if (!el || el === document.body) {
      let target: HTMLElement | null | undefined;
      if (playing && !wasPlaying.current && barWasHidden.current && !barHidden) {
        target = root.current?.querySelector('.chapter-bar .chapter-bar__play');
      } else if (wasPlaying.current && !playing && narrow && cardShown && !cardWasShown.current) {
        target = root.current?.querySelector('.explore-card button[aria-label^="Close"]');
      }
      (target ?? root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]'))?.focus();
    }
    barWasHidden.current = barHidden;
    cardWasShown.current = cardShown;
    wasPlaying.current = playing;
  }, [status, selectedLayerId, selectedFeatureId, featureListOpen, tab, narrow, barHidden, cardShown, playing]);
  // A feature id the ready details do not know (a wrong id in the URL, or one from another body) is dropped; while the details load it is kept.
  useEffect(() => {
    if (isUnknownFeature(details, selectedFeatureId)) selectFeature(null);
  }, [details, selectedFeatureId, selectFeature]);
  // After the chart closes, focus returns to the button that opened it.
  const wasOpen = useRef(chartOpen);
  useEffect(() => {
    if (wasOpen.current && !chartOpen) {
      (sourceOpener.current?.isConnected ? sourceOpener.current : openChart.current)?.focus();
      sourceOpener.current = null;
      setChartSourceId(null);
    }
    wasOpen.current = chartOpen;
  }, [chartOpen]);
  // After the missions panel closes, focus returns to its button (when the button opened it).
  const missionsWasOpen = useRef(missionsOpen);
  useEffect(() => {
    if (missionsWasOpen.current && !missionsOpen) {
      if (missionsByButton) openMissions.current?.focus();
      setMissionsByButton(false);
    }
    missionsWasOpen.current = missionsOpen;
  }, [missionsOpen, missionsByButton]);
  useEffect(() => {
    if (!focusNote) return;
    document.getElementById(COLOURS_NOTE_ID)?.focus();
    setFocusNote(false);
  }, [focusNote, selectedLayerId]);

  return (
    <CiteTargetContext.Provider value={citeTarget}>
      <div ref={root} className={narrow ? 'explore-overlay is-narrow' : 'explore-overlay'} style={{ ['--body-accent' as string]: body.display.color } as CSSProperties}>
        <div className={plaqueShown ? 'explore-top explore-top--plaque' : 'explore-top'}>
          <div className="explore-title" data-explore-reserved={exhibit ? undefined : 'title'}>
            <p className="explore-kicker" data-explore-reserved={exhibit ? 'kicker' : undefined}>{exhibit ? 'Exhibit' : 'Explore'} · {tabName}</p>
            {exhibit && <div className="explore-title__tag" data-explore-reserved="stylized"><StylizedTag body={body} /></div>}
            <h1 className="explore-title__name" data-explore-reserved={exhibit ? 'title' : undefined}>{body.name}</h1>
          </div>
          <SectionSwitch choices={tabs} disableInterior={noInteriorData} />
          {plaqueShown && <ExhibitPlaque body={body} catalog={catalog} />}
          {onInterior &&
            (status === 'loading' ? (
              <p className="explore-subswitch explore-subswitch--empty glass" role="status" data-explore-reserved="subswitch">
                Loading the interior…
              </p>
            ) : status === 'error' ? (
              <div className="explore-subswitch explore-subswitch--empty explore-subswitch--error glass" role="alert" data-explore-reserved="subswitch">
                <span>Could not load the interior.</span>
                <button type="button" className="explore-link" onClick={() => void retry(body.id)}>
                  Retry
                </button>
              </div>
            ) : noInterior ? (
              <p className="explore-subswitch explore-subswitch--empty glass" data-explore-reserved="subswitch">
                No interior data yet
              </p>
            ) : (
              <InteriorSwitch />
            ))}
          <button type="button" className="explore-leave explore-icon-button glass" aria-label="Leave Explore" title="Leave Explore (Esc)" onClick={leave} data-explore-reserved="leave">
            ✕
          </button>
          {(radarTag || noFeatures || lightTag || (noInteriorData && !onInterior)) && (
            <p className="explore-notes" data-explore-reserved="notes">
              {radarTag && <span className="header__radar-tag">Radar view · not visible light</span>}
              {lightTag && <span className="header__radar-tag">{FEATURE_LIGHT_LABEL}</span>}
              {noFeatures && <span className="explore-note-text">{body.orbit.type === 'table' && body.orbit.smallBody
                ? 'Illustrative sphere. No surface map.' : 'No named surface features'}</span>}
              {noInteriorData && !onInterior && <span className="explore-note-text">{body.orbit.type === 'table' && body.orbit.smallBody
                ? 'No interior model.' : `No interior model for ${body.name}.`}</span>}
            </p>
          )}
          {onSurface && status === 'loading' && (
            <p className="explore-notes" role="status" data-explore-reserved="notes">
              <span className="explore-note-text">Loading surface features…</span>
            </p>
          )}
          {onSurface && status === 'error' && (
            <p className="explore-notes" role="alert" data-explore-reserved="notes">
              <span className="explore-note-text">Could not load the surface features.</span>
              <button type="button" className="explore-link" onClick={() => void retry(body.id)}>
                Retry
              </button>
            </p>
          )}
          {onFields && status === 'loading' && (
            <p className="explore-notes" role="status" data-explore-reserved="notes">
              <span className="explore-note-text">Loading the field data…</span>
            </p>
          )}
          {onFields && status === 'missing' && (
            <p className="explore-notes" data-explore-reserved="notes">
              <span className="explore-note-text">No field data yet</span>
            </p>
          )}
          {onFields && status === 'error' && (
            <p className="explore-notes" role="alert" data-explore-reserved="notes">
              <span className="explore-note-text">Could not load the field data.</span>
              <button type="button" className="explore-link" onClick={() => void retry(body.id)}>
                Retry
              </button>
            </p>
          )}
          {(linesTag || auroraTag) && (
            <p className="explore-notes" data-explore-reserved="notes">
              {linesTag && <span className="tag tag--illustrative">{FIELD_LINES_LABEL}</span>}
              {auroraTag && <span className="tag tag--illustrative">{AURORA_LABEL}</span>}
            </p>
          )}
          {showInteriorNotes && (
            <p className="explore-notes" data-explore-reserved="notes">
              {notes.estimate && (
                <span className="tag tag--estimate" title="Some layer sizes come from peer-reviewed research papers">
                  Estimate
                </span>
              )}
              {notes.notToScale && <span className="tag tag--illustrative">Layer sizes are not to scale</span>}
              <button
                type="button"
                className="explore-link"
                aria-controls={COLOURS_NOTE_ID}
                onClick={() => {
                  if (!selectedLayerId && layers[0]) selectLayer(layers[0].id);
                  setFocusNote(true);
                }}
              >
                Illustrative colours
              </button>
            </p>
          )}
          {details && onSurface && !narrow && <FeatureList catalog={catalog} body={body} details={details} />}
        </div>
        {details && !playing && onSurface && selectedFeatureId && !(narrow && featureListOpen) && (
          <FeatureCard catalog={catalog} body={body} details={details} featureId={selectedFeatureId} onClose={() => selectFeature(null)} />
        )}
        {details && !playing && onFields && fieldsCardOpen && <FieldsCard catalog={catalog} body={body} details={details} narrow={narrow} onClose={closeFieldsCard} />}
        {details && !playing && selectedLayerId && (
          <LayerCard catalog={catalog} body={body} details={details} layerId={selectedLayerId} drawn={drawn} onClose={() => selectLayer(null)} />
        )}
        <div className="explore-bottom">
          {!barHidden && <ChapterBar catalog={catalog} body={body} details={details} unavailable={status === 'missing' || status === 'error'} player={player} />}
          {/* Phones: while playing only the bar shows; the list buttons come back on a pause. */}
          {details && narrow && !playing && onSurface && <FeatureList catalog={catalog} body={body} details={details} />}
          {details && narrow && !playing && onInterior && <LayerList body={body} details={details} drawnIds={drawn.map((d) => d.id)} />}
          {details && !playing && (
            <div className="explore-bottom__row">
              <CompositionStrip catalog={catalog} body={body} details={details} openRef={openChart} />
              {details.missions.length > 0 && (
                <button
                  ref={openMissions}
                  type="button"
                  className="explore-missions__open glass"
                  aria-haspopup="dialog"
                  data-explore-reserved="missions-button"
                  onClick={() => {
                    setMissionsByButton(true);
                    toggleChart(false);
                    showMissions(true);
                  }}
                >
                  Missions
                </button>
              )}
            </div>
          )}
        </div>
        {missionsShown && details && <MissionTimeline catalog={catalog} body={body} details={details} autoFocus={missionsByButton} onClose={() => showMissions(false)} />}
        {chartOpen && (details || chartSourceId) && <ChartPanel catalog={catalog} body={body} details={details} focusSourceId={chartSourceId} plaqueShown={plaqueShown} />}
      </div>
    </CiteTargetContext.Provider>
  );
}
