import { useRef, useState } from 'react';
import type { Catalog } from '../core/catalog/catalog';
import type { BodyFilters } from '../core/catalog/bodyFilters';
import type { SmallFilter } from '../core/catalog/smallBodyFilter';
import { applyPreset, builtInPresets, capturePreset, loadPresets, removePreset, savePreset, type FilterPreset } from '../state/filterPresets';

interface Props {
  catalog: Catalog;
  filters: BodyFilters;
  group: SmallFilter;
  invalid: boolean;
  close(): void;
}

export function FilterPresets({ catalog, filters, group, invalid, close }: Props) {
  const [saved, setSaved] = useState(loadPresets);
  const list = useRef<HTMLSelectElement>(null);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const choices = [...builtInPresets, ...saved];
  const preset = choices.find(p => p.name === selected);
  function load(p: FilterPreset) {
    applyPreset(catalog, p);
    close();
  }
  function save() {
    const title = name.trim();
    if (!title || invalid) return;
    const next = capturePreset(title, filters, group);
    const outcome = savePreset(next);
    if (outcome === 'taken') {
      setSaved(loadPresets());
      setMessage('That name is already in use. Choose another.');
      return;
    }
    if (outcome === 'failed') {
      setMessage('Browser storage is unavailable. You can still apply filters.');
      return;
    }
    load(next);
  }
  function remove() {
    if (!preset) return;
    if (!confirming) { setConfirming(true); return; }
    if (!removePreset(preset.name)) { setMessage('Could not update browser storage.'); return; }
    setSaved(loadPresets());
    // The Delete button goes away with the preset. Keep the focus in the window.
    list.current?.focus();
    setSelected('');
    setConfirming(false);
    setMessage('');
  }
  return <section className="filter-presets" aria-label="Filter presets">
    <div>
      <select ref={list} aria-label="Preset" value={selected} onChange={e => { setSelected(e.target.value); setConfirming(false); setMessage(''); }}>
        <option value="">Choose a preset</option>
        <optgroup label="Built in">{builtInPresets.map(p => <option key={p.name}>{p.name}</option>)}</optgroup>
        {!!saved.length && <optgroup label="Saved on this device">{saved.map(p => <option key={p.name}>{p.name}</option>)}</optgroup>}
      </select>
      <button type="button" disabled={!preset} onClick={() => preset && load(preset)}>Load</button>
      {preset && saved.includes(preset) && <button type="button" onClick={remove}>{confirming ? 'Confirm delete' : 'Delete'}</button>}
    </div>
    <details>
      <summary>Save a preset</summary>
      <p>Saves filters, layers, camera mode and selection on this device.</p>
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <input aria-label="Preset name" placeholder="Preset name" maxLength={48} value={name}
          onChange={e => { setName(e.target.value); setMessage(''); }} />
        <button type="submit" disabled={invalid || !name.trim()}>Save and apply</button>
      </form>
    </details>
    {message && <p role="alert">{message}</p>}
  </section>;
}
