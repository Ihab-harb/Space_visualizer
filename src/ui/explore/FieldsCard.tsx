import { useId, type ReactNode } from 'react';
import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import type { BodyDetails } from '../../core/details/schema';
import { citationModel } from '../citations';
import { Cite, CiteTargetContext } from './CompositionChart';
import { fieldsRows, fieldsSentences, FIELDS_NOTE } from './fieldsModel';
import { SourcesList, sourceTitle } from './SourcesList';

export interface FieldsCardProps {
  catalog: Catalog;
  body: Body;
  details: BodyDetails;
  onClose(): void;
}

const SOURCE_PREFIX = 'fields-source-';

/**
 * The Fields card (spec §6): the cited magnetic-field numbers, the aurora sentence, a no-field or crustal note where the body
 * has one, and the fixed line saying the drawing is illustration. Every value carries its own `[n]`; "not stated" and
 * "position illustrative" carry none, because they say nothing the sources state.
 */
export function FieldsCard({ catalog, body, details, onClose }: FieldsCardProps) {
  const titleId = useId();
  const { numbers } = citationModel(catalog, body, details);
  const cite = (id: string | null | undefined): ReactNode => (id && numbers.has(id) ? <Cite sourceId={id} numbers={numbers} /> : null);
  const rowData = fieldsRows(details);
  const { lead, aurora, note } = fieldsSentences(details);
  // Every source the card cites, from the data (rows and sentences), in the order they are numbered.
  const sources = [...new Set([...rowData.map((r) => r.sourceId), lead?.sourceId, aurora?.sourceId, note?.sourceId])]
    .filter((id): id is string => !!id && numbers.has(id))
    .sort((a, b) => numbers.get(a)! - numbers.get(b)!);
  const rows = rowData.map((r) => (
    <div key={r.label}>
      <dt>{r.label}</dt>
      <dd>
        <span className="num">{r.value}</span>
        {cite(r.sourceId)}
      </dd>
    </div>
  ));
  const sentence = (s: { text: string; sourceId: string }, className: string) => (
    <p className={className}>
      {s.text}
      {cite(s.sourceId)}
    </p>
  );
  return (
    <CiteTargetContext.Provider value={{ prefix: SOURCE_PREFIX, title: (id) => sourceTitle(catalog, id) }}>
      <section className="explore-card glass" aria-labelledby={titleId} data-explore-reserved="card">
        <div className="explore-card__head">
          <div>
            <p className="explore-kicker">{body.name}</p>
            <h2 id={titleId} className="explore-card__title">
              Magnetic field
            </h2>
          </div>
          <button type="button" className="explore-icon-button" aria-label="Close field card" onClick={onClose}>
            ✕
          </button>
        </div>
        {lead && sentence(lead, 'explore-card__lead')}
        {rows.length > 0 && <dl className="explore-card__rows">{rows}</dl>}
        {aurora && sentence(aurora, 'explore-card__quote')}
        {note && sentence(note, 'explore-card__quote')}
        {rows.length > 0 && <p className="explore-card__note">{FIELDS_NOTE}</p>}
        <SourcesList catalog={catalog} numbers={numbers} ids={sources} idPrefix={SOURCE_PREFIX} className="explore-card__sources" />
      </section>
    </CiteTargetContext.Provider>
  );
}
