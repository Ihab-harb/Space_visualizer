import type { Body } from '../core/catalog/schema';
import { useExhibitStore } from '../state/exhibitStore';
import { useViewStore } from '../state/viewStore';
import { EXHIBIT_PLACEHOLDER, exhibitListState } from './imagery';

export function StylizedTag({ body }: { body?: Body }) {
  const style = useViewStore(s => s.style);
  const entry = useExhibitStore(s => style === 'exhibit' && body ? s.entries[body.id] : undefined);
  if (style === 'realistic') return null;
  const state = body ? exhibitListState(body, style, entry) : 'lines';
  const relief = body?.exhibit?.reliefExaggeration;
  const title = state === 'lines'
    ? 'Stylized model built from official data. Shapes and colours are simplified' + (relief ? `; relief ×${relief}.` : '.')
    : EXHIBIT_PLACEHOLDER[state];
  return <p className="stylized-tag" title={title}>Stylized</p>;
}
