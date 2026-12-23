import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import { searchCatalog } from '../core/catalog/search';
import { searchObjects } from '../core/populations/details';
import { POPULATIONS } from '../core/populations/schema';
import { useExploreStore } from '../state/exploreStore';
import { showObject, usePopulations } from '../state/populationStore';
import { useSelectionStore } from '../state/selectionStore';
import { isDialogOpen, isTypingTarget } from './keyTargets';

interface Row { key: string; name: string; group: string; detail?: string; choose(): void }

export function CatalogSearch({ catalog }: { catalog: Catalog }) {
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const index = usePopulations(s => s.data?.index);
  const names = usePopulations(s => s.names);
  const namesStatus = usePopulations(s => s.namesStatus);
  const text = query.trim();

  const rows = useMemo((): Row[] => {
    const found: Row[] = searchCatalog(catalog.search, query).map(r => ({
      key: `${r.bodyId} ${r.featureId ?? ''}`, name: r.name, group: r.group,
      ...(r.featureId ? { detail: catalog.bodyById.get(r.bodyId)?.name } : {}),
      choose: () => {
        useSelectionStore.getState().select(r.bodyId);
        const explore = useExploreStore.getState();
        if (r.featureId && explore.enter(r.bodyId)) explore.selectFeature(r.featureId);
      },
    }));
    if (!index || !names) return found;
    return [...found, ...searchObjects(index, names, query).map(m => ({
      key: `object ${m.object}`, name: m.name, group: POPULATIONS[m.group.id].name, choose: () => showObject(m.object),
    }))];
  }, [catalog, query, index, names]);
  // The names are a separate download, so the reader asks for it. Its row gives way to the results.
  const offer = !names && text.length >= 2 && namesStatus !== 'loading';
  const count = rows.length + (offer ? 1 : 0);

  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target) || isDialogOpen() || useExploreStore.getState().active) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open, listId]);
  const choose = (i: number) => {
    const row = rows[i];
    if (!row) {
      if (offer) void usePopulations.getState().loadNames();
      return;
    }
    setOpen(false);
    setQuery('');
    setActive(0);
    input.current?.blur();
    row.choose();
  };
  const option = (i: number) => ({
    id: `${listId}-${i}`, role: 'option', 'aria-selected': i === active, onClick: () => choose(i),
    // Keep the focus in the box, or the list would close before the click.
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  });

  return <div className="catalog-search">
    <input ref={input} type="search" role="combobox" aria-label="Search bodies and places" placeholder="Search bodies and places"
      aria-keyshortcuts="/" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active < count ? `${listId}-${active}` : undefined} value={query}
      onFocus={() => {
        setOpen(true);
        // With dots on screen the reader is already working with these objects.
        if (usePopulations.getState().shown.size) void usePopulations.getState().loadNames();
      }} onBlur={() => setOpen(false)}
      onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
      onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.current?.blur(); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setOpen(true);
          setActive(i => Math.max(0, Math.min(count - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
        }
        // An empty box lists everything to browse; Enter there picks nothing.
        if (e.key === 'Enter' && text && active < count) { e.preventDefault(); choose(active); }
      }} />
    {open && <div className="catalog-search__results">
      <div id={listId} role="listbox" aria-label="Search results">
        {Array.from(new Set(rows.map(row => row.group))).map(group => <div key={group} role="group" aria-label={group}>
          <div className="group__label" aria-hidden="true">{group}</div>
          {rows.map((row, i) => row.group === group && <div key={row.key} {...option(i)}>
            {row.name}{row.detail && <small>{row.detail}</small>}
          </div>)}
        </div>)}
        {offer && <div {...option(rows.length)} className="catalog-search__more">Search asteroids and comets for “{text}”</div>}
      </div>
      {namesStatus === 'error' && offer && <div role="alert">Could not load the names. Choose the last row to try again.</div>}
      {namesStatus === 'loading' && text.length >= 2 ? <div role="status">Loading asteroid and comet names…</div>
        : !count && <div role="status">No matching bodies or places</div>}
    </div>}
  </div>;
}
