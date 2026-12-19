import { POPULATIONS, populationIds } from '../core/populations/schema';
import { useCatalogStore } from '../state/catalogStore';
import { datesShown, usePopulations } from '../state/populationStore';

/** Counts are exact. formatNumber keeps six significant digits, which would change the larger ones. */
const whole = (n: number) => n.toLocaleString('en-US');
const SHORT_NAMES: Record<string, string> = { 'jpl-sbdb-query': 'JPL Small-Body Database', 'jpl-horizons': 'JPL Horizons' };

/** The Populations switches in Layers, with what the dots are, when they show and how far off they can be. */
export function PopulationControls() {
  const { shown, toggle, status, data, load } = usePopulations();
  const sources = useCatalogStore(s => s.catalog?.sources);
  const groups = data?.index.groups;
  const on = groups?.filter(g => shown.has(g.id)) ?? [];
  const cited = data ? [data.index.sourceId, data.index.checkSourceId].flatMap(id => sources?.get(id) ?? []) : [];
  const limited = on.find(g => g.magnitudeLimit !== null);
  const comets = on.find(g => g.id === 'comets');
  return <fieldset className="populations">
    <legend>Populations</legend>
    {populationIds.map(id => {
      const count = groups?.find(g => g.id === id)?.count;
      return <label className="toggle" key={id}>
        <input type="checkbox" checked={shown.has(id)} onChange={() => toggle(id)} />
        <span className="populations__dot" aria-hidden="true" style={{ background: POPULATIONS[id].color }} />
        {POPULATIONS[id].name}{count !== undefined && shown.has(id) && <span className="num populations__count"> {whole(count)}</span>}
      </label>;
    })}
    {shown.size > 0 && status === 'loading' && <p role="status">Loading orbits…</p>}
    {shown.size > 0 && status === 'error' && <p role="alert">Could not load the orbits. <button type="button" onClick={() => void load()}>Retry</button></p>}
    {data && on.length > 0 && <div className="populations__note">
      <p>
        Each dot is one real object on its JPL orbit, not drawn to scale. Click one to see what it is. Shown {datesShown(data.index)}.
        In a test, 90% lay within {(Math.ceil(Math.max(...on.map(g => g.check.p90AngleDeg)) * 10) / 10).toFixed(1)}° of JPL Horizons, seen from the Sun.
      </p>
      <p>
        Poorly known orbits are left out.
        {limited && ` The belt shows magnitude ${limited.magnitudeLimit} and brighter: ${whole(limited.count)} of ${whole(limited.listed)} listed.`}
        {comets && ` So are comets on an open path at some time in these years: ${whole(comets.count)} of ${whole(comets.listed)} listed are shown.`}
      </p>
      <p>Sources: {cited.map((s, i) => <span key={s.id}>{i > 0 && ', '}<a href={s.url} title={s.title} target="_blank" rel="noreferrer">{SHORT_NAMES[s.id] ?? s.title}</a></span>)}</p>
    </div>}
  </fieldset>;
}
