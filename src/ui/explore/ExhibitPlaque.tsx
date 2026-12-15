import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import { useExhibitStore } from '../../state/exhibitStore';
import { citationModel } from '../citations';
import { formatKm, formatNumber } from '../format';
import { Cite } from './CompositionChart';
import { useNarrowViewport } from './narrowViewport';

export function ExhibitPlaque({ catalog, body }: { catalog: Catalog; body: Body }) {
  const narrow = useNarrowViewport();
  const { numbers } = citationModel(catalog, body);
  const modelReady = useExhibitStore(s => s.entries[body.id]?.status === 'ready');
  const ref = modelReady ? body.exhibit : null;
  const diameter = body.orbit.type === 'table' && body.orbit.smallBody ? body.facts.diameterKm : undefined;
  const modelLabel = !ref ? 'One-colour placeholder' : diameter ? 'Illustrative sphere' : 'Stylized model';
  const relief = ref?.reliefExaggeration != null && ref.elevation && <>
    <span>Relief ×{ref.reliefExaggeration}</span><Cite numbers={numbers} sourceId={ref.elevation.sourceId} forName="stylized relief" />
  </>;
  return (
    <section className={narrow ? 'exhibit-plaque exhibit-plaque--compact glass' : 'exhibit-plaque glass'}
      aria-label="Exhibit plaque" data-explore-reserved="plaque">
      {narrow ? <span>{modelLabel}{relief && <> · {relief}</>} · studio light</span> : <>
        <h2>{body.name}</h2>
        <p>{modelLabel}</p>
        {diameter && typeof diameter.value === 'number'
          ? <p><span>Diameter {formatNumber(diameter.value)} km</span><Cite numbers={numbers} sourceId={diameter.sourceId} forName="diameter" /></p>
          : <p><span>Equatorial radius {formatKm(body.shape.equatorialRadiusKm)}</span><Cite numbers={numbers} sourceId={body.shape.sourceId} forName="equatorial radius" /></p>}
        {relief && <p>{relief}</p>}
        <p>Lit by studio lights, not the Sun.</p>
      </>}
    </section>
  );
}
