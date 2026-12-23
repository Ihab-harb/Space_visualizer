import type { BodyFilters } from '../core/catalog/bodyFilters';
import type { SmallFilter } from '../core/catalog/smallBodyFilter';
import { create } from 'zustand';
import type { ViewId } from './viewStore';

export const LAYERS = { orbits: 'Orbits', 'moon-orbits': 'Moon orbits', labels: 'Labels', pins: 'Pins', fields: 'Field lines', stars: 'Stars' } as const;
export type LayerId = keyof typeof LAYERS;
export const layerIds = Object.keys(LAYERS) as LayerId[];

interface LayerState {
  smallFilter: SmallFilter;
  filters: BodyFilters;
  setFilters(filters: BodyFilters, smallFilter: SmallFilter): void;
  hidden: ReadonlySet<LayerId>;
  setHidden(ids: readonly LayerId[]): void;
  toggle(id: LayerId): void;
}
export const useLayers = create<LayerState>()(set => ({
  smallFilter: 'all',
  filters: {},
  setFilters: (filters, smallFilter) => set({ filters, smallFilter }),
  hidden: new Set(),
  setHidden: ids => set({ hidden: new Set(ids) }),
  toggle: id => set(state => {
    const hidden = new Set(state.hidden);
    if (hidden.has(id)) hidden.delete(id);
    else hidden.add(id);
    return { hidden };
  }),
}));

/**
 * The orbit lines drawn in a view. From-body stands on a body, where the lines would cross the sky as coloured streaks, so the
 * view hides them; the layer switches keep their setting.
 */
export function orbitLinesShown(hidden: ReadonlySet<LayerId>, view: ViewId): { orbits: boolean; moonOrbits: boolean } {
  const ground = view === 'ground';
  return { orbits: !ground && !hidden.has('orbits'), moonOrbits: !ground && !hidden.has('moon-orbits') };
}
