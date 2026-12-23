import { create } from 'zustand';

interface SelectionState {
  selectedId: string | null;
  /** The picked population object, by its number in the list. A body and an object are never selected together. */
  objectId: number | null;
  hoveredId: string | null;
  select(id: string | null): void;
  selectObject(object: number): void;
  hover(id: string | null): void;
}

export const useSelectionStore = create<SelectionState>()((set) => ({
  selectedId: null,
  objectId: null,
  hoveredId: null,
  select: (selectedId) => set({ selectedId, objectId: null }),
  selectObject: (objectId) => set({ selectedId: null, objectId }),
  hover: (hoveredId) => set({ hoveredId }),
}));
