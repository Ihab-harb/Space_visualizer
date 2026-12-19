import { create } from 'zustand';
import { formatDay } from '../core/time/format';
import { decodeOrbits } from '../core/populations/orbit';
import { populationIds, PopulationIndexSchema, type PopulationId, type PopulationIndex } from '../core/populations/schema';

const INDEX_FILE = 'solar-system/populations/index.json';

export interface PopulationData {
  index: PopulationIndex;
  orbits: Float32Array<ArrayBuffer>;
}

interface PopulationState {
  shown: ReadonlySet<PopulationId>;
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: PopulationData | null;
  toggle(id: PopulationId): void;
  setShown(ids: readonly PopulationId[]): void;
  load(fetchImpl?: typeof fetch): Promise<void>;
}

async function fetchPopulations(fetchImpl: typeof fetch): Promise<PopulationData> {
  const get = async (file: string) => {
    const response = await fetchImpl(`${import.meta.env.BASE_URL}data/${file}`);
    if (!response.ok) throw new Error(`Could not load data/${file} (HTTP ${response.status}).`);
    return response;
  };
  const index = PopulationIndexSchema.parse(await (await get(INDEX_FILE)).json());
  return { index, orbits: decodeOrbits(await (await get(index.file)).arrayBuffer(), index.count) };
}

/** Nothing is downloaded until the first group is switched on. */
export const usePopulations = create<PopulationState>()((set, get) => ({
  shown: new Set(),
  status: 'idle',
  data: null,
  toggle: id => {
    const shown = new Set(get().shown);
    if (!shown.delete(id)) shown.add(id);
    get().setShown([...shown]);
  },
  setShown: ids => {
    set({ shown: new Set(ids) });
    // After a failure too, so a later switch or preset recovers without the Retry button.
    if (ids.length) void get().load();
  },
  load: async (fetchImpl = fetch) => {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading' });
    try {
      set({ data: await fetchPopulations(fetchImpl), status: 'ready' });
    } catch {
      set({ status: 'error' });
    }
  },
}));

/** `pop=all`, or a comma list. Unknown names are ignored. */
export function parsePopulations(value: string | null): PopulationId[] {
  if (value === 'all') return [...populationIds];
  const asked = new Set(value?.split(','));
  return populationIds.filter(id => asked.has(id));
}

export const datesShown = ({ fromJdTdb, toJdTdb }: PopulationIndex) =>
  `from ${formatDay(fromJdTdb)} to ${formatDay(toJdTdb)}`;

export const inShownDates = (index: PopulationIndex, jdTdb: number) => jdTdb >= index.fromJdTdb && jdTdb <= index.toJdTdb;
