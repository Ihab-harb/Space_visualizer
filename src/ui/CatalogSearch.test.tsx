// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { createCatalog } from '../core/catalog/catalog';
import { useSelectionStore } from '../state/selectionStore';
import { makeCatalogFiles } from '../test/fixtures';
import { CatalogSearch } from './CatalogSearch';

const f = makeCatalogFiles();
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);

beforeEach(() => useSelectionStore.setState({ selectedId: null }));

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
});
