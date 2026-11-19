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
  const used: string[] = [];
  const cite = (id: string | null | undefined): ReactNode => {
    if (!id || !numbers.has(id)) return null;
    if (!used.includes(id)) used.push(id);
    return <Cite sourceId={id} numbers={numbers} />;
  };
  // Built first so the Sources list below knows every source the card used.
  const rows = fieldsRows(details).map((r) => (
    <div key={r.label}>
      <dt>{r.label}</dt>
      <dd>
        <span className="num">{r.value}</span>
        {cite(r.sourceId)}
      </dd>
    </div>
  ));
  const { lead, aurora, note } = fieldsSentences(details);
  const sentence = (s: { text: string; sourceId: string }, className: string) => (
    <p className={className}>
      {s.text}
      {cite(s.sourceId)}
    </p>
  );
  const sources = [...used].sort((a, b) => numbers.get(a)! - numbers.get(b)!);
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
