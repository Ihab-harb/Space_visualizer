import { z } from 'zod';
import { hasGround } from '../camera/navigation';
import { populationIds } from '../core/populations/schema';
import { filterCatalog, filtersSchema, writeFilters, type BodyFilters } from '../core/catalog/bodyFilters';
import type { Catalog } from '../core/catalog/catalog';
import { SMALL_FILTERS, type SmallFilter } from '../core/catalog/smallBodyFilter';
import { clearLinkedTarget } from './catalogFilters';
import { layerIds, useLayers } from './layers';
import { usePopulations } from './populationStore';
import { useSelectionStore } from './selectionStore';
import { useSpacecraft } from './spacecraftStore';
import { useTimeStore } from './timeStore';
import { useUiStore } from './uiStore';
import { useViewStore } from './viewStore';

export const presetSchema = z.strictObject({
  name: z.string().trim().min(1).max(48),
  filters: filtersSchema,
  group: z.enum(Object.keys(SMALL_FILTERS) as SmallFilter[]),
  hidden: z.array(z.enum(layerIds)),
  /** Missing in presets saved before M5: loading one leaves the dots as they are. */
  populations: z.array(z.enum(populationIds)).optional(),
  /** Missing in presets saved before M6. */
  spacecraft: z.array(z.string().regex(/^[a-z0-9-]+$/)).optional(),
  camera: z.enum(['orbit', 'follow', 'top', 'ground', 'fly']),
  target: z.string().regex(/^[a-z0-9-]+$/).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});
export type FilterPreset = z.infer<typeof presetSchema>;

export const builtInPresets: FilterPreset[] = [
  { name: 'Inner planets', filters: { categories: ['star', 'planet'], distance: { max: 2 } },
    group: 'all', hidden: ['moon-orbits'], camera: 'top', target: 'sun' },
  { name: 'Moons of Jupiter', filters: { parent: 'jupiter' },
    group: 'all', hidden: ['orbits'], camera: 'top' },
  { name: 'Comets', filters: { categories: ['comet'] },
    group: 'comet', hidden: ['moon-orbits'], camera: 'top' },
];

const STORAGE_KEY = 'space-visualizer.filter-presets.v1';

function decodeRecords(text: string | null): unknown[] {
  if (!text) return [];
  try {
    const data: unknown = JSON.parse(text);
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

const readable = (records: unknown[]) => records.flatMap(item => {
  const parsed = presetSchema.safeParse(item);
  return parsed.success ? [parsed.data] : [];
});

export const decodePresets = (text: string | null): FilterPreset[] => readable(decodeRecords(text));

export function loadPresets() {
  try { return decodePresets(window.localStorage.getItem(STORAGE_KEY)); }
  catch { return []; }
}

// Another tab may have saved since this one read the list. Each change reads storage again and touches one entry,
// so other presets stay, and so do records that this version cannot read.
export function savePreset(preset: FilterPreset): 'saved' | 'taken' | 'failed' {
  try {
    const records = decodeRecords(window.localStorage.getItem(STORAGE_KEY));
    const name = preset.name.toLowerCase();
    if ([...builtInPresets, ...readable(records)].some(p => p.name.toLowerCase() === name)) return 'taken';
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...records, preset]));
    return 'saved';
  } catch { return 'failed'; }
}

export function removePreset(name: string): boolean {
  try {
    const records = decodeRecords(window.localStorage.getItem(STORAGE_KEY));
    const kept = records.filter(item => !readable([item]).some(p => p.name === name));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
    return true;
  } catch { return false; }
}

export function capturePreset(name: string, filters: BodyFilters, group: SmallFilter): FilterPreset {
  const { view, latitude, longitude } = useViewStore.getState();
  return {
    name, filters, group, camera: view,
    hidden: [...useLayers.getState().hidden],
    populations: [...usePopulations.getState().shown],
    spacecraft: [...useSpacecraft.getState().shown],
    target: useSelectionStore.getState().selectedId ?? undefined,
    ...(view === 'ground' ? { latitude, longitude } : {}),
  };
}

export function writePresetLink(p: URLSearchParams, preset: FilterPreset) {
  clearLinkedTarget(p);
  for (const key of ['small', 'lat', 'lon', 'hide', 'pop', 'craft', 'obj']) p.delete(key);
  writeFilters(p, preset.filters);
  if (preset.group !== 'all') p.set('small', preset.group);
  if (preset.target) p.set('target', preset.target);
  if (preset.hidden.length) p.set('hide', preset.hidden.join(','));
  if (preset.populations?.length) p.set('pop', preset.populations.join(','));
  if (preset.spacecraft?.length) p.set('craft', preset.spacecraft.join(','));
  p.set('cam', preset.camera);
  if (preset.camera === 'ground') {
    p.set('lat', String(preset.latitude ?? 0));
    p.set('lon', String(preset.longitude ?? 0));
  }
}

export function applyPreset(catalog: Catalog, preset: FilterPreset) {
  const { filters, group, hidden } = preset;
  const visible = filterCatalog(catalog, filters, group, useTimeStore.getState().jdTdb);
  const body = preset.target ? visible.bodyById.get(preset.target) : undefined;
  const camera = (preset.camera === 'ground' && !hasGround(body)) || (preset.camera === 'follow' && !body)
    ? 'orbit' : preset.camera;
  const view = useViewStore.getState();
  useLayers.getState().setFilters(filters, group);
  useLayers.getState().setHidden(hidden);
  if (preset.populations) usePopulations.getState().setShown(preset.populations);
  if (preset.spacecraft) useSpacecraft.getState().setShown(preset.spacecraft);
  useUiStore.getState().setDrawerOpen(false);
  useSelectionStore.getState().select(body?.id ?? null);
  view.setView(camera);
  if (camera === 'ground') view.setSite(preset.latitude ?? 0, preset.longitude ?? 0);
  if (camera === 'top') view.fit();
  else if (body) view.requestCameraOverride({ targetId: body.id });
  else if (camera === 'orbit') view.requestCameraOverride({ targetId: 'sun', distanceKm: 2.2e9 });
  const url = new URL(window.location.href);
  writePresetLink(url.searchParams, { ...preset, camera, target: body?.id, populations: [...usePopulations.getState().shown], spacecraft: [...useSpacecraft.getState().shown] });
  window.history.replaceState(window.history.state, '', url);
}
