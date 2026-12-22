import { useCatalogStore } from '../state/catalogStore';
import { craftOf, useSpacecraft } from '../state/spacecraftStore';

/** The Spacecraft switches in Layers. */
export function SpacecraftControls() {
  const catalog = useCatalogStore(s => s.catalog);
  const { shown, status, toggle, setShown, load } = useSpacecraft();
  const craft = catalog ? craftOf(catalog) : [];
  const failed = craft.filter(b => shown.has(b.id) && status[b.id] === 'error');
  const all = craft.length > 0 && craft.every(b => shown.has(b.id));
  return <fieldset className="populations">
    <legend>Spacecraft</legend>
    {catalog && !craft.length && <p role="alert">Could not load the spacecraft. Reload the page to try again.</p>}
    {craft.length > 0 && <label className="toggle">
      <input type="checkbox" checked={all} onChange={() => setShown(all ? [] : craft.map(b => b.id))} />All spacecraft
    </label>}
    {craft.map(b => <label className="toggle" key={b.id}>
      <input type="checkbox" checked={shown.has(b.id)} onChange={() => toggle(b.id)} />
      <span className="populations__dot populations__dot--craft" aria-hidden="true" style={{ background: b.display.color }} />
      {b.name}
    </label>)}
    {craft.some(b => shown.has(b.id) && status[b.id] === 'loading') && <p role="status">Loading paths…</p>}
    {failed.length > 0 && <p role="alert">Could not load {failed.map(b => b.name).join(', ')}. <button type="button" onClick={() => failed.forEach(b => void load(b.id))}>Retry</button></p>}
    {craft.some(b => shown.has(b.id)) && <div className="populations__note">
      <p>The line is bright where the spacecraft has been, faint where it will go, and dashed where JPL predicts it. A spacecraft is drawn only during its mission. Click one for its story.</p>
    </div>}
  </fieldset>;
}
