import { useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import { scale } from '../core/math/vec3';
import { systemState } from '../core/ephemeris/system';
import { NO_MODEL } from '../core/ephemeris/types';
import { orbitClassName, parseDetails, shortName } from '../core/populations/details';
import { groupOf, POPULATIONS } from '../core/populations/schema';
import { AU_KM } from '../core/units';
import { datesShown, showObject, usePopulations, type PopulationData } from '../state/populationStore';
import { useSelectionStore } from '../state/selectionStore';
import { citationModel } from './citations';
import { formatNumber } from './format';
import { objectFacts } from './objectFacts';
import { useThrottledJd } from './useThrottledJd';

/** JPL's own page for the object. */
const jplPage = (spkid: number) => `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${spkid}`;

/** What the header shows for a picked dot. */
export function ObjectCard({ catalog, data, object }: { catalog: Catalog; data: PopulationData; object: number }) {
  const names = usePopulations(s => s.names);
  const status = usePopulations(s => s.namesStatus);
  const loadNames = usePopulations(s => s.loadNames);
  const select = useSelectionStore(s => s.select);
  const jdTdb = useThrottledJd();
  /** Phones show two lines until asked, so that the card does not cover the object. */
  const [expandedFor, setExpandedFor] = useState<number | null>(null);
  const expanded = expandedFor === object;
  const details = names ? parseDetails(names.lines[object]!) : null;
  const group = groupOf(data.index, object);

  const earth = catalog.bodyById.get('earth');
  const state = earth && systemState(catalog.bodies, catalog.ephemerisTables, jdTdb).get('earth');
  const facts = objectFacts(data, object, details, jdTdb, state && state.tableId !== NO_MODEL ? scale(state.positionKm, 1 / AU_KM) : null);
  const earthSource = earth && facts.fromEarth ? catalog.sources.get(citationModel(catalog, earth).liveSource ?? '') : undefined;
  const horizons = catalog.sources.get(data.index.checkSourceId);

  const chips: [label: string, value: string][] = [];
  if (facts.fromEarth) chips.push(['From Earth', facts.fromEarth]);
  if (facts.fromSun) chips.push(['From the Sun', facts.fromSun]);
  if (details?.diameterKm != null) chips.push(['Diameter', `${formatNumber(details.diameterKm)} km`]);
  if (details?.absoluteMagnitude != null) chips.push(['Absolute magnitude', String(details.absoluteMagnitude)]);

  const name = details && shortName(details.fullName);
  return <>
    <p className="header__subtitle">
      {details ? orbitClassName(details.orbitClass) : POPULATIONS[group.id].name}
      {details?.hazardous && ' · Potentially hazardous, by JPL’s definition'}
      {facts.fromSun === null && ` · Shown only ${datesShown(data.index)}`}
    </p>
    <h1 key={object} className="header__headline" data-small-body data-object>{name ?? (status === 'error' ? 'Name not loaded' : 'Loading name…')}</h1>
    {status === 'error' && <p role="alert">Could not load the names. <button type="button" onClick={() => void loadNames()}>Retry</button></p>}
    <ul className="chips">
      {chips.map(([label, value]) => <li className="chip" key={label}><span className="chip__label">{label}</span><span className="num">{value}</span></li>)}
    </ul>
    <div id="object-card" className={expanded ? 'object-card is-expanded' : 'object-card'}>
      <p>{facts.orbit}</p>
      {details && details.fullName !== name && <p>Full designation: {details.fullName}.</p>}
      <p>{facts.certainty}{details && details.diameterKm === null && ' JPL lists no diameter.'}</p>
      <p>{facts.error}</p>
      <p>
        Sources: {details
          ? <a href={jplPage(details.spkid)} target="_blank" rel="noreferrer">JPL Small-Body Database, {name}</a>
          : 'JPL Small-Body Database'}
        {horizons && <>, <a href={horizons.url} title={horizons.title} target="_blank" rel="noreferrer">JPL Horizons</a>{group.epochsJdTdb ? ' (orbit)' : ' (check)'}</>}
        {earthSource && <>, <a href={earthSource.url} title={earthSource.title} target="_blank" rel="noreferrer">Earth’s position</a></>}
      </p>
    </div>
    <button type="button" className="header__narrative-toggle" aria-expanded={expanded} aria-controls="object-card" onClick={() => setExpandedFor(expanded ? null : object)}>
      {expanded ? 'Show less' : 'Show more'}
    </button>
    <div className="header__actions">
      <button type="button" disabled={facts.fromSun === null} onClick={() => showObject(object)}>Centre view</button>
      <button type="button" aria-label="Deselect" onClick={() => select(null)}>×</button>
    </div>
  </>;
}
