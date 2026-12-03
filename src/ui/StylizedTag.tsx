import type { Body } from '../core/catalog/schema';
import { useViewStore } from '../state/viewStore';

export function StylizedTag({ body }: { body?: Body }) {
  const style = useViewStore(s => s.style);
  if (style === 'realistic') return null;
  const relief = body?.exhibit?.reliefExaggeration;
  const title = 'Stylized model built from official data. Shapes and colours are simplified' +
    (relief ? `; relief ×${relief}.` : '.');
  return <p className="stylized-tag" title={title}>Stylized</p>;
}
