import { create } from 'zustand';
import { formatDay } from '../core/time/format';
import { decodeOrbits } from '../core/populations/orbit';
import { findSpkId, readNames, type ObjectNames } from '../core/populations/details';
import { groupOf, populationIds, PopulationIndexSchema, recordCount, type PopulationId, type PopulationIndex } from '../core/populations/schema';
import { useSelectionStore } from './selectionStore';
import { useUiStore } from './uiStore';
import { useViewStore } from './viewStore';

const INDEX_FILE = 'solar-system/populations/index.json';

export interface PopulationData {
  index: PopulationIndex;
  orbits: Float32Array<ArrayBuffer>;
}

interface PopulationState {
  shown: ReadonlySet<PopulationId>;
  status: 'idle' | 'loading' | 'ready' | 'error';
  data: PopulationData | null;
  /** Names load apart from the orbits: on the first picked dot, the first search among the objects, or a link to one. */
  namesStatus: 'idle' | 'loading' | 'ready' | 'error';
  names: ObjectNames | null;
  /** A link to an object whose files did not load, for a message with a Retry. */
  failedLink: { spkid: number; centre: boolean } | null;
  toggle(id: PopulationId): void;
  setShown(ids: readonly PopulationId[]): void;
  load(fetchImpl?: typeof fetch): Promise<void>;
  /** Loads the orbits too, since a name means nothing without its place in them. */
  loadNames(fetchImpl?: typeof fetch): Promise<void>;
}

async function getFile(file: string, fetchImpl: typeof fetch): Promise<Response> {
  const response = await fetchImpl(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Could not load data/${file} (HTTP ${response.status}).`);
  return response;
}

async function fetchPopulations(fetchImpl: typeof fetch): Promise<PopulationData> {
  const index = PopulationIndexSchema.parse(await (await getFile(INDEX_FILE, fetchImpl)).json());
  return { index, orbits: decodeOrbits(await (await getFile(index.file, fetchImpl)).arrayBuffer(), recordCount(index)) };
}

/** Shared by callers that arrive while the orbits are still on their way. */
let loading: Promise<void> | null = null;

/** Nothing is downloaded until the first group is switched on. */
export const usePopulations = create<PopulationState>()((set, get) => ({
  shown: new Set(),
  status: 'idle',
  data: null,
  namesStatus: 'idle',
  names: null,
  failedLink: null,
  toggle: id => {
    const shown = new Set(get().shown);
    if (!shown.delete(id)) shown.add(id);
    get().setShown([...shown]);
  },
  setShown: ids => {
    set({ shown: new Set(ids) });
    const { objectId, select } = useSelectionStore.getState();
    const index = get().data?.index;
    // A picked object leaves with its group.
    if (objectId !== null && index && !ids.includes(groupOf(index, objectId).id)) select(null);
    // After a failure too, so a later switch or preset recovers without the Retry button.
    if (ids.length) void get().load();
  },
  load: (fetchImpl = fetch) => {
    if (get().status === 'ready') return Promise.resolve();
    if (get().status === 'loading' && loading) return loading;
    set({ status: 'loading' });
    loading = fetchPopulations(fetchImpl)
      .then(data => set({ data, status: 'ready' }), () => set({ status: 'error' }))
      .finally(() => { loading = null; });
    return loading;
  },
  loadNames: async (fetchImpl = fetch) => {
    if (get().namesStatus === 'loading' || get().namesStatus === 'ready') return;
    set({ namesStatus: 'loading' });
    try {
      await get().load(fetchImpl);
      const index = get().data?.index;
      if (!index) throw new Error('The orbits did not load.');
      set({ names: readNames(await (await getFile(index.names.file, fetchImpl)).text(), index.count), namesStatus: 'ready' });
    } catch {
      set({ namesStatus: 'error' });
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

/** Camera pivots are body ids. A picked object takes part as `object:<number>`, which no catalogue body uses. */
export const objectPivot = (object: number) => `object:${object}`;
export const pivotObject = (id: string): number | null => (id.startsWith('object:') ? Number(id.slice(7)) : null);

/** A click on a dot: select it where it is. */
export function pickObject(object: number): void {
  usePopulations.setState({ failedLink: null });
  useUiStore.getState().setDrawerOpen(false);
  useSelectionStore.getState().selectObject(object);
  void usePopulations.getState().loadNames();
}

/** A search result or a link: switch the object's group on, select it and, unless told otherwise, turn the camera to it. */
export function showObject(object: number, centre = true): void {
  const { data, shown, setShown } = usePopulations.getState();
  if (!data) return;
  const { id } = groupOf(data.index, object);
  if (!shown.has(id)) setShown([...shown, id]);
  pickObject(object);
  if (!centre) return;
  useViewStore.getState().setView('orbit');
  useViewStore.getState().requestFocus(objectPivot(object));
}

/** `obj=20099942`: opens on one object once its name is known. An unknown number changes nothing. */
export async function openLinkedObject(spkid: number, centre: boolean): Promise<void> {
  const before = useSelectionStore.getState();
  usePopulations.setState({ failedLink: null });
  await usePopulations.getState().loadNames();
  const { names } = usePopulations.getState();
  if (!names) {
    usePopulations.setState({ failedLink: { spkid, centre } });
    return;
  }
  const object = findSpkId(names, spkid);
  const now = useSelectionStore.getState();
  // The reader may have picked something else while the files were loading.
  if (object === null || now.selectedId !== before.selectedId || now.objectId !== before.objectId) return;
  showObject(object, centre);
}
