// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it } from 'vitest';
import { useExhibitStore } from '../state/exhibitStore';
import { useSelectionStore } from '../state/selectionStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { realCatalog } from '../test/realData';
import { FactsDrawer } from './FactsDrawer';
import { Header } from './Header';
import { StylizedTag } from './StylizedTag';

const catalog = realCatalog();
const mars = catalog.bodyById.get('mars')!;
const list = () => within(screen.getByRole('list', { name: 'Exhibit model (stylized)' }));
beforeEach(() => {
  useViewStore.setState({ style: 'realistic', venusRadar: false });
  useUiStore.setState({ drawerOpen: true });
  useSelectionStore.setState({ selectedId: 'mars' });
  useExhibitStore.setState({ entries: {} });
});

it('labels only Exhibit and includes the relief factor only on rocky bodies', () => {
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
  useViewStore.setState({ style: 'exhibit' });
  useSelectionStore.setState({ selectedId: 'uranus' });
  render(<FactsDrawer catalog={catalog} />);
  expect(screen.getByText('Grey: latitudes Hubble could not see.')).toBeInTheDocument();
  act(() => useSelectionStore.getState().select('sun'));
  expect(list().queryByRole('link')).toBeNull();
  expect(list().getByText('illustrative')).toBeInTheDocument();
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
