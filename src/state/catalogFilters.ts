import { useLayoutEffect, useMemo, useRef } from 'react';
import { filterCatalog, writeFilters, type BodyFilters } from '../core/catalog/bodyFilters';
import type { Catalog } from '../core/catalog/catalog';
import { subsetCatalog, type SmallFilter } from '../core/catalog/smallBodyFilter';
import { useCatalogStore } from './catalogStore';
import { useLayers } from './layers';
import { useSelectionStore } from './selectionStore';
import { useSpacecraft } from './spacecraftStore';
import { useTimeStore } from './timeStore';
import { useTourStore } from './tourStore';
import { useUiStore } from './uiStore';
import { useViewStore } from './viewStore';

export function clearLinkedTarget(params: URLSearchParams) {
  for (const key of ['target', 'dist', 'az', 'azSun', 'el', 'explore', 'view', 'feature', 'chapter']) params.delete(key);
  if (['follow', 'ground'].includes(params.get('cam') ?? '')) params.delete('cam');
}

export function changeFilters(filters: BodyFilters, group: SmallFilter) {
  const catalog = useCatalogStore.getState().catalog;
  if (!catalog) return;
  const url = new URL(window.location.href);
  writeFilters(url.searchParams, filters);
  if (group === 'all') url.searchParams.delete('small');
  else url.searchParams.set('small', group);
  const linked = url.searchParams.get('target');
  if (linked && !filterCatalog(catalog, filters, group, useTimeStore.getState().jdTdb).bodyById.has(linked)) {
    clearLinkedTarget(url.searchParams);
  }
  window.history.replaceState(window.history.state, '', url);
  useLayers.getState().setFilters(filters, group);
  // An edited filter frames its result. A result that changes with time is left to CameraSystem.
  useViewStore.getState().fit();
}

/** Leaves out the spacecraft that are switched off. Search still finds them, and choosing one switches it on. */
function withoutHiddenCraft(catalog: Catalog, shown: ReadonlySet<string>): Catalog {
  const bodies = catalog.bodies.filter(b => b.category !== 'spacecraft' || shown.has(b.id));
  return bodies.length === catalog.bodies.length ? catalog : { ...subsetCatalog(catalog, bodies), search: catalog.search };
}

// Give React a stable snapshot for as long as the matching set stays the same.
// Only a distance constraint needs positions as the clock advances.
function visibleSelector(catalog: Catalog | null, filters: BodyFilters, group: SmallFilter, shown: ReadonlySet<string>) {
  let last: Catalog | null = null;
  let date: number | undefined;
  return ({ jdTdb }: { jdTdb: number }) => {
    if (!catalog) return null;
    if (last && (!filters.distance || date === jdTdb)) return last;
    date = jdTdb;
    const next = withoutHiddenCraft(filterCatalog(catalog, filters, group, jdTdb), shown);
    if (last && last.bodies.length === next.bodies.length && last.bodies.every((b, i) => next.bodies[i] === b)) return last;
    last = next;
    return next;
  };
}

export function useVisibleCatalog(catalog: Catalog | null) {
  const filters = useLayers(s => s.filters);
  const group = useLayers(s => s.smallFilter);
  const shown = useSpacecraft(s => s.shown);
  const select = useMemo(() => visibleSelector(catalog, filters, group, shown), [catalog, filters, group, shown]);
  const visible = useTimeStore(select);
  const previous = useRef<Catalog | null>(null);
  useLayoutEffect(() => {
    if (!visible) return;
    const selection = useSelectionStore.getState();
    const view = useViewStore.getState();
    // T can start the tour while the first catalogue is still loading.
    // A spacecraft's path arriving replaces the catalogue without changing what is in it.
    const same = previous.current?.bodies.length === visible.bodies.length && visible.bodies.every(b => previous.current!.bodyById.has(b.id));
    if (previous.current && !same && useTourStore.getState().active) {
      useTourStore.getState().stop();
    }
    previous.current = visible;
    if (selection.hoveredId && !visible.bodyById.has(selection.hoveredId)) selection.hover(null);
    if (selection.selectedId && !visible.bodyById.has(selection.selectedId)) {
      selection.select(null);
      useUiStore.getState().setDrawerOpen(false);
      if (view.view === 'follow' || view.view === 'ground') view.setView('orbit');
      if (view.view !== 'fly' && view.view !== 'top') view.requestCameraOverride({ targetId: 'sun', distanceKm: 2.2e9 });
    }
  }, [visible]);
  return visible;
}
