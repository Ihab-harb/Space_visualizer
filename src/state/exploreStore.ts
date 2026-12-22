import { create } from 'zustand';
import { hasPosition } from '../core/ephemeris/state';
import { useCatalogStore } from './catalogStore';
import { useSelectionStore } from './selectionStore';
import { useTimeStore } from './timeStore';
import { useTourStore } from './tourStore';

export type GeometryView = 'whole' | 'exploded' | 'section' | 'fields';
export type ExploreView = GeometryView | 'studio';

/** Studio changes the camera and stage around a closed body. */
export const geometryView = (view: ExploreView): GeometryView => view === 'studio' ? 'whole' : view;
export type ExploreTab = 'surface' | 'interior' | 'fields' | 'studio';
export function tabOf(view: ExploreView): ExploreTab {
  if (view === 'exploded' || view === 'section') return 'interior';
  return view === 'whole' ? 'surface' : view;
}

interface ExploreState {
  active: boolean;
  bodyId: string | null;
  view: ExploreView;
  /** 0 = whole, 1 = target view fully open; animated by the scene. */
  progress: number;
  chartOpen: boolean;
  selectedLayerId: string | null;
  /** Bumped when Half-section is chosen again, so the scene re-faces the cut to the camera. */
  sectionSeq: number;
  /** The interior view Interior opens on: Exploded first, then whichever was used last. */
  lastInteriorView: 'exploded' | 'section';
  selectedFeatureId: string | null;
  /** Bumped by every selectFeature(id !== null), also for the same id, so the camera turns to it again. */
  featureSeq: number;
  featureListOpen: boolean;
  /** The Fields card is open by default on Fields; Esc or its close button shuts it until Fields is chosen again. */
  fieldsCardOpen: boolean;
  /** On a phone, the share of the screen height the Fields card's bottom sheet covers (0 when it is not shown). */
  insetBottom: number;
  /** Share of the screen below the active chapter bar's top edge. */
  chapterInsetBottom: number;
  /** The Missions panel is open (a list of the body's missions). */
  missionsOpen: boolean;
  /** The mission the panel marks, set by a Missions beat. */
  highlightedMissionId: string | null;
  saved: { playing: boolean; rateIndex: number } | null;
  /** False, and nothing opens, when the body has no position at the date: there would be no body on the stage. */
  enter(bodyId: string): boolean;
  leave(): void;
  setView(v: ExploreView): void;
  setProgress(p: number): void;
  toggleChart(open?: boolean): void;
  selectLayer(id: string | null): void;
  setTab(tab: ExploreTab): void;
  selectFeature(id: string | null): void;
  toggleFeatureList(open?: boolean): void;
  closeFieldsCard(): void;
  setInsetBottom(frac: number): void;
  setChapterInsetBottom(frac: number): void;
  showMissions(open: boolean, missionId?: string | null): void;
}

const IDLE = { active: false, bodyId: null, view: 'whole' as ExploreView, progress: 0, chartOpen: false, selectedLayerId: null, saved: null, lastInteriorView: 'exploded' as 'exploded' | 'section', selectedFeatureId: null, featureListOpen: false, fieldsCardOpen: true, insetBottom: 0, chapterInsetBottom: 0, missionsOpen: false, highlightedMissionId: null as string | null };

export const useExploreStore = create<ExploreState>()((set, get) => ({
  ...IDLE,
  sectionSeq: 0,
  featureSeq: 0,
  enter: (bodyId) => {
    const time = useTimeStore.getState();
    const catalog = useCatalogStore.getState().catalog;
    const body = catalog?.bodyById.get(bodyId);
    // A spacecraft has no inside or surface to explore.
    if (body?.category === 'spacecraft') return false;
    if (catalog && body && !hasPosition(body, catalog.bodyById, time.jdTdb)) return false;
    useTourStore.getState().stop();
    // Re-entering while active keeps the first saved state: the time the user had before Explore.
    const saved = get().saved ?? { playing: time.playing, rateIndex: time.rateIndex };
    time.setPlaying(false);
    set({ ...IDLE, active: true, bodyId, saved });
    return true;
  },
  leave: () => {
    const { saved, active } = get();
    if (active && saved) {
      const time = useTimeStore.getState();
      time.setRateIndex(saved.rateIndex);
      time.setPlaying(saved.playing);
    }
    set({ ...IDLE });
  },
  setView: (view) =>
    set((s) => ({
      view,
      sectionSeq: view === 'section' ? s.sectionSeq + 1 : s.sectionSeq,
      // Neither an interior view nor Fields has surface pins: both drop the feature and the list. Only an interior view
      // remembers itself (Fields is not an interior); Surface and Fields have no layer card.
      ...(view === 'whole'
        ? { selectedLayerId: null }
        : view === 'fields'
          ? { selectedLayerId: null, selectedFeatureId: null, featureListOpen: false, fieldsCardOpen: true }
          : view === 'studio'
            ? { selectedLayerId: null, selectedFeatureId: null, featureListOpen: false }
            : { lastInteriorView: view, selectedFeatureId: null, featureListOpen: false }),
    })),
  setProgress: (progress) => set({ progress: Math.min(Math.max(progress, 0), 1) }),
  toggleChart: (open) => set((s) => ({ chartOpen: open ?? !s.chartOpen })),
  selectLayer: (selectedLayerId) => set({ selectedLayerId }),
  setTab: (tab) => get().setView(tab === 'surface' ? 'whole' : tab === 'interior' ? get().lastInteriorView : tab),
  selectFeature: (id) =>
    set((s) => (id === null ? { selectedFeatureId: null } : { selectedFeatureId: id, view: 'whole' as ExploreView, selectedLayerId: null, featureSeq: s.featureSeq + 1 })),
  closeFieldsCard: () => set({ fieldsCardOpen: false }),
  setInsetBottom: (frac) => {
    const insetBottom = Number.isFinite(frac) ? Math.min(0.8, Math.max(0, frac)) : 0;
    if (insetBottom !== get().insetBottom) set({ insetBottom });
  },
  setChapterInsetBottom: (frac) => {
    const chapterInsetBottom = Number.isFinite(frac) ? Math.min(0.45, Math.max(0, frac)) : 0;
    if (chapterInsetBottom !== get().chapterInsetBottom) set({ chapterInsetBottom });
  },
  showMissions: (open, missionId = null) => set({ missionsOpen: open, highlightedMissionId: open ? missionId : null }),
  toggleFeatureList: (open) =>
    set((s) => {
      const featureListOpen = open ?? !s.featureListOpen;
      // The list belongs to Surface.
      return featureListOpen && s.view !== 'whole' ? { featureListOpen, view: 'whole' as ExploreView, selectedLayerId: null } : { featureListOpen };
    }),
}));

// One place: choosing another body (or none) while exploring ends Explore.
useSelectionStore.subscribe((s) => {
  const e = useExploreStore.getState();
  if (e.active && s.selectedId !== e.bodyId) e.leave();
});

/**
 * The scene's Explore session: the body whose interior is on show, from the first frame after `enter` until the body has
 * fully closed after `leave` (exactly while `frame.explore` is set). Written only by the scene's Explore driver; the
 * normal interface stays hidden while it is set, so it returns only after the body has closed (spec §3.1).
 */
export const useExploreSession = create<{ bodyId: string | null }>()(() => ({ bodyId: null }));

/** True while Explore owns the screen: the store is active, or the scene is still closing the body. */
export function useExploreOwnsScreen(): boolean {
  const active = useExploreStore((s) => s.active);
  const closing = useExploreSession((s) => s.bodyId !== null);
  return active || closing;
}

/** A click in the scene that hit nothing (the Canvas's onPointerMissed; drags excluded): clears the selected layer in Explore. */
export function clearLayerOnEmptyClick(): void {
  const ex = useExploreStore.getState();
  if (ex.active && ex.selectedLayerId !== null) ex.selectLayer(null);
}

/**
 * A click in the scene on empty space (onPointerMissed) or on the explored body itself (BodyMesh), drags excluded: clears
 * the selected feature in Explore. The pins are DOM in the label layer, so a click on a pin never reaches the scene.
 */
export function clearFeatureOnEmptyClick(): void {
  const ex = useExploreStore.getState();
  if (ex.active && ex.selectedFeatureId !== null) ex.selectFeature(null);
}
