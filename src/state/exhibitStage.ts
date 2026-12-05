import { useExploreStore, type ExploreView } from './exploreStore';
import { useViewStore, type BodyStyle } from './viewStore';

export type Stage = 'lab' | 'exploded' | 'fields' | 'studio';

export function stageOf(style: BodyStyle, explore: { active: boolean; view: ExploreView }): Stage | null {
  if (style !== 'exhibit' || !explore.active) return null;
  if (explore.view === 'whole') return 'lab';
  return explore.view === 'section' ? 'exploded' : explore.view;
}

export function useStage(): Stage | null {
  const style = useViewStore(s => s.style);
  return useExploreStore(s => stageOf(style, s));
}

// Link application and style changes share the same fallback for a Studio view.
export function viewForStyle(view: ExploreView, style: BodyStyle): ExploreView {
  return view === 'studio' && style === 'realistic' ? 'whole' : view;
}

useViewStore.subscribe((state, previous) => {
  if (state.style === previous.style) return;
  const explore = useExploreStore.getState();
  const view = viewForStyle(explore.view, state.style);
  if (view !== explore.view) explore.setView(view);
});
