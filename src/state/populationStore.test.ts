import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parsePopulations, usePopulations, datesShown, inShownDates } from './populationStore';

const DIR = 'public/data/solar-system/populations/';
const initial = usePopulations.getState();
const serve = (broken = false) => vi.fn(async (url: string | URL | Request) => {
  const name = String(url).split('/').at(-1)!;
  const body = readFileSync(DIR + name);
  return new Response(new Uint8Array(broken && name.endsWith('.bin') ? body.subarray(0, 100) : body));
});

beforeEach(() => {
  usePopulations.setState({ ...initial, shown: new Set(), status: 'idle', data: null }, true);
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
    expect(orbits).toHaveLength(index.count * 6);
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
    expect(parsePopulations('all')).toHaveLength(5);
    expect(parsePopulations('kuiper,nonsense,belt')).toEqual(['belt', 'kuiper']);
    expect(parsePopulations('')).toEqual([]);
    expect(parsePopulations(null)).toEqual([]);
  });
});
