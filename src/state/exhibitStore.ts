import { useEffect } from 'react';
import { create } from 'zustand';
import { formatIssues } from '../core/catalog/references';
import type { Body } from '../core/catalog/schema';
import { decodeExhibitModel, type ExhibitModel } from '../core/exhibit/mesh';
import { ExhibitModelSchema } from '../core/exhibit/schema';

export { decodeExhibitModel, type ExhibitModel };

export type ExhibitEntry =
  | { status: 'loading' }
  | { status: 'ready'; model: ExhibitModel }
  | { status: 'missing' }
  | { status: 'error'; message: string };

interface ExhibitState {
  entries: Record<string, ExhibitEntry>;
  load(body: Body, fetchImpl?: typeof fetch): Promise<void>;
}

async function fetchModel(bodyId: string, file: string, fetchImpl: typeof fetch): Promise<ExhibitEntry> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetchImpl(import.meta.env.BASE_URL + 'data/' + file, { signal: controller.signal });
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) throw Error('HTTP ' + response.status);
    const result = ExhibitModelSchema.safeParse(await response.json());
    if (!result.success) throw Error(formatIssues(bodyId, result.error).slice(0, 5).join('\n'));
    if (result.data.bodyId !== bodyId) throw Error('Model describes ' + result.data.bodyId);
    return { status: 'ready', model: decodeExhibitModel(result.data) };
  } catch (error) {
    const reason = controller.signal.aborted ? 'Request timed out' : String(error);
    return { status: 'error', message: `Could not load Exhibit model for ${bodyId}. ${reason}` };
  } finally {
    clearTimeout(timeout);
  }
}

export const useExhibitStore = create<ExhibitState>()((set, get) => ({
  entries: {},
  load: async (body, fetchImpl = fetch) => {
    const id = body.id;
    if (get().entries[id]) return;
    const save = (entry: ExhibitEntry) => set(s => ({ entries: { ...s.entries, [id]: entry } }));
    if (!body.exhibit) {
      save({ status: 'missing' });
      return;
    }
    save({ status: 'loading' });
    save(await fetchModel(id, body.exhibit.file, fetchImpl));
  },
}));

export function useExhibitModel(body: Body, enabled: boolean): ExhibitEntry | undefined {
  const entry = useExhibitStore(s => enabled ? s.entries[body.id] : undefined);
  const load = useExhibitStore(s => s.load);
  useEffect(() => {
    if (enabled && !entry) void load(body);
  }, [body, enabled, entry, load]);
  return entry;
}
