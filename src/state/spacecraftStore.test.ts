import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '../core/catalog/catalog';
import { filterCatalog } from '../core/catalog/bodyFilters';
import { makeProbe, makeProbeFile, PROBE_RANGE, TEST_SOURCES } from '../test/fixtures';
import { serveCatalog } from '../test/serveCatalog';
import { useCatalogStore } from './catalogStore';
import { useExploreStore } from './exploreStore';
import { capturePreset, writePresetLink } from './filterPresets';
import { useSelectionStore } from './selectionStore';
import { craftOf, parseSpacecraft, pathPending, showCloseUp, showMoment, useSpacecraft } from './spacecraftStore';
import { useTimeStore } from './timeStore';
import { applyUrlOverrides, parseUrlOverrides } from './urlParams';
import { useViewStore } from './viewStore';

const EXTRA = { ...TEST_SOURCES[0]!, id: 'only-for-craft' };
const file = () => {
  const probe = makeProbe(false);
  probe.mission!.notes = [{ text: 'A note.', sourceIds: ['only-for-craft'] }];
  return { schemaVersion: 1, retrievedAt: '2026-12-22T00:00:00.000Z', sources: [EXTRA, TEST_SOURCES[0]], bodies: [probe] };
};
const INDEX = 'solar-system/spacecraft/index.json';
const paths = (broken = false) => vi.fn(async () => (broken ? new Response('', { status: 404 }) : new Response(makeProbeFile())));
const catalog = () => useCatalogStore.getState().catalog!;
const probe = () => craftOf(catalog())[0]!;

async function open(overrides: Record<string, unknown> = { [INDEX]: file() }) {
  useCatalogStore.setState({ status: 'idle', catalog: null, error: null });
  await useCatalogStore.getState().load(serveCatalog(overrides));
}

beforeEach(async () => {
  vi.unstubAllGlobals();
  useSelectionStore.setState({ selectedId: null, objectId: null, hoveredId: null });
  useSpacecraft.setState({ shown: new Set(), status: {} });
  useViewStore.setState({ view: 'orbit', focusRequest: null, cameraOverride: null });
  await open();
});

describe('spacecraft in the catalogue', () => {
  it('join it with their own sources, and can be searched', () => {
    expect(probe().name).toBe('Probe');
    expect(catalog().sources.has('only-for-craft')).toBe(true);
    expect(catalog().search.bodies.at(-1)).toMatchObject({ id: 'probe', category: 'spacecraft' });
  });
  it('are left out when their file is missing or wrong, and the rest still opens', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const bad of [undefined, { nonsense: true }]) {
      await open({ [INDEX]: bad });
      expect(useCatalogStore.getState().status).toBe('ready');
      expect(craftOf(catalog())).toEqual([]);
    }
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
  it('are not touched by the body filters', () => {
    expect(filterCatalog(catalog(), { categories: ['planet'], radius: { min: 1e4 } }, 'none', PROBE_RANGE.from).bodyById.has('probe')).toBe(true);
  });
  it('cannot be explored', () => {
    expect(useExploreStore.getState().enter('probe')).toBe(false);
    expect(useExploreStore.getState().active).toBe(false);
  });
});

describe('spacecraft store', () => {
  it('downloads a path once, on the first showing', async () => {
    const fetchImpl = paths();
    vi.stubGlobal('fetch', fetchImpl);
    expect(pathPending(probe())).toBe(true);
    useSpacecraft.getState().toggle('probe');
    useSpacecraft.getState().toggle('probe');
    useSpacecraft.getState().toggle('probe');
    await vi.waitFor(() => expect(useSpacecraft.getState().status.probe).toBe('ready'));
    expect(probe().orbit.path!.jdsTdb).toHaveLength(302);
    expect(pathPending(probe())).toBe(false);
    useSpacecraft.getState().setShown([]);
    useSpacecraft.getState().setShown(['probe']);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('says when a path fails, stops waiting for it, and tries again', async () => {
    vi.stubGlobal('fetch', paths(true));
    useSpacecraft.getState().setShown(['probe']);
    await vi.waitFor(() => expect(useSpacecraft.getState().status.probe).toBe('error'));
    expect(pathPending(probe())).toBe(false);
    await useSpacecraft.getState().load('probe', paths() as unknown as typeof fetch);
    expect(useSpacecraft.getState().status.probe).toBe('ready');
  });
  it('shows a craft when anything selects it, and nothing for a planet', () => {
    vi.stubGlobal('fetch', paths());
    useSelectionStore.getState().select('earth');
    expect(useSpacecraft.getState().shown.size).toBe(0);
    useSelectionStore.getState().select('probe');
    expect([...useSpacecraft.getState().shown]).toEqual(['probe']);
  });
  it('goes to a moment: its date, paused, with a camera on the craft', async () => {
    vi.stubGlobal('fetch', paths());
    useTimeStore.getState().setPlaying(true);
    await showMoment('probe', 'jupiter');
    expect(useTimeStore.getState()).toMatchObject({ jdTdb: PROBE_RANGE.from + 100, playing: false });
    expect(useSelectionStore.getState().selectedId).toBe('probe');
    const view = useViewStore.getState().cameraOverride!;
    expect(view.targetId).toBe('probe');
    expect(view.distanceKm).toBeCloseTo(1.5 * 4e5, -2);
  });
  it('leaves the camera alone when the reader moved on while the path was loading', async () => {
    let answer = (_: Response) => undefined as void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(done => { answer = done; })));
    const going = showMoment('probe', 'jupiter');
    useSelectionStore.getState().select('earth');
    answer(new Response(makeProbeFile()));
    await going;
    expect(useViewStore.getState().cameraOverride).toBeNull();
  });
});

describe('links and presets', () => {
  it('read craft=all and a list, without unknown names', () => {
    const read = (value: string) => parseSpacecraft(value, catalog() as Catalog);
    expect(read('all')).toEqual(['probe']);
    expect(read('probe,sputnik')).toEqual(['probe']);
    expect(read('')).toEqual([]);
  });
  it('apply from an address, with a craft as the target', () => {
    vi.stubGlobal('fetch', paths());
    applyUrlOverrides(parseUrlOverrides('?craft=all'), catalog());
    expect([...useSpacecraft.getState().shown]).toEqual(['probe']);
    useSpacecraft.setState({ shown: new Set() });
    applyUrlOverrides(parseUrlOverrides('?target=probe&cat=planet'), catalog());
    expect(useSelectionStore.getState().selectedId).toBe('probe');
    expect([...useSpacecraft.getState().shown]).toEqual(['probe']);
  });
  it('keep the shown craft in a preset', () => {
    vi.stubGlobal('fetch', paths());
    useSpacecraft.getState().setShown(['probe']);
    const preset = capturePreset('Mine', {}, 'all');
    expect(preset.spacecraft).toEqual(['probe']);
    const p = new URLSearchParams('craft=old');
    writePresetLink(p, preset);
    expect(p.get('craft')).toBe('probe');
  });
});

describe('close-up', () => {
  const model = { file: 'solar-system/spacecraft/models/probe.glb', sha256: '0'.repeat(64), radiusM: 10, facing: 'earth', sourceId: 'only-for-craft', sizeSourceId: 'only-for-craft' };
  const withModel = () => { const f = file(); f.bodies[0]!.mission = { ...f.bodies[0]!.mission!, model } as never; return { [INDEX]: f }; };
  it('waits for the path, then puts the camera some reaches of the model away', async () => {
    vi.stubGlobal('fetch', paths());
    await open(withModel());
    useTimeStore.setState({ jdTdb: PROBE_RANGE.from + 100, playing: false });
    await showCloseUp('probe');
    const view = useViewStore.getState().cameraOverride!;
    expect(view.targetId).toBe('probe');
    expect(view.distanceKm).toBeGreaterThan(0.011);
    expect(view.distanceKm).toBeLessThan(0.1);
    expect(useViewStore.getState().focusRequest).toBeNull();
  });
  it('leaves the camera alone without a model, on a date without a position, or when the reader has moved on', async () => {
    vi.stubGlobal('fetch', paths());
    useTimeStore.setState({ jdTdb: PROBE_RANGE.from + 100, playing: false });
    await showCloseUp('probe');
    await open(withModel());
    useTimeStore.setState({ jdTdb: PROBE_RANGE.from - 100 });
    await showCloseUp('probe');
    await open(withModel());
    useTimeStore.setState({ jdTdb: PROBE_RANGE.from + 100 });
    const going = showCloseUp('probe');
    useSelectionStore.getState().select('jupiter');
    await going;
    expect(useViewStore.getState().cameraOverride).toBeNull();
  });
});
