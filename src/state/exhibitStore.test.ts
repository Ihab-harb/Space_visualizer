// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXHIBIT_FACE_COUNT } from '../core/exhibit/icosphere';
import { realCatalog } from '../test/realData';
import { useExhibitModel, useExhibitStore } from './exhibitStore';

const mars = realCatalog().bodyById.get('mars')!;
const data = readFileSync('public/data/' + mars.exhibit!.file, 'utf8');
beforeEach(() => useExhibitStore.setState({ entries: {} }));
afterEach(() => vi.unstubAllGlobals());

describe('Exhibit model loading', () => {
  it('starts one request, decodes the real faces, and caches the result by body', async () => {
    const fetchImpl = vi.fn(async () => new Response(data));
    const { load } = useExhibitStore.getState();
    const first = load(mars, fetchImpl);
    expect(useExhibitStore.getState().entries.mars.status).toBe('loading');
    await Promise.all([first, load(mars, fetchImpl)]);
    await load(mars, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(import.meta.env.BASE_URL + 'data/' + mars.exhibit!.file, expect.anything());
    const entry = useExhibitStore.getState().entries.mars;
    expect(entry.status).toBe('ready');
    if (entry.status === 'ready') expect(entry.model.faces).toHaveLength(EXHIBIT_FACE_COUNT);
  });
  it('distinguishes a missing ref and a 404 from load errors', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 404 }));
    const { load } = useExhibitStore.getState();
    await load({ ...mars, id: 'no-ref', exhibit: undefined }, fetchImpl);
    expect(fetchImpl).not.toHaveBeenCalled();
    await load(mars, fetchImpl);
    expect(useExhibitStore.getState().entries).toEqual({ mars: { status: 'missing' }, 'no-ref': { status: 'missing' } });
  });
  it.each([
    () => new Response('x'),
    () => new Response('{}'),
    () => new Response(JSON.stringify({ ...JSON.parse(data), bodyId: 'venus' })),
    () => new Response(JSON.stringify({ ...JSON.parse(data), faces: 'AAAA' })),
    () => new Response(JSON.stringify({ ...JSON.parse(data), faces: Buffer.alloc(EXHIBIT_FACE_COUNT, 8).toString('base64') })),
    () => new Response(null, { status: 503 }),
  ])('reports corrupt, mismatched or unavailable data for the requested body', async makeResponse => {
    await useExhibitStore.getState().load(mars, async () => makeResponse());
    expect(useExhibitStore.getState().entries.mars).toMatchObject({ status: 'error', message: expect.stringContaining('mars') });
  });
  it('starts loading on enable and reuses the cached model on a subsequent switch', async () => {
    const fetchImpl = vi.fn(async () => new Response(data));
    vi.stubGlobal('fetch', fetchImpl);
    const hook = renderHook((enabled: boolean) => useExhibitModel(mars, enabled), { initialProps: false });
    expect(fetchImpl).not.toHaveBeenCalled();
    hook.rerender(true);
    await waitFor(() => expect(hook.result.current?.status).toBe('ready'));
    hook.rerender(false);
    hook.rerender(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    hook.unmount();
  });
});
