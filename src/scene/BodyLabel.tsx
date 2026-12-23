import { useCatalogStore } from '../state/catalogStore';
import { apply } from '../core/math/mat3';
import { equatorialRatio, surfaceDirection, surfaceNormal } from '../core/frames/surfacePoint';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Body } from '../core/catalog/schema';
import { dot, length, normalize, sub } from '../core/math/vec3';
import { SPEED_OF_LIGHT_KM_S } from '../core/units';
import { useSelectionStore } from '../state/selectionStore';
import { useViewStore } from '../state/viewStore';
import { formatAu, formatKm, formatLightTimeShort } from '../ui/format';
import { useFrameState } from './FrameStateContext';
import { labelPriority, sceneHidesLabel } from './labels/labelLayout';
import { useLabelLayer } from './LabelLayerContext';
import { ringRadii } from './materials/rings';
import { pixelsPerRadian } from './scaleMode';

const DATUM_INTERVAL_S = 0.25;

/** sunId: the catalogue's star (Earth's label shows its distance from it); BodyMesh passes it from `bodies`. */
export function BodyLabel({ body, sunId }: { body: Body; sunId: string | undefined }) {
  const selected = useSelectionStore((s) => s.selectedId === body.id);
  const hovered = useSelectionStore((s) => s.hoveredId === body.id);
  const select = useSelectionStore((s) => s.select);
  const view = useViewStore(s => s.view);
  const requestFocus = useViewStore((s) => s.requestFocus);
  const layer = useLabelLayer();
  const frame = useFrameState();
  const button = useRef<HTMLButtonElement>(null);
  const datum = useRef<HTMLSpanElement>(null);
  const since = useRef(DATUM_INTERVAL_S);

  useLayoutEffect(() => {
    since.current = DATUM_INTERVAL_S;
  }, [selected, hovered, body.id]);

  useFrame((_, delta) => {
    // Explore steps the pill labels aside (spec §3.2) until the session has fully closed.
    if (button.current) {
      let hidden = sceneHidesLabel({ view, bodyHidden: frame.bodyHidden.has(body.id), unknown: frame.bodyUnknown.has(body.id), exploring: frame.explore !== null });
      if (!hidden && view === 'ground') {
        const position = frame.bodyPositionsKm.get(body.id);
        const hostId = useSelectionStore.getState().selectedId;
        const host = hostId && useCatalogStore.getState().catalog?.bodyById.get(hostId);
        const orientation = hostId && frame.bodyOrientation.get(hostId);
        if (position && host && orientation) {
          const { latitude, longitude } = useViewStore.getState();
          const d = surfaceDirection(latitude, longitude);
          const normal = surfaceNormal(d, host.shape.polarRadiusKm / host.shape.equatorialRadiusKm, equatorialRatio(host.shape));
          const sinAltitude = dot(normalize(sub(position, frame.cameraPositionKm)), apply(orientation, normal));
          hidden = sinAltitude < -Math.sqrt(.004 / host.shape.equatorialRadiusKm);
        }
      }
      if (button.current.hidden && !hidden) since.current = DATUM_INTERVAL_S;
      button.current.hidden = hidden;
      if (hidden) return;
    }
    since.current += delta;
    if (since.current < DATUM_INTERVAL_S || !button.current || !datum.current) return;
    since.current = 0;
    const pos = frame.bodyPositionsKm.get(body.id);
    const earth = frame.bodyPositionsKm.get('earth');
    const parentPos = body.parentId && body.parentId !== sunId ? frame.bodyPositionsKm.get(body.parentId) : undefined;
    const ref = body.category === 'moon' ? parentPos : body.id === 'earth' ? (sunId ? frame.bodyPositionsKm.get(sunId) : undefined) : earth;
    if (pos && ref) {
      const d = length(sub(pos, ref));
      const expanded = selected || hovered;
      datum.current.textContent =
        body.category === 'moon'
          ? formatKm(d)
          : body.id === 'earth' ? `${formatAu(d)} from Sun` : expanded ? `${formatAu(d)} · ${formatLightTimeShort(d / SPEED_OF_LIGHT_KM_S)} light` : formatAu(d);
    }
    const r = frame.bodyRenderRadiusKm.get(body.id);
    if (pos && r) {
      const pixelRadius = (r / Math.max(length(sub(pos, frame.cameraPositionKm)), 1e-9)) * pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
      if (selected || body.category === 'moon') {
        button.current.dataset.discPx = String(Math.ceil(pixelRadius));
      }
      if (selected && body.imagery?.rings) {
        const rings = ringRadii(body)!;
        button.current.dataset.ringsPx = String(Math.ceil(pixelRadius * rings.outer));
      }
      button.current.dataset.priority = String(labelPriority({ selected, hovered, pixelRadius, category: body.category }));
    }
  });

  return (
    <Html center zIndexRange={[20, 0]} portal={layer as RefObject<HTMLElement>}>
      <button
        ref={button}
        type="button"
        aria-label={body.name}
        data-label-id={body.id}
        data-moon-of={body.category === 'moon' ? body.parentId : undefined}
        className={selected ? 'body-label is-selected' : 'body-label'}
        onClick={() => select(body.id)}
        onDoubleClick={() => requestFocus(body.id)}
      >
        {/* color sets the glow's currentColor: the body's display colour, not the text colour (carry-over row 89). */}
        <span className="body-label__dot" style={{ background: body.display.color, color: body.display.color }} />
        <span className="body-label__name">{body.category === 'comet' && body.orbit.type === 'table' && body.orbit.smallBody && body.name.length > 18
          ? body.orbit.smallBody.designation : body.name}</span>
        <span ref={datum} className="body-label__datum num" />
      </button>
    </Html>
  );
}
