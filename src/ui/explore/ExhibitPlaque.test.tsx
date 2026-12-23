// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { decodeExhibitModel, useExhibitStore } from '../../state/exhibitStore';
import { realCatalog } from '../../test/realData';
import { citationModel } from '../citations';
import { CiteTargetContext } from './CompositionChart';
import { ExhibitPlaque } from './ExhibitPlaque';

const catalog = realCatalog();
const mars = catalog.bodyById.get('mars')!;
beforeEach(() => {
  const entries = Object.fromEntries(['mars', 'jupiter'].map(id => [id, {
    status: 'ready' as const, model: decodeExhibitModel(JSON.parse(readFileSync('public/data/solar-system/exhibit/' + id + '.json', 'utf8'))),
  }]));
  useExhibitStore.setState({ entries });
});
afterEach(() => vi.unstubAllGlobals());

it('links the catalogue radius and the relief factor to their numbered sources', () => {
  const follow = vi.fn();
  render(<CiteTargetContext.Provider value={{ prefix: 'chart-', follow }}>
    <ExhibitPlaque catalog={catalog} body={mars} />
  </CiteTargetContext.Provider>);
  const { numbers } = citationModel(catalog, mars);
  expect(screen.getByRole('region', { name: 'Exhibit plaque' })).toHaveAttribute('data-explore-reserved', 'plaque');
  expect(screen.getByText('Equatorial radius 3,396 km')).toBeVisible();
  expect(screen.getByText('Relief ×3')).toBeVisible();
  for (const id of [mars.shape.sourceId, mars.exhibit!.elevation!.sourceId]) {
    const link = screen.getByText('[' + numbers.get(id) + ']');
    expect(link).toHaveAttribute('href', '#chart-' + id);
    fireEvent.click(link);
    expect(follow).toHaveBeenCalledWith(id);
  }
});
it('omits a relief line for a flat model', () => {
  render(<ExhibitPlaque catalog={catalog} body={catalog.bodyById.get('jupiter')!} />);
  expect(screen.getByText('Jupiter')).toBeVisible();
  expect(screen.queryByText(/Relief/)).toBeNull();
});
it.each(['loading', 'missing'] as const)('shows the placeholder without a measured relief while the model is %s', status => {
  useExhibitStore.setState({ entries: { mars: { status } } });
  render(<ExhibitPlaque catalog={catalog} body={mars} />);
  expect(screen.getByText('One-colour placeholder')).toBeVisible();
  expect(screen.queryByText(/Relief/)).toBeNull();
});
it('uses the one-line plaque on phones', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<ExhibitPlaque catalog={catalog} body={mars} />);
  const plaque = screen.getByRole('region', { name: 'Exhibit plaque' });
  expect(plaque).toHaveTextContent(/Stylized model · Relief ×3.* · studio light/);
  expect(screen.queryByText(/Equatorial radius/)).toBeNull();
});
