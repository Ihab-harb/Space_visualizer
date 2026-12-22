import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { filterCatalog, ranges, type BodyFilters } from '../core/catalog/bodyFilters';
import type { Catalog } from '../core/catalog/catalog';
import { BODY_CATEGORIES, type BodyCategory } from '../core/catalog/schema';
import { parseSmallFilter, SMALL_FILTERS, subsetCatalog, type SmallFilter } from '../core/catalog/smallBodyFilter';
import { FilterPresets } from './FilterPresets';
import { changeFilters } from '../state/catalogFilters';
import { useCatalogStore } from '../state/catalogStore';
import { useLayers } from '../state/layers';
import { useUiStore } from '../state/uiStore';
import { useTimeStore } from '../state/timeStore';

const labels = { radius: 'Radius (km)', distance: 'Sun distance (AU)', period: 'Orbital period (days)', year: 'Discovery year' };
const categoryNames: Record<BodyCategory, string> = {
  star: 'Stars', planet: 'Planets', 'dwarf-planet': 'Dwarf planets', moon: 'Moons',
  asteroid: 'Asteroids', comet: 'Comets', spacecraft: 'Spacecraft',
};

interface Draft { filters: BodyFilters; group: SmallFilter; error?: string }

function readDraft(form: HTMLFormElement, categories: BodyCategory[]): Draft {
  const fields = new FormData(form);
  const group = parseSmallFilter(String(fields.get('small')));
  const filters: BodyFilters = {};
  const included = categories.filter(c => fields.has(c));
  if (included.length !== categories.length) filters.categories = included;
  let error: string | undefined;
  for (const key of ranges) {
    const read = (side: string) => {
      const input = form.elements.namedItem(key + side) as HTMLInputElement;
      if (!input.validity.valid) error = 'Check the value for ' + labels[key].toLowerCase() + '.';
      return input.value === '' ? undefined : input.valueAsNumber;
    };
    const min = read('Min'), max = read('Max');
    if (min === undefined && max === undefined) continue;
    if (min !== undefined && max !== undefined && min > max) error = labels[key] + ' minimum exceeds maximum.';
    filters[key] = { min, max };
  }
  const parent = fields.get('parent');
  if (parent) filters.parent = String(parent);
  const unknown = [...ranges, 'parent' as const].filter(key => filters[key] && fields.has(key + 'Unknown'));
  if (unknown.length) filters.unknown = unknown;
  return { filters, group, error };
}

function FilterDialog({ catalog: everything, close }: { catalog: Catalog; close(): void }) {
  // The spacecraft have their own switches, and no filter touches them.
  const catalog = useMemo(() => subsetCatalog(everything, everything.bodies.filter(b => b.category !== 'spacecraft')), [everything]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Draft>(() => ({ filters: useLayers.getState().filters, group: useLayers.getState().smallFilter }));
  const { filters, group, error } = draft;
  const categories = BODY_CATEGORIES.filter(c => catalog.bodies.some(b => b.category === c));
  const matches = useTimeStore(s => error ? 0 : filterCatalog(catalog, filters, group, s.jdTdb).bodies.length);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function finish() {
    close();
    const ui = useUiStore.getState();
    if (ui.controlsOpen) {
      ui.toggleControls();
      document.querySelector<HTMLButtonElement>('.control-panel__toggle')?.focus();
    }
  }
  function apply(next: BodyFilters, small: SmallFilter) {
    changeFilters(next, small);
    finish();
  }
  return createPortal(
    <dialog ref={dialog} className="filter-dialog" aria-labelledby="filter-title" onCancel={close}
      onKeyDown={event => event.stopPropagation()}>
      <header>
        <h2 id="filter-title">Filter bodies</h2>
        <button type="button" aria-label="Close filters" onClick={close}>×</button>
      </header>
      <div className="filter-scroll">
        <FilterPresets catalog={catalog} filters={filters} group={group} invalid={!!error} close={finish} />
        <form id="body-filters" onChange={e => setDraft(readDraft(e.currentTarget, categories))}
          onSubmit={e => { e.preventDefault(); if (!error) apply(filters, group); }}>
          <fieldset>
            <legend>Categories</legend>
            <div className="filter-categories">
              {categories.map(c => <label key={c}><input type="checkbox" name={c}
                defaultChecked={!filters.categories || filters.categories.includes(c)} />{categoryNames[c]}</label>)}
            </div>
          </fieldset>
          <label className="filter-pair">Small bodies
            <select name="small" defaultValue={group}>
              {Object.entries(SMALL_FILTERS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <div className="filter-ranges">
            <div className="filter-row group__label" aria-hidden="true">
              <span>Property</span><span>Min</span><span>Max</span><span>Include unknown</span>
            </div>
            {ranges.map(key => <div key={key} className="filter-row">
              <span>{labels[key]}</span>
              {(['Min', 'Max'] as const).map(side => <input key={side} name={key + side} type="number" min="0"
                max={key === 'year' ? 9999 : undefined} step={key === 'year' ? 1 : 'any'} placeholder="Any"
                aria-label={(side === 'Min' ? 'Minimum ' : 'Maximum ') + labels[key].toLowerCase()}
                defaultValue={filters[key]?.[side === 'Min' ? 'min' : 'max']} />)}
              <input type="checkbox" name={key + 'Unknown'} aria-label={'Include unknown ' + labels[key].toLowerCase()}
                defaultChecked={filters.unknown?.includes(key)} />
            </div>)}
            <div className="filter-row">
              <label htmlFor="filter-parent">Parent body</label>
              <select name="parent" id="filter-parent" defaultValue={filters.parent ?? ''}>
                <option value="">Any parent</option>
                {catalog.bodies.filter(b => catalog.bodies.some(child => child.parentId === b.id))
                  .map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input type="checkbox" name="parentUnknown" aria-label="Include bodies without a parent" defaultChecked={filters.unknown?.includes('parent')} />
            </div>
          </div>
          <p>Distance follows the date. Radius uses the model shape. Leave ranges blank to include all values.</p>
        </form>
      </div>
      <footer>
        {error ? <strong role="alert">{error}</strong> : <strong role="status">{matches} of {catalog.bodies.length} bodies match</strong>}
        <button type="button" onClick={() => apply({}, 'all')}>Reset filters</button>
        <button className="primary" form="body-filters" type="submit" disabled={!!error}>Apply filters</button>
      </footer>
    </dialog>, document.body);
}

export function FilterButton({ count }: { count?: number }) {
  const catalog = useCatalogStore(s => s.catalog);
  const active = useLayers(s => s.smallFilter !== 'all' || Object.keys(s.filters).length > 0);
  const launch = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button ref={launch} type="button" className="filter-launch" aria-label="Filters" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      Filters{active && <span> · {count}</span>}
    </button>
    {open && catalog && <FilterDialog catalog={catalog} close={() => { setOpen(false); launch.current?.focus(); }} />}
  </>;
}
