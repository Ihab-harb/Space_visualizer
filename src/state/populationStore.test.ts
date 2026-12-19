import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findSpkId } from '../core/populations/details';
import { datesShown, inShownDates, objectPivot, openLinkedObject, parsePopulations, pickObject, pivotObject, showObject, usePopulations } from './populationStore';
import { useSelectionStore } from './selectionStore';
import { useViewStore } from './viewStore';

const DIR = 'public/data/solar-system/populations/';
const initial = usePopulations.getState();
const serve = (broken = false) => vi.fn(async (url: string | URL | Request) => {
  const name = String(url).split('/').at(-1)!;
  const body = readFileSync(DIR + name);
  return new Response(new Uint8Array(broken && name.endsWith('.bin') ? body.subarray(0, 100) : body));
});

beforeEach(() => {
  usePopulations.setState({ ...initial, shown: new Set(), status: 'idle', data: null, namesStatus: 'idle', names: null, failedLink: null }, true);
  useSelectionStore.setState({ selectedId: null, objectId: null });
  useViewStore.setState({ view: 'orbit', focusRequest: null });
  vi.unstubAllGlobals();
});

describe('population store', () => {
  it('downloads once, on the first switch, and keeps the data when all are off', async () => {
    const fetchImpl = serve();
    vi.stubGlobal('fetch', fetchImpl);
    expect(fetchImpl).not.toHaveBeenCalled();
    usePopulations.getState().toggle('belt');
    await vi.waitFor(() => expect(usePopulations.getState().status).toBe('ready'));
    usePopulations.getState().toggle('trojans');
    usePopulations.getState().setShown([]);
    usePopulations.getState().toggle('belt');
    expect([...usePopulations.getState().shown]).toEqual(['belt']);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const { index, orbits } = usePopulations.getState().data!;
    expect(orbits.length).toBeGreaterThan(index.count * 6); // the comets have eleven ellipses each
    expect(datesShown(index)).toBe('from 8 Jun 2016 to 8 Jun 2036');
    expect(inShownDates(index, index.epochJdTdb)).toBe(true);
    expect(inShownDates(index, index.toJdTdb + 1)).toBe(false);
  });

  it('reports a damaged file and loads on retry, keeping the choice', async () => {
    usePopulations.setState({ shown: new Set(['belt']) });
    await usePopulations.getState().load(serve(true));
    expect(usePopulations.getState()).toMatchObject({ status: 'error', data: null });
    await usePopulations.getState().load(serve());
    expect(usePopulations.getState().status).toBe('ready');
    expect(usePopulations.getState().shown.has('belt')).toBe(true);
  });

  it('tries again after a failure when another group is switched on', async () => {
    usePopulations.setState({ shown: new Set(['belt']) });
    await usePopulations.getState().load(serve(true));
    vi.stubGlobal('fetch', serve());
    usePopulations.getState().toggle('kuiper');
    await vi.waitFor(() => expect(usePopulations.getState().status).toBe('ready'));
    expect([...usePopulations.getState().shown]).toEqual(['belt', 'kuiper']);
  });

  it('reads links', () => {
    expect(parsePopulations('all')).toHaveLength(6);
    expect(parsePopulations('kuiper,nonsense,belt')).toEqual(['belt', 'kuiper']);
    expect(parsePopulations('')).toEqual([]);
    expect(parsePopulations(null)).toEqual([]);
  });
});

describe('picked objects', () => {
  const object = () => useSelectionStore.getState().objectId;
  const APOPHIS = 20_099_942;

  it('loads the names on the first pick, not before, and never selects a body and an object together', async () => {
    const fetchImpl = serve();
    vi.stubGlobal('fetch', fetchImpl);
    usePopulations.getState().setShown(['near-earth']);
    await vi.waitFor(() => expect(usePopulations.getState().status).toBe('ready'));
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    useSelectionStore.getState().select('mars');
    pickObject(7);
    expect(useSelectionStore.getState()).toMatchObject({ selectedId: null, objectId: 7 });
    await vi.waitFor(() => expect(usePopulations.getState().namesStatus).toBe('ready'));
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    useSelectionStore.getState().select('mars');
    expect(useSelectionStore.getState()).toMatchObject({ selectedId: 'mars', objectId: null });
  });

  it('leaves with its group and stays when another group changes', async () => {
    vi.stubGlobal('fetch', serve());
    usePopulations.getState().setShown(['near-earth', 'belt']);
    await vi.waitFor(() => expect(usePopulations.getState().status).toBe('ready'));
    pickObject(7);
    usePopulations.getState().toggle('belt');
    expect(object()).toBe(7);
    usePopulations.getState().toggle('near-earth');
    expect(object()).toBeNull();
  });

  it('opens a link with everything off: the group comes on and the camera turns to the object', async () => {
    vi.stubGlobal('fetch', serve());
    useViewStore.setState({ view: 'fly' });
    await openLinkedObject(APOPHIS, true);
    const { names, shown } = usePopulations.getState();
    expect(object()).toBe(findSpkId(names!, APOPHIS));
    expect([...shown]).toEqual(['near-earth']);
    expect(useViewStore.getState()).toMatchObject({ view: 'orbit', focusRequest: { bodyId: objectPivot(object()!) } });
    expect(pivotObject(objectPivot(12))).toBe(12);
    expect(pivotObject('earth')).toBeNull();
  });

  it('ignores an unknown number, and a link overtaken by the reader’s own choice', async () => {
    vi.stubGlobal('fetch', serve());
    await openLinkedObject(1_999_999, true);
    expect([object(), usePopulations.getState().shown.size]).toEqual([null, 0]);
    usePopulations.setState({ names: null, namesStatus: 'idle' });
    const opening = openLinkedObject(APOPHIS, true);
    useSelectionStore.getState().select('mars');
    await opening;
    expect(useSelectionStore.getState()).toMatchObject({ selectedId: 'mars', objectId: null });
  });

  it('remembers a link whose files failed, so that it can be opened again', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    await openLinkedObject(APOPHIS, true);
    expect(object()).toBeNull();
    expect(usePopulations.getState().failedLink).toEqual({ spkid: APOPHIS, centre: true });
    vi.stubGlobal('fetch', serve());
    await openLinkedObject(APOPHIS, true);
    expect(object()).not.toBeNull();
    expect(usePopulations.getState().failedLink).toBeNull();
  });

  it('reports names that fail to load, with the dots still there, and loads them on retry', async () => {
    await usePopulations.getState().load(serve());
    const failing = vi.fn(async () => new Response('', { status: 404 }));
    await usePopulations.getState().loadNames(failing);
    expect(usePopulations.getState()).toMatchObject({ status: 'ready', namesStatus: 'error' });
    await usePopulations.getState().loadNames(serve());
    expect(usePopulations.getState().namesStatus).toBe('ready');
    showObject(3, false);
    expect([object(), useViewStore.getState().focusRequest]).toEqual([3, null]);
  });
});
