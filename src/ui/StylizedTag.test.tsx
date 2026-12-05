// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { decodeExhibitModel, useExhibitStore } from '../state/exhibitStore';
import { useSelectionStore } from '../state/selectionStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { realCatalog } from '../test/realData';
import { FactsDrawer } from './FactsDrawer';
import { Header } from './Header';
import { StylizedTag } from './StylizedTag';

const catalog = realCatalog();
const mars = catalog.bodyById.get('mars')!;
const ready = (id: string) => ({
  status: 'ready' as const,
  model: decodeExhibitModel(JSON.parse(readFileSync('public/data/solar-system/exhibit/' + id + '.json', 'utf8'))),
});
const list = () => within(screen.getByRole('list', { name: 'Exhibit model (stylized)' }));
beforeEach(() => {
  useViewStore.setState({ style: 'realistic', venusRadar: false });
  useUiStore.setState({ drawerOpen: true });
  useSelectionStore.setState({ selectedId: 'mars' });
  useExhibitStore.setState({ entries: {} });
});

it('labels only Exhibit and includes the relief factor only on rocky bodies', () => {
  useExhibitStore.setState({ entries: { mars: ready('mars'), jupiter: ready('jupiter') } });
  const tag = render(<StylizedTag body={mars} />);
  expect(screen.queryByText('Stylized')).toBeNull();
  act(() => useViewStore.getState().setStyle('exhibit'));
  expect(screen.getByText('Stylized').title).toContain('relief ×' + mars.exhibit!.reliefExaggeration);
  tag.rerender(<StylizedTag body={catalog.bodyById.get('jupiter')!} />);
  expect(screen.getByText('Stylized').title).not.toContain('relief');
});

it('labels the overview and keeps the selected-body tag visible with the narrative collapsed', () => {
  useViewStore.setState({ style: 'exhibit' });
  useSelectionStore.setState({ selectedId: null });
  render(<Header catalog={catalog} />);
  expect(within(screen.getByRole('banner', { name: 'Overview' })).getByText('Stylized')).toBeVisible();
  act(() => useSelectionStore.getState().select('mars'));
  const header = within(screen.getByRole('banner', { name: 'Selected body' }));
  expect(header.getByRole('button', { name: 'Show more' })).toHaveAttribute('aria-expanded', 'false');
  expect(header.getByText('Stylized')).toBeVisible();
});

it('cites both Mars derivations in Realistic, and shows failed models in Exhibit', () => {
  render(<FactsDrawer catalog={catalog} />);
  expect(list().getAllByRole('link')).toHaveLength(2);
  expect(list().getByText('Stylized relief')).toBeInTheDocument();
  act(() => {
    useExhibitStore.setState({ entries: { mars: { status: 'error', message: 'Unreadable' } } });
    useViewStore.getState().setStyle('exhibit');
  });
  expect(screen.getByText('No stylized model')).toBeInTheDocument();
});

it('describes gaps on Uranus and labels the uncited illustrative solar palette', () => {
  useExhibitStore.setState({ entries: { uranus: ready('uranus'), sun: ready('sun') } });
  useViewStore.setState({ style: 'exhibit' });
  useSelectionStore.setState({ selectedId: 'uranus' });
  render(<FactsDrawer catalog={catalog} />);
  expect(screen.getByText('Grey: latitudes Hubble could not see.')).toBeInTheDocument();
  act(() => useSelectionStore.getState().select('sun'));
  expect(list().queryByRole('link')).toBeNull();
  expect(list().getByText('illustrative')).toBeInTheDocument();
});

it('describes the one-colour Venus placeholder while loading and after failure', () => {
  const venus = catalog.bodyById.get('venus')!;
  useSelectionStore.setState({ selectedId: 'venus' });
  useViewStore.setState({ style: 'exhibit' });
  render(<><Header catalog={catalog} /><FactsDrawer catalog={catalog} /></>);
  const tag = screen.getByText('Stylized', { selector: '.stylized-tag' });
  function expectPlaceholder() {
    expect(tag).toBeVisible();
    expect(tag.title).toMatch(/one-colour placeholder/i);
    expect(tag.title).not.toMatch(/relief ×/);
    expect(screen.queryByText(venus.exhibit!.noData!)).toBeNull();
    expect(screen.queryByText('Stylized relief')).toBeNull();
  }
  expectPlaceholder();
  expect(screen.getByText(/loading .*one-colour placeholder/i)).toBeVisible();
  act(() => useExhibitStore.setState({ entries: { venus: { status: 'missing' } } }));
  expectPlaceholder();
  expect(screen.getByText('No stylized model')).toBeVisible();
  expect(screen.getByText(/showing a one-colour placeholder/i)).toBeVisible();
  act(() => useExhibitStore.setState({ entries: { venus: ready('venus') } }));
  expect(tag.title).toContain('relief ×' + venus.exhibit!.reliefExaggeration);
  expect(screen.getByText(venus.exhibit!.noData!)).toBeVisible();
});

it('hides the Venus radar controls in Exhibit and preserves the preference', () => {
  useSelectionStore.setState({ selectedId: 'venus' });
  useViewStore.setState({ style: 'exhibit', venusRadar: true });
  render(<><Header catalog={catalog} /><FactsDrawer catalog={catalog} /></>);
  expect(screen.queryByText('Radar view · not visible light')).toBeNull();
  expect(screen.queryByRole('checkbox', { name: /Magellan radar/ })).toBeNull();
  act(() => useViewStore.getState().setStyle('realistic'));
  expect(screen.getByText('Radar view · not visible light')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /Magellan radar/ })).toBeChecked();
});
