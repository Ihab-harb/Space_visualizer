import { useEffect, useSyncExternalStore } from 'react';
import type { Body } from '../core/catalog/schema';
import { useExhibitStore } from '../state/exhibitStore';
import { useViewStore } from '../state/viewStore';
import { pendingTextures, subscribePending } from './textures/useTieredTexture';

/** Marks the scene element with data-textures-ready="true" when no texture loads are pending (used by golden views). */
export function TextureReadiness({ target, bodies }: { target: React.RefObject<HTMLDivElement | null>; bodies: readonly Body[] }) {
  const pending = useSyncExternalStore(subscribePending, pendingTextures);
  const style = useViewStore(s => s.style);
  const modelsReady = useExhibitStore(s => style === 'exhibit' && bodies.every(body => s.entries[body.id]?.status === 'ready'));
  useEffect(() => {
    target.current?.setAttribute('data-exhibit-ready', String(modelsReady));
  }, [modelsReady, target]);
  useEffect(() => {
    const t = setTimeout(() => target.current?.setAttribute('data-textures-ready', pending === 0 ? 'true' : 'false'), 300);
    return () => clearTimeout(t);
  }, [pending, target]);
  return null;
}
