import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import { searchCatalog, type SearchResult } from '../core/catalog/search';
import { useExploreStore } from '../state/exploreStore';
import { useSelectionStore } from '../state/selectionStore';
import { isDialogOpen, isTypingTarget } from './keyTargets';

export function CatalogSearch({ catalog }: { catalog: Catalog }) {
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchCatalog(catalog.search, query), [catalog.search, query]);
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
  const choose = (result: SearchResult) => {
    setOpen(false);
    setQuery('');
    setActive(0);
    input.current?.blur();
    useSelectionStore.getState().select(result.bodyId);
    if (result.featureId) {
      const explore = useExploreStore.getState();
      explore.enter(result.bodyId);
      explore.selectFeature(result.featureId);
    }
  };

  return <div className="catalog-search">
    <input ref={input} type="search" role="combobox" aria-label="Search bodies and places" placeholder="Search bodies and places"
      aria-keyshortcuts="/" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined} value={query}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
      onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.current?.blur(); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setOpen(true);
          setActive(i => Math.max(0, Math.min(results.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
        }
        // An empty box lists everything to browse; Enter there picks nothing.
        if (e.key === 'Enter' && query.trim() && results[active]) { e.preventDefault(); choose(results[active]); }
      }} />
    {open && <div className="catalog-search__results">
      <div id={listId} role="listbox" aria-label="Search results">
        {Array.from(new Set(results.map(row => row.group))).map(group => <div key={group} role="group" aria-label={group}>
          <div className="group__label" aria-hidden="true">{group}</div>
          {results.map((row, i) => row.group === group && <div key={i} id={`${listId}-${i}`} role="option"
            aria-selected={i === active} onMouseDown={e => e.preventDefault()} onClick={() => choose(row)}>
            {row.name}{row.featureId && <small>{catalog.bodyById.get(row.bodyId)?.name}</small>}
          </div>)}
        </div>)}
      </div>
      {!results.length && <div role="status">No matching bodies or places</div>}
    </div>}
  </div>;
}
