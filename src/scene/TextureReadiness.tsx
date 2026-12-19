import { useEffect, useSyncExternalStore } from 'react';
import type { Body } from '../core/catalog/schema';
import { useExhibitStore } from '../state/exhibitStore';
import { useSkyStore } from '../state/skyStore';
import { useViewStore } from '../state/viewStore';
import { pendingTextures, subscribePending } from './textures/useTieredTexture';

/** Marks the scene element with data-textures-ready="true" when no texture loads are pending (used by golden views). */
export function TextureReadiness({ target, bodies }: { target: React.RefObject<HTMLDivElement | null>; bodies: readonly Body[] }) {
  const pending = useSyncExternalStore(subscribePending, pendingTextures);
  // The star map counts as pending only once its index names it.
  const skyNamed = useSkyStore(s => s.status === 'ready' || s.status === 'missing');
  const style = useViewStore(s => s.style);
  const modelsReady = useExhibitStore(s => style === 'exhibit' && bodies.every(body => s.entries[body.id]?.status === 'ready'));
  useEffect(() => {
    target.current?.setAttribute('data-exhibit-ready', String(modelsReady));
  }, [modelsReady, target]);
  useEffect(() => {
    const t = setTimeout(() => target.current?.setAttribute('data-textures-ready', String(skyNamed && pending === 0)), 300);
    return () => clearTimeout(t);
  }, [pending, skyNamed, target]);
  return null;
}
