import { matchesSmallFilter, parseSmallFilter, SMALL_FILTERS, type SmallFilter } from '../core/catalog/smallBodyFilter';
import { hasGround } from '../camera/navigation';
import { useCatalogStore } from '../state/catalogStore';
import { useSelectionStore } from '../state/selectionStore';
import { LAYERS, layerIds, useLayers } from '../state/layers';
import { useEffect, useRef } from 'react';
import type { QualityLevel, QualityMode } from '../render/quality';
import { useRenderStore } from '../state/renderStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';

const MODE_LABEL: Record<QualityMode, string> = { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' };
const LEVEL_LABEL: Record<QualityLevel, string> = { high: 'High', medium: 'Medium', low: 'Low' };

/** CSS custom property the drawer uses to sit below this panel, whose height grows when its controls wrap. */
export const CONTROL_PANEL_BOTTOM_VAR = '--control-panel-bottom';

/** Applies a typed site coordinate (on Enter or on leaving the box) and shows the stored, normalised value. */
function commitSite(input: HTMLInputElement, which: 'latitude' | 'longitude') {
  const view = useViewStore.getState();
  const value = input.valueAsNumber;
  if (Number.isFinite(value)) view.setSite(which === 'latitude' ? value : view.latitude, which === 'longitude' ? value : view.longitude);
  input.value = String(useViewStore.getState()[which]);
}

export function ControlPanel() {
  const selected = useSelectionStore(s => s.selectedId);
  const body = useCatalogStore(s => selected ? s.catalog?.bodyById.get(selected) : undefined);
  const latitude = useViewStore(s => s.latitude);
  const longitude = useViewStore(s => s.longitude);
  const view = useViewStore((s) => s.view);
  const setView = useViewStore((s) => s.setView);
  const style = useViewStore(s => s.style);
  const setStyle = useViewStore(s => s.setStyle);
  const coRotate = useViewStore((s) => s.coRotate);
  const toggleCoRotate = useViewStore((s) => s.toggleCoRotate);
  const scaleMode = useViewStore((s) => s.scaleMode);
  const setScaleMode = useViewStore((s) => s.setScaleMode);
  const mode = useRenderStore((s) => s.mode);
  const level = useRenderStore((s) => s.level);
  const setMode = useRenderStore((s) => s.setMode);
  const effects = useRenderStore((s) => s.effects);
  const toggleEffects = useRenderStore((s) => s.toggleEffects);
  const controlsOpen = useUiStore((s) => s.controlsOpen);
  const toggleControls = useUiStore((s) => s.toggleControls);

  const { hidden, toggle, smallFilter, setSmallFilter } = useLayers();
  const changeFilter = (value: SmallFilter) => {
    const url = new URL(window.location.href);
    if (value === 'all') url.searchParams.delete('small');
    else url.searchParams.set('small', value);
    const linked = useCatalogStore.getState().catalog?.bodyById.get(url.searchParams.get('target') ?? '');
    if (linked && !matchesSmallFilter(linked, value)) {
      for (const key of ['target', 'dist', 'az', 'azSun', 'el', 'explore', 'view', 'feature', 'chapter']) url.searchParams.delete(key);
    }
    if (body && !matchesSmallFilter(body, value)) {
      useSelectionStore.getState().select(null);
      useUiStore.getState().setDrawerOpen(false);
      if (view === 'follow' || view === 'ground') setView('orbit');
    }
    useSelectionStore.getState().hover(null);
    setSmallFilter(value);
    if (view === 'top') useViewStore.getState().fit();
    window.history.replaceState(window.history.state, '', url);
  };
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const publish = () => root.setProperty(CONTROL_PANEL_BOTTOM_VAR, `${Math.round(el.getBoundingClientRect().bottom)}px`);
    publish();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.removeProperty(CONTROL_PANEL_BOTTOM_VAR);
    };
  }, []);

  return (
    <nav ref={ref} className={controlsOpen ? 'glass control-panel is-open' : 'glass control-panel'} aria-label="Controls">
      <button type="button" className="control-panel__toggle" aria-expanded={controlsOpen} onClick={toggleControls}>
        Controls
      </button>
      <div className="control-panel__body">
        <div className="group">
          <span className="group__label">View</span>
          <div className="segmented" role="group" aria-label="Camera view">
            <button type="button" aria-pressed={view === 'orbit'} onClick={() => setView('orbit')} title="Rotate, zoom and pan around a point (key 1)">Orbit</button>
            <button type="button" aria-pressed={view === 'follow'} onClick={() => setView('follow')} title="Fly to the selected body and track it (key 2)">Follow</button>
            <button type="button" aria-pressed={view === 'top'} onClick={() => setView('top')} title="Look down from ecliptic north (key 3)">Top-down</button>
            <button type="button" disabled={!hasGround(body)} aria-pressed={view === 'ground'} onClick={() => setView('ground')} title="Look from the selected surface (key 4)">From-body</button>
            <button type="button" aria-pressed={view === 'fly'} onClick={() => setView('fly')} title="Fly freely (key 5)">Fly</button>
          </div>
          {view === 'ground' && <div className="site-controls">
            <label>Latitude (°) <input type="number" min="-90" max="90" step="any" defaultValue={latitude}
              onBlur={e => commitSite(e.currentTarget, 'latitude')} onKeyDown={e => { if (e.key === 'Enter') commitSite(e.currentTarget, 'latitude'); }} /></label>
            <label>Longitude E (°) <input type="number" step="any" defaultValue={longitude}
              onBlur={e => commitSite(e.currentTarget, 'longitude')} onKeyDown={e => { if (e.key === 'Enter') commitSite(e.currentTarget, 'longitude'); }} /></label>
          </div>}
          {view === 'top' && <button type="button" onClick={() => useViewStore.getState().fit()}>Fit</button>}
          {view === 'follow' && (
            <label className="toggle">
              <input type="checkbox" checked={coRotate} onChange={toggleCoRotate} />
              Rotate with body
            </label>
          )}
        </div>
        <div className="group">
          <span className="group__label">Style</span>
          <div className="segmented" role="group" aria-label="Style">
            <button type="button" aria-pressed={style === 'realistic'} onClick={() => setStyle('realistic')} title="Official NASA/USGS/STScI imagery (key S)">Realistic</button>
            <button type="button" aria-pressed={style === 'exhibit'} onClick={() => setStyle('exhibit')} title="Stylized models built from official elevation and colour data (key S)">Exhibit</button>
          </div>
        </div>
        <div className="group">
          <span className="group__label">Scale</span>
          <div className="segmented" role="group" aria-label="Scale">
            <button type="button" aria-pressed={scaleMode === 'readable'} onClick={() => setScaleMode('readable')} title="Bodies never shrink below a few pixels">Readable</button>
            <button type="button" aria-pressed={scaleMode === 'true'} onClick={() => setScaleMode('true')} title="Real sizes; labels keep bodies findable">True scale</button>
          </div>
        </div>
        <div className="group">
          <span className="group__label">Quality</span>
          <div className="segmented" role="group" aria-label="Quality">
            {(['auto', 'high', 'medium', 'low'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} title="Rendering quality; Auto adapts to your frame rate (key Q cycles)">
                {m === 'auto' && mode === 'auto' ? `Auto · ${LEVEL_LABEL[level]}` : MODE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <label className="toggle" title="Bloom stays on; god rays, lens flare, depth of field, grain and the other camera effects switch off (key E)">
          <input type="checkbox" checked={effects} onChange={toggleEffects} />
          Camera effects
        </label>
        <details className="layer-controls">
          <summary><span>Layers</span>{smallFilter !== 'all' && <span className="active-small-filter"> · {SMALL_FILTERS[smallFilter]}</span>}</summary>
          <div>{layerIds.map(id => <label className="toggle" key={id}>
            <input type="checkbox" checked={!hidden.has(id)} onChange={() => toggle(id)} />{LAYERS[id]}
          </label>)}</div>
          <label className="small-filter">Small bodies
            <select value={smallFilter} onChange={e => changeFilter(parseSmallFilter(e.currentTarget.value))}>
              {Object.entries(SMALL_FILTERS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        </details>
        <p className="control-panel__hint">{view === 'fly'
          ? 'WASD move · R/V up/down · Shift faster · arrows or drag look · Q quality · E effects · F facts · X explore · T tour'
          : '1–5 view · Q quality · E effects · F facts · X explore · T tour · drag, right-drag and scroll to move · S style'}</p>
      </div>
    </nav>
  );
}
