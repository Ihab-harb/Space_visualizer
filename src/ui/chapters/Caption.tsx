import { Fragment } from 'react';
import { Cite } from '../explore/CompositionChart';
import { showsCite, type CaptionPart } from './chapterModel';

/** A caption: text as text, values in `.num`, quotes in curly marks, and a `[n]` after each part that shows one. */
export function Caption({ parts, numbers }: { parts: readonly CaptionPart[]; numbers: ReadonlyMap<string, number> }) {
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {p.kind === 'text' ? p.text : p.kind === 'value' ? <span className="num">{p.text}</span> : <>“{p.text}”</>}
          {p.kind !== 'text' && showsCite(parts, i) && <Cite sourceId={p.sourceId} numbers={numbers} />}
        </Fragment>
      ))}
    </>
  );
}
