// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeMarsDetails } from '../test/detailsFixtures';
import { useBodyDetails, useDetailsStore } from './detailsStore';

const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
beforeEach(() => useDetailsStore.setState({ entries: {} }));

describe('detailsStore', () => {
  it('loads, validates and caches a body', async () => {
    const fetchImpl = vi.fn(() => ok(makeMarsDetails()));
    await useDetailsStore.getState().load('mars', fetchImpl as unknown as typeof fetch);
    await useDetailsStore.getState().load('mars', fetchImpl as unknown as typeof fetch);
    expect(useDetailsStore.getState().entries.mars).toMatchObject({ status: 'ready' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('does not start a second fetch for concurrent loads of the same body', async () => {
    const fetchImpl = vi.fn(() => ok(makeMarsDetails()));
    const f = fetchImpl as unknown as typeof fetch;
    await Promise.all([useDetailsStore.getState().load('mars', f), useDetailsStore.getState().load('mars', f)]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(useDetailsStore.getState().entries.mars).toMatchObject({ status: 'ready' });
  });
  it('reports missing on 404 and error on a schema failure or a wrong bodyId (Review Focus #4)', async () => {
    const s = useDetailsStore.getState();
    await s.load('venus', (() => Promise.resolve(new Response('', { status: 404 }))) as unknown as typeof fetch);
    await s.load('earth', (() => ok({ nonsense: true })) as unknown as typeof fetch);
    await s.load('jupiter', (() => ok(makeMarsDetails())) as unknown as typeof fetch);
    expect(useDetailsStore.getState().entries).toMatchObject({ venus: { status: 'missing' }, earth: { status: 'error' }, jupiter: { status: 'error' } });
  });
  it('retries after an error', async () => {
    await useDetailsStore.getState().load('mars', (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch);
    expect(useDetailsStore.getState().entries.mars).toMatchObject({ status: 'error' });
    await useDetailsStore.getState().retry('mars', (() => ok(makeMarsDetails())) as unknown as typeof fetch);
    expect(useDetailsStore.getState().entries.mars).toMatchObject({ status: 'ready' });
  });
  it('aborts a stalled request after 20 seconds and reports the body', async () => {
    vi.useFakeTimers();
    try {
      const pending = useDetailsStore.getState().load('mars', (_url, init) =>
        new Promise<Response>((_, reject) => {
          const signal = init?.signal;
          if (!signal) throw new Error('fetch requires an abort signal');
          signal.addEventListener('abort', () => reject(signal.reason));
        }));
      await vi.advanceTimersByTimeAsync(19_999);
      expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'loading' });
      await vi.advanceTimersByTimeAsync(1);
      await pending;
      expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'error', message: 'Loading details for mars timed out.' });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it('names the body and distinguishes invalid JSON, network and HTTP errors', async () => {
    const { load, retry } = useDetailsStore.getState();
    await load('mars', async () => new Response('oops'));
    expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'error', message: 'Details for mars are not valid JSON.' });
    await retry('mars', async () => { throw new TypeError('Failed to fetch'); });
    expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'error', message: 'Could not load details for mars: Failed to fetch' });
    await retry('mars', async () => new Response('', { status: 500 }));
    expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'error', message: 'Could not load details for mars (HTTP 500).' });
  });
  it('skips retries during loading and retries a missing body once', async () => {
    const { load, retry } = useDetailsStore.getState();
    const pending = load('mars', async () => new Response('', { status: 404 }));
    const fetchAgain = vi.fn(() => ok(makeMarsDetails()));
    await retry('mars', fetchAgain);
    expect(fetchAgain).not.toHaveBeenCalled();
    await pending;
    expect(useDetailsStore.getState().entries.mars).toEqual({ status: 'missing' });
    await retry('mars', fetchAgain);
    expect(fetchAgain).toHaveBeenCalledTimes(1);
    expect(useDetailsStore.getState().entries.mars?.status).toBe('ready');
  });
  it('never puts one body’s late response under another body (Review Focus #3)', async () => {
    let resolveMars!: (r: Response) => void;
    const marsPending = new Promise<Response>((r) => (resolveMars = r));
    const p = useDetailsStore.getState().load('mars', (() => marsPending) as unknown as typeof fetch);
    await useDetailsStore.getState().load('venus', (() => Promise.resolve(new Response('', { status: 404 }))) as unknown as typeof fetch);
    resolveMars(new Response(JSON.stringify(makeMarsDetails()), { status: 200 }));
    await p;
    expect(useDetailsStore.getState().entries.venus).toEqual({ status: 'missing' });
    expect(useDetailsStore.getState().entries.mars).toMatchObject({ status: 'ready', details: { bodyId: 'mars' } });
  });
  it('useBodyDetails starts loading the selected body', async () => {
    vi.stubGlobal('fetch', vi.fn(() => ok(makeMarsDetails())));
    const { result } = renderHook(() => useBodyDetails('mars'));
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready' }));
    vi.unstubAllGlobals();
  });
});
