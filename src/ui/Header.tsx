import { CatalogSearch } from './CatalogSearch';
import { ObjectCard } from './ObjectCard';
import { SpacecraftCard } from './SpacecraftCard';
import { isCraft } from '../state/spacecraftStore';
import { usePopulations } from '../state/populationStore';
import { useEffect, useRef, useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import type { BodyCategory } from '../core/catalog/schema';
import { formatUtc } from '../core/time/format';
import { tdbToUtc } from '../core/time/timescales';
import { useExploreStore } from '../state/exploreStore';
import { readyDetails, useBodyDetails } from '../state/detailsStore';
import { useSceneStatsStore } from '../state/sceneStatsStore';
import { useSelectionStore } from '../state/selectionStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { citationModel } from './citations';
import { formatAu, formatDuration, formatKm, formatLightTimeShort, formatNumber } from './format';
import { radarShown } from './imagery';
import { StylizedTag } from './StylizedTag';
import { liveStats, outOfRangeNote } from './liveStats';
import { useThrottledJd } from './useThrottledJd';
import { buildNarrative } from './narrative';

const CATEGORY: Record<BodyCategory, string> = { star: 'Star', planet: 'Planet', 'dwarf-planet': 'Dwarf planet', moon: 'Moon', asteroid: 'Asteroid', comet: 'Comet', spacecraft: 'Spacecraft' };

/** CSS custom property the phone drawer uses to stay clear of this card, whose height changes with the selection. */
export const HEADER_BOTTOM_VAR = '--header-bottom';

export function Header({ catalog }: { catalog: Catalog }) {
  const ref = useRef<HTMLElement>(null);
  const [expandedFor, setExpandedFor] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const publish = () => root.setProperty(HEADER_BOTTOM_VAR, `${Math.round(el.getBoundingClientRect().bottom)}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.removeProperty(HEADER_BOTTOM_VAR);
    };
  }, []);
  const selectedId = useSelectionStore((s) => s.selectedId);
  const select = useSelectionStore((s) => s.select);
  const objectId = useSelectionStore((s) => s.objectId);
  const population = usePopulations((s) => s.data);
  const jdTdb = useThrottledJd();
  const scaleMode = useViewStore((s) => s.scaleMode);
  const view = useViewStore((s) => s.view);
  const venusRadar = useViewStore((s) => s.venusRadar);
  const style = useViewStore((s) => s.style);
  const requestFocus = useViewStore((s) => s.requestFocus);
  const inView = useSceneStatsStore((s) => s.bodiesInView);
  const revealSource = useUiStore((s) => s.revealSource);
  const enterExplore = useExploreStore((s) => s.enter);
  const toggleDrawer = useUiStore((s) => s.toggleDrawer);
  const body = selectedId ? catalog.bodyById.get(selectedId) : undefined;
  const detailsEntry = useBodyDetails(isCraft(body) ? undefined : body?.id);

  if (objectId !== null && population) {
    return (
      <header ref={ref} className="glass header" aria-label="Selected object">
        <CatalogSearch catalog={catalog} />
        <ObjectCard catalog={catalog} data={population} object={objectId} />
      </header>
    );
  }
  if (isCraft(body)) {
    return (
      <header ref={ref} className="glass header" aria-label="Selected spacecraft" style={{ ['--body-accent' as string]: body.display.color }}>
        <CatalogSearch catalog={catalog} />
        <SpacecraftCard catalog={catalog} body={body} />
      </header>
    );
  }
  if (!body) {
    return (
      <header ref={ref} className="glass header" aria-label="Overview">
        <CatalogSearch catalog={catalog} />
        <p className="header__subtitle">Overview</p>
        <h1 className="header__headline">Solar System</h1>
        <StylizedTag />
        <ul className="chips">
          <li className="chip"><span className="chip__label">Date (UTC)</span><span className="num">{formatUtc(tdbToUtc(jdTdb))}</span></li>
          <li className="chip"><span className="chip__label">Scale</span><span>{scaleMode === 'true' ? 'True scale' : 'Readable'}</span></li>
          <li className="chip"><span className="chip__label">Bodies in view</span><span className="num">{inView}</span></li>
        </ul>
      </header>
    );
  }

  const stats = liveStats(catalog, body, jdTdb);
  const details = readyDetails(detailsEntry);
  const { numbers } = citationModel(catalog, body, details);
  const cite = (sourceId: string) => (
    <sup className="cite">
      <a
        href={`#source-${sourceId}`}
        aria-label={`Source ${numbers.get(sourceId)}`}
        onClick={(e) => {
          e.preventDefault();
          revealSource(sourceId);
        }}
      >
        [{numbers.get(sourceId)}]
      </a>
    </sup>
  );
  const distanceKm = stats.fromEarthKm ?? stats.fromSunKm;
  const parent = body.parentId ? catalog.bodyById.get(body.parentId) : undefined;
  // A body that orbits something other than the Sun is measured in km; the planets are measured in AU.
  const showDistance = (km: number) => (parent && parent.category !== 'star' ? formatKm(km) : formatAu(km));
  const distanceLabel = stats.fromEarthKm !== null ? 'From Earth' : 'From the Sun';
  const dayFact = body.facts.lengthOfDayHours;
  const tempFact = body.facts.meanTemperatureC;
  const day = dayFact && typeof dayFact.value === 'number' ? { value: dayFact.value, sourceId: dayFact.sourceId } : null;
  const temp = tempFact && typeof tempFact.value === 'number' ? { value: tempFact.value, sourceId: tempFact.sourceId } : null;
  const narrative = buildNarrative(body, stats, { details, parent });
  const expanded = expandedFor === body.id;
  const hasMoons = catalog.bodies.some(child => child.parentId === body.id && child.category === 'moon');

  return (
    <header ref={ref} className="glass header" aria-label="Selected body" data-has-moons={hasMoons || undefined} style={{ ['--body-accent' as string]: body.display.color }}>
      <CatalogSearch catalog={catalog} />
      <p className="header__subtitle">
        {!stats.inRange
          ? outOfRangeNote(body)
          : stats.fromParentKm !== null && parent
          ? `${CATEGORY[body.category]} of ${parent.name} · ${formatKm(stats.fromParentKm)}`
          : <>
              {CATEGORY[body.category]}
              {body.orbit.type === 'table' && body.orbit.smallBody && ' · Illustrative sphere'}
              {distanceKm !== null ? ` · ${formatAu(distanceKm)} ${stats.fromEarthKm !== null ? 'from Earth' : 'from the Sun'}` : ''}
            </>}
      </p>
      <h1 key={body.id} className="header__headline" data-small-body={body.orbit.type === 'table' && body.orbit.smallBody ? true : undefined}>{body.name}</h1>
      <StylizedTag body={body} />
      {radarShown(body, venusRadar, style) && <p className="header__radar-tag">Radar view · not visible light</p>}
      <ul className="chips">
        {distanceKm !== null && stats.sourceId && (
          <li className="chip"><span className="chip__label">{distanceLabel}</span><span className="num">{showDistance(distanceKm)}</span>{cite(stats.sourceId)}</li>
        )}
        {stats.phase && stats.sourceId && (
          <li className="chip"><span className="chip__label">Phase</span><span className="num">{Math.round(stats.phase.illuminatedFraction * 100)}% · {stats.phase.name}</span>{cite(stats.sourceId)}</li>
        )}
        {stats.lightTimeS !== null && stats.sourceId && (
          <li className="chip"><span className="chip__label">Light time</span><span className="num">{formatLightTimeShort(stats.lightTimeS)}</span>{cite(stats.sourceId)}</li>
        )}
        {day && (
          <li className="chip"><span className="chip__label">Day length</span><span className="num">{formatDuration(day.value)}</span>{cite(day.sourceId)}</li>
        )}
        {temp && (
          <li className="chip"><span className="chip__label">Mean temp.</span><span className="num">{formatNumber(temp.value)} °C</span>{cite(temp.sourceId)}</li>
        )}
      </ul>
      <p id="header-narrative" className={expanded ? 'header__narrative is-expanded' : 'header__narrative'}>
        {narrative.map((p, i) =>
          p.kind === 'text' ? <span key={i}>{p.text}</span> : (
            <span key={i}>
              <strong className="num">{p.text}</strong>
              {cite(p.sourceId)}
            </span>
          ),
        )}
      </p>
      <button type="button" className="header__narrative-toggle" aria-expanded={expanded} aria-controls="header-narrative" onClick={() => setExpandedFor(expanded ? null : body.id)}>
        {expanded ? 'Show less' : 'Show more'}
      </button>
      <div className="header__actions">
        <button type="button" aria-keyshortcuts="F" onClick={toggleDrawer} title="Facts & sources (key F)">Facts &amp; sources <kbd>(F)</kbd></button>
        <button type="button" aria-keyshortcuts="X" aria-disabled={stats.inRange ? undefined : 'true'}
          title={stats.inRange ? 'Open the inside of this body (key X)' : 'This body has no known position at this date'} onClick={() => enterExplore(body.id)}>Explore <kbd>(X)</kbd></button>
        {view === 'orbit' && stats.inRange && <button type="button" onClick={() => requestFocus(body.id)}>Centre view</button>}
        <button type="button" aria-label="Deselect" onClick={() => select(null)}>×</button>
      </div>
    </header>
  );
}
