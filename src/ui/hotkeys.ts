import { hasGround } from '../camera/navigation';
import { useCatalogStore } from '../state/catalogStore';
import { useEffect } from 'react';
import { ownsNavigationKeys } from './keyTargets';
import { startChapters, useChapterStore } from '../state/chapterStore';
import { useExploreStore } from '../state/exploreStore';
import { useRenderStore } from '../state/renderStore';
import { useSelectionStore } from '../state/selectionStore';
import { useTourStore } from '../state/tourStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';

export type HotkeyAction = 'orbit' | 'follow' | 'top' | 'ground' | 'fly' | 'style' | 'tour' | 'quality' | 'effects' | 'drawer' | 'explore' | 'exploreView1' | 'exploreView2' | 'exploreView3' | 'exploreView4' | 'exploreView5' | 'exploreBack' | 'chapters';

/** Inputs that take typed text. Range, checkbox, radio, button, colour and file inputs do not, so hotkeys keep working after they were used. */
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'color', 'file']);

/** jsdom does not implement isContentEditable, so the contentEditable property is read too. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type);
  return ['SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable || target.contentEditable === 'true';
}

const KEYS: Record<string, HotkeyAction> = {
  s: 'style', S: 'style',
  '1': 'orbit', Escape: 'orbit', '2': 'follow', '3': 'top', '4': 'ground', '5': 'fly', t: 'tour', T: 'tour', q: 'quality', Q: 'quality', e: 'effects', E: 'effects', f: 'drawer', F: 'drawer', x: 'explore', X: 'explore', c: 'chapters', C: 'chapters',
};

/** While Explore is open, 1–4 pick its views and 5 opens Exhibit Studio. */
const EXPLORE_KEYS: Record<string, HotkeyAction> = { '1': 'exploreView1', '2': 'exploreView2', '3': 'exploreView3', '4': 'exploreView4', '5': 'exploreView5', Escape: 'exploreBack' };
/** T would start a tour, X is already in, and F would open a drawer that is not on screen. */
const BLOCKED_IN_EXPLORE = new Set<HotkeyAction>(['tour', 'explore', 'drawer']);

/** Spec §4 keyboard. Browser shortcuts (Ctrl/Cmd/Alt) and auto-repeat are never ours. */
export function hotkeyAction(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean; target: EventTarget | null }, explore: { active: boolean; exhibit?: boolean } = { active: false }): HotkeyAction | null {
  if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return null;
  if (explore.active) {
    const own = EXPLORE_KEYS[e.key];
    if (own === 'exploreView5' && !explore.exhibit) return null;
    if (own) return own;
    const base = KEYS[e.key];
    return base && !BLOCKED_IN_EXPLORE.has(base) ? base : null;
  }
  return KEYS[e.key] ?? null;
}

const MODIFIER_ONLY = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);

export function useHotkeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Fly's movement keys are not hotkeys (S moves back there). An arrow key on a focused control stays that control's.
      const flyKey = ['w', 'a', 's', 'd', 'r', 'v', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'shift'].includes(e.key.toLowerCase());
      if (!useExploreStore.getState().active && useViewStore.getState().view === 'fly' && flyKey && !(e.key.startsWith('Arrow') && ownsNavigationKeys(e.target))) return;
      // Auto-repeat is never input: holding T must not start the tour and then stop it.
      if (e.repeat) return;
      const action = hotkeyAction(e, { active: useExploreStore.getState().active, exhibit: useViewStore.getState().style === 'exhibit' });
      const tour = useTourStore.getState();
      const wasPlaying = useChapterStore.getState().playing;
      // Spec §5: any user input exits the tour (T toggles it instead).
      // Space and Enter on the Tour button activate it, and its click toggles; stopping here as well would restart the tour.
      const onTourButton = (e.key === ' ' || e.key === 'Enter') && e.target instanceof Element && e.target.closest('[data-tour-toggle]') !== null;
      if (tour.active && action !== 'tour' && !MODIFIER_ONLY.has(e.key) && !isTypingTarget(e.target) && !onTourButton) tour.stop();
      // Let the browser navigate and activate chapter controls during playback.
      const onChapterControl = (e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') && e.target instanceof Element && e.target.closest('[data-chapter-control]') !== null;
      if (wasPlaying && action !== 'chapters' && action !== 'style' && !MODIFIER_ONLY.has(e.key) && !isTypingTarget(e.target) && !onChapterControl) useChapterStore.getState().pause();
      if (!action) return;
      if (action === 'orbit') useViewStore.getState().setView('orbit');
      else if (action === 'follow' || action === 'top' || action === 'fly') useViewStore.getState().setView(action);
      else if (action === 'ground') {
        const id = useSelectionStore.getState().selectedId;
        if (id && hasGround(useCatalogStore.getState().catalog?.bodyById.get(id))) useViewStore.getState().setView('ground');
      } else if (action === 'style') useViewStore.getState().toggleStyle();
      else if (action === 'tour') tour.toggle();
      else if (action === 'quality') useRenderStore.getState().cycleMode();
      else if (action === 'effects') useRenderStore.getState().toggleEffects();
      // Nothing selected means no drawer; toggling hidden state would pop it open on the next selection.
      else if (action === 'explore') {
        const id = useSelectionStore.getState().selectedId;
        if (id && !useExploreStore.getState().active) useExploreStore.getState().enter(id);
      } else if (action === 'chapters') {
        const ex = useExploreStore.getState();
        const ch = useChapterStore.getState();
        if (ex.active) {
          if (ex.bodyId !== null && ch.bodyId === ex.bodyId) ch.toggle();
          else if (ex.bodyId !== null) ch.start(ex.bodyId);
        } else {
          const id = useSelectionStore.getState().selectedId;
          if (id) startChapters(id);
        }
      } else if (action === 'exploreView1') useExploreStore.getState().setView('whole');
      else if (action === 'exploreView2') useExploreStore.getState().setView('exploded');
      else if (action === 'exploreView3') useExploreStore.getState().setView('section');
      else if (action === 'exploreView4') useExploreStore.getState().setView('fields');
      else if (action === 'exploreView5') useExploreStore.getState().setView('studio');
      else if (action === 'exploreBack') {
        // While the chapters played, Esc only paused them above.
        if (wasPlaying) return;
        // Esc steps back one thing at a time: the chart, the layer card, the feature card, the feature list, the field card, then Explore itself.
        const ex = useExploreStore.getState();
        if (ex.missionsOpen) ex.showMissions(false);
        else if (ex.chartOpen) ex.toggleChart(false);
        else if (ex.selectedLayerId !== null) ex.selectLayer(null);
        else if (ex.selectedFeatureId !== null) ex.selectFeature(null);
        else if (ex.featureListOpen) ex.toggleFeatureList(false);
        else if (ex.view === 'fields' && ex.fieldsCardOpen) ex.closeFieldsCard();
        else ex.leave();
      } else if (action === 'drawer' && useSelectionStore.getState().selectedId) useUiStore.getState().toggleDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
