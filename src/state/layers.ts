import { create } from 'zustand';

export const LAYERS = { orbits: 'Orbits', 'moon-orbits': 'Moon orbits', labels: 'Labels', pins: 'Pins', fields: 'Field lines', stars: 'Stars' } as const;
export type LayerId = keyof typeof LAYERS;
export const layerIds = Object.keys(LAYERS) as LayerId[];

interface LayerState {
  hidden: ReadonlySet<LayerId>;
  setHidden(ids: readonly LayerId[]): void;
  toggle(id: LayerId): void;
}
export const useLayers = create<LayerState>()(set => ({
  hidden: new Set(),
  setHidden: ids => set({ hidden: new Set(ids) }),
  toggle: id => set(state => {
    const hidden = new Set(state.hidden);
    if (hidden.has(id)) hidden.delete(id);
    else hidden.add(id);
    return { hidden };
  }),
}));
