import { create } from 'zustand';
import { withBody, type Catalog } from '../core/catalog/catalog';
import type { Body, TrajectoryOrbit } from '../core/catalog/schema';
import { NO_MODEL } from '../core/ephemeris/types';
import { systemState } from '../core/ephemeris/system';
import { decodePath } from '../core/spacecraft/path';
import { momentView } from '../core/spacecraft/view';
import { isNarrow } from '../ui/explore/narrowViewport';
import { useCatalogStore } from './catalogStore';
import { useSelectionStore } from './selectionStore';
import { useTimeStore } from './timeStore';
import { useTourStore } from './tourStore';
import { useUiStore } from './uiStore';
import { useViewStore } from './viewStore';

export type Craft = Body & { orbit: TrajectoryOrbit; mission: NonNullable<Body['mission']> };
export const isCraft = (body: Body | null | undefined): body is Craft => body?.orbit.type === 'trajectory' && !!body.mission;
export const craftOf = (catalog: Catalog): Craft[] => catalog.bodies.filter(isCraft);

interface SpacecraftState {
  shown: ReadonlySet<string>;
  /** How each path file is doing. A spacecraft that was never shown has no entry. */
  status: Readonly<Record<string, 'loading' | 'ready' | 'error'>>;
  toggle(id: string): void;
  setShown(ids: readonly string[]): void;
  load(id: string, fetchImpl?: typeof fetch): Promise<void>;
}

const loading = new Map<string, Promise<void>>();

function findCraft(id: string): Craft | undefined {
  const body = useCatalogStore.getState().catalog?.bodyById.get(id);
  return isCraft(body) ? body : undefined;
}

async function fetchPath(craft: Craft, fetchImpl: typeof fetch): Promise<void> {
  const { table: { file }, arcs } = craft.orbit;
  const response = await fetchImpl(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Could not load data/${file} (HTTP ${response.status}).`);
  const last = arcs.at(-1)!;
  const path = decodePath(await response.arrayBuffer(), last.first + last.count);
  const { catalog } = useCatalogStore.getState();
  if (catalog) useCatalogStore.setState({ catalog: withBody(catalog, { ...craft, orbit: { ...craft.orbit, path } }) });
}

/** No path is downloaded until its spacecraft is first shown. */
export const useSpacecraft = create<SpacecraftState>()((set, get) => ({
  shown: new Set(),
  status: {},
  toggle: id => {
    const shown = new Set(get().shown);
    if (!shown.delete(id)) shown.add(id);
    get().setShown([...shown]);
  },
  setShown: ids => {
    set({ shown: new Set(ids) });
    // After a failure too, so the next switch recovers without the Retry button.
    for (const id of ids) void get().load(id);
  },
  load: (id, fetchImpl = fetch) => {
    const craft = findCraft(id);
    if (!craft || craft.orbit.path) return Promise.resolve();
    const running = loading.get(id);
    if (running) return running;
    const report = (status: 'loading' | 'ready' | 'error') => set(s => ({ status: { ...s.status, [id]: status } }));
    report('loading');
    const run = fetchPath(craft, fetchImpl).then(() => report('ready'), () => report('error')).finally(() => loading.delete(id));
    loading.set(id, run);
    return run;
  },
}));

/** True until the path has arrived or failed. The camera waits: before that the spacecraft has no place to look at. */
export function pathPending(body: Body | undefined): boolean {
  return isCraft(body) && !body.orbit.path && useSpacecraft.getState().status[body.id] !== 'error';
}

// One place: whatever selects a spacecraft (search, a link, a label, a preset) also shows it. It stays until switched off.
useSelectionStore.subscribe(({ selectedId }, before) => {
  if (!selectedId || selectedId === before.selectedId || !findCraft(selectedId)) return;
  const { shown, setShown, load } = useSpacecraft.getState();
  if (shown.has(selectedId)) void load(selectedId);
  else setShown([...shown, selectedId]);
});

/** `craft=all`, or a comma list. Unknown names are ignored. */
export function parseSpacecraft(value: string, catalog: Catalog): string[] {
  const asked = new Set(value.split(','));
  return craftOf(catalog).map(b => b.id).filter(id => value === 'all' || asked.has(id));
}

/** Choose a spacecraft and turn the camera to it. */
export function showCraft(id: string): void {
  useTourStore.getState().stop();
  useSelectionStore.getState().select(id);
  useViewStore.getState().setView('orbit');
  useViewStore.getState().requestFocus(id);
}

/** Go to a moment of a mission: its date, paused, with the spacecraft in front of the body it is about. */
export async function showMoment(id: string, momentId: string): Promise<void> {
  const moment = findCraft(id)?.mission.moments.find(m => m.id === momentId);
  if (!moment) return;
  useTourStore.getState().stop();
  const time = useTimeStore.getState();
  time.setPlaying(false);
  time.setJdTdb(moment.jdTdb);
  useSelectionStore.getState().select(id);
  useUiStore.getState().setDrawerOpen(false);
  const view = useViewStore.getState();
  view.setView('orbit');
  await useSpacecraft.getState().load(id);
  const { catalog } = useCatalogStore.getState();
  // The reader may have moved on while the path was loading.
  if (!catalog || useSelectionStore.getState().selectedId !== id || useTimeStore.getState().jdTdb !== moment.jdTdb) return;
  const states = systemState(catalog.bodies, catalog.ephemerisTables, moment.jdTdb);
  const craft = states.get(id), body = states.get(moment.bodyId ?? '');
  // One request only: a focus in the same frame would replace the moment's own view.
  if (!craft || !body || craft.tableId === NO_MODEL || body.tableId === NO_MODEL) view.requestFocus(id);
  else view.requestCameraOverride({ targetId: id, ...momentView(craft.positionKm, body.positionKm, isNarrow()) });
}
