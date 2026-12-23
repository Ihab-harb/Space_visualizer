import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { decodeAlbedo, decodeMissionShape } from '../core/catalog/missionShape';
import type { MissionShape, Source } from '../core/catalog/schema';
import { mountShape, shapeViews } from '../scene/missionShape';
import '../styles/missionShape.css';

type Props = { name: string; model: MissionShape; source: Source; maps?: Source };

export function ShapeButton(props: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>View 3D shape</button>
    {open && <ShapeDialog {...props} close={() => setOpen(false)} />}
  </>;
}

function ShapeDialog({ name, model, source, maps, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const viewer = useRef<ReturnType<typeof mountShape> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [layer, setLayer] = useState<'off' | 'loading' | 'on' | 'error'>('off');
  const albedo = useRef<Uint8Array | null>(null);
  const request = useRef<AbortController | null>(null);

  async function toggleAlbedo() {
    const ref = model.albedo;
    const scene = viewer.current;
    if (!ref || !scene || layer === 'loading') return;
    if (layer === 'on') {
      scene.albedo();
      setLayer('off');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      if (!albedo.current) {
        setLayer('loading');
        const response = await fetch(import.meta.env.BASE_URL + 'data/' + ref.file, { signal: controller.signal });
        if (!response.ok) throw Error('Missing albedo map');
        const grid = await decodeAlbedo(await response.arrayBuffer(), ref);
        if (request.current !== controller) return;
        albedo.current = grid;
      }
      scene.albedo(albedo.current);
      setLayer('on');
    } catch {
      if (request.current === controller) setLayer('error');
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) request.current = null;
    }
  }

  const points = useRef(new Map<number, { x: number; y: number }>()).current;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let active = true;
    async function load() {
      // Strict Mode replays effects. Skip a request if this mount already ended.
      await Promise.resolve();
      if (!active) return;
      const response = await fetch(import.meta.env.BASE_URL + 'data/' + model.file, { signal: controller.signal });
      if (!response.ok) throw Error('Missing shape model');
      const mesh = await decodeMissionShape(await response.arrayBuffer(), model);
      if (!active) return;
      const canvas = document.createElement('canvas');
      surface.current!.append(canvas);
      viewer.current = mountShape(canvas, mesh, model.number);
      setStatus('ready');
    }
    load().catch(() => {
      if (active) setStatus('error');
    }).finally(() => clearTimeout(timeout));
    const el = surface.current!;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      viewer.current?.magnify(Math.exp(-e.deltaY * .002));
    }
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', wheel);
      active = false;
      controller.abort();
      clearTimeout(timeout);
      request.current?.abort();
      request.current = null;
      viewer.current?.dispose();
      viewer.current = null;
      el.replaceChildren();
    };
  }, [model, attempt]);

  return createPortal(
    <dialog ref={dialog} className="shape-dialog" aria-labelledby="shape-title" onCancel={close}
      onKeyDown={e => e.stopPropagation()}>
      <header>
        <div>
          <span>{model.instrument} · {model.frame}</span>
          <h2 id="shape-title">{name} shape</h2>
        </div>
        <button type="button" aria-label="Close shape" onClick={close}>×</button>
      </header>
      <div className="shape-stage">
        {maps && model.albedo && (
          <button type="button" className="shape-albedo" aria-pressed={layer === 'on'}
            disabled={status !== 'ready'} aria-disabled={layer === 'loading' || undefined} onClick={toggleAlbedo}>
            <span className="albedo-indicator" aria-hidden="true" />{model.albedo.wavelengthNm} nm albedo
          </button>
        )}
        <div ref={surface} tabIndex={0} role="img" aria-label={'Interactive shape of ' + name} aria-describedby="shape-hint shape-light"
          onKeyDown={e => {
            const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
            const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
            if (!dx && !dy) return;
            e.preventDefault();
            viewer.current?.turn(dx * .2, dy * .2);
          }}
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            points.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }}
          onLostPointerCapture={e => points.delete(e.pointerId)}
          onPointerMove={e => {
            const last = points.get(e.pointerId);
            if (!last) return;
            const x = e.clientX, y = e.clientY;
            if (points.size === 1) {
              viewer.current?.turn((x - last.x) * .012, (y - last.y) * .012);
            } else if (points.size === 2) {
              const other = [...points.values()].find(p => p !== last)!;
              const previous = Math.hypot(other.x - last.x, other.y - last.y);
              if (previous > 0) viewer.current?.magnify(Math.hypot(other.x - x, other.y - y) / previous);
            }
            points.set(e.pointerId, { x, y });
          }} />
        {layer === 'loading' && <p role="status">Loading map…</p>}
        {status === 'loading' && <p role="status">Loading shape…</p>}
        {status === 'error' && <p role="alert">Could not display this shape.{' '}
          <button type="button" onClick={() => { surface.current?.focus(); setStatus('loading'); setAttempt(n => n + 1); }}>Retry</button>
        </p>}
      </div>
      <footer>
        <div className="shape-actions">
          {shapeViews.map(view => <button type="button" key={view} disabled={status !== 'ready'}
            onClick={() => viewer.current?.view(view)}>{view}</button>)}
          <button type="button" aria-label="Zoom out" disabled={status !== 'ready'} onClick={() => viewer.current?.magnify(.8)}>−</button>
          <button type="button" aria-label="Zoom in" disabled={status !== 'ready'} onClick={() => viewer.current?.magnify(1.25)}>+</button>
        </div>
        <p id="shape-hint">Drag or use arrow keys to turn the model.</p>
        {layer === 'error' && <p role="alert">Could not load the map. Select albedo to retry.</p>}
        <p id="shape-light" aria-live="polite">
          {layer === 'on' ? <>
            <span className="albedo-key" aria-hidden="true" /> Near-infrared reflectance, low to high.<br />
            <span className="albedo-gap">Cyan</span> marks missing or ambiguous data. <span className="albedo-note">Alignment is approximate.</span>
          </> : 'Illustrative lighting. No surface map or time-based rotation.'}
        </p>
        <a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>
        <p>Converted to a compact mesh with all original triangles.</p>
        {maps && <p className="shape-maps"><a href={maps.url} target="_blank" rel="noreferrer">{maps.title} ↗</a></p>}
      </footer>
    </dialog>, document.body,
  );
}
