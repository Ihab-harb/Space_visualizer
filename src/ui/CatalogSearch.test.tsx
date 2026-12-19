// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCatalog } from '../core/catalog/catalog';
import { readNames } from '../core/populations/details';
import type { PopulationIndex } from '../core/populations/schema';
import { usePopulations } from '../state/populationStore';
import { useSelectionStore } from '../state/selectionStore';
import { makeCatalogFiles } from '../test/fixtures';
import { CatalogSearch } from './CatalogSearch';

const f = makeCatalogFiles();
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);

const populations = usePopulations.getState();
beforeEach(() => {
  useSelectionStore.setState({ selectedId: null, objectId: null });
  usePopulations.setState({ ...populations, shown: new Set(), data: null, names: null, namesStatus: 'idle' }, true);
});

const index = { epochJdTdb: 0, fromJdTdb: -1, toJdTdb: 1, groups: [{ id: 'near-earth', first: 0, count: 2 }] } as unknown as PopulationIndex;
const names = readNames('20099942\t99942 Apophis (2004 MN4)\tATE\t\t\t0\t\t\n20000719\t719 Earthlike (1911 MT)\tAMO\t\t\t0\t\t\n', 2);

describe('CatalogSearch', () => {
  it('does nothing on Enter in an empty box', async () => {
    const user = userEvent.setup();
    render(<CatalogSearch catalog={catalog} />);
    const box = screen.getByRole('combobox', { name: 'Search bodies and places' });
    await user.click(box);
    await user.keyboard('{Enter}');
    expect(useSelectionStore.getState().selectedId).toBeNull();
    await user.type(box, '   {Enter}');
    expect(useSelectionStore.getState().selectedId).toBeNull();
  });

  it('selects the first match on Enter', async () => {
    const user = userEvent.setup();
    render(<CatalogSearch catalog={catalog} />);
    await user.type(screen.getByRole('combobox', { name: 'Search bodies and places' }), 'earth{Enter}');
    expect(useSelectionStore.getState().selectedId).toBe('earth');
  });

  it('offers the asteroids and comets last, and keeps the box open while their names load', async () => {
    const loadNames = vi.fn(async () => usePopulations.setState({ namesStatus: 'loading' }));
    usePopulations.setState({ loadNames });
    const user = userEvent.setup();
    render(<CatalogSearch catalog={catalog} />);
    const box = screen.getByRole('combobox', { name: 'Search bodies and places' });
    await user.type(box, 'a');
    expect(screen.queryByRole('option', { name: /asteroids and comets/ })).toBeNull();
    await user.clear(box);
    await user.type(box, 'apophis');
    expect(loadNames).not.toHaveBeenCalled();
    expect(screen.getAllByRole('option').at(-1)!.textContent).toBe('Search asteroids and comets for “apophis”');
    await user.keyboard('{Enter}');
    expect(loadNames).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(box);
    expect(screen.getByRole('status').textContent).toContain('Loading');
    // The results arrive in the open list.
    await vi.waitFor(() => {
      usePopulations.setState({ data: { index, orbits: new Float32Array(12) }, names, namesStatus: 'ready' });
      expect(screen.getByRole('option', { name: '99942 Apophis' })).toBeTruthy();
    });
    await user.keyboard('{Enter}');
    expect(useSelectionStore.getState()).toMatchObject({ selectedId: null, objectId: 0 });
    expect([...usePopulations.getState().shown]).toEqual(['near-earth']);
  });

  it('lists catalogue bodies before objects with a similar name', async () => {
    usePopulations.setState({ data: { index, orbits: new Float32Array(12) }, names, namesStatus: 'ready' });
    const user = userEvent.setup();
    render(<CatalogSearch catalog={catalog} />);
    await user.type(screen.getByRole('combobox', { name: 'Search bodies and places' }), 'earth');
    const options = screen.getAllByRole('option').map(o => o.textContent);
    expect(options[0]).toBe('Earth');
    expect(options.at(-1)).toBe('719 Earthlike');
  });
});
