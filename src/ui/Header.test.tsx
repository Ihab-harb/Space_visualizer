// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EphemerisTable } from '../core/catalog/schema';
import { createCatalog } from '../core/catalog/catalog';
import { useExploreStore } from '../state/exploreStore';
import { useSelectionStore } from '../state/selectionStore';
import { useTimeStore } from '../state/timeStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { useDetailsStore } from '../state/detailsStore';
import { makeJupiterDetails } from '../test/detailsFixtures';
import { makeCatalogFiles, makeEllipseMoon, makeEllipseTable, makeMoon, makeMoonTable, MOON_TABLE_RANGE } from '../test/fixtures';
import { realCatalog } from '../test/realData';
import { Header } from './Header';

const f = makeCatalogFiles();
const catalog = createCatalog(f.regions, f.sources, [f.bodies]);

describe('Header', () => {
  beforeEach(() => {
    useDetailsStore.setState({ entries: {} });
    useTimeStore.setState({ jdTdb: 2451545, playing: false });
    useUiStore.setState({ drawerOpen: false, focusSource: null });
    useViewStore.setState({ venusRadar: false });
  });
  it('shows the overview when nothing is selected', () => {
    useSelectionStore.setState({ selectedId: null });
    render(<Header catalog={catalog} />);
    expect(screen.getByRole('heading', { name: 'Solar System' })).toBeInTheDocument();
    expect(screen.getByText(/Bodies in view/)).toBeInTheDocument();
  });
  it('shows the selected body with cited chips and narrative', () => {
    useSelectionStore.setState({ selectedId: 'jupiter' });
    render(<Header catalog={catalog} />);
    const header = screen.getByRole('banner', { name: 'Selected body' });
    expect(within(header).getByRole('heading', { name: 'Jupiter' })).toBeInTheDocument();
    expect(within(header).getByText('From Earth')).toBeInTheDocument();
    const facts = within(header).getByRole('button', { name: /Facts & sources/ });
    expect(facts).toHaveAttribute('aria-keyshortcuts', 'F');
    expect(facts).toHaveTextContent('(F)');
    expect(within(header).getAllByRole('link', { name: /Source \d+/ }).length).toBeGreaterThanOrEqual(3);
  });
  it('opens the drawer at a source when a citation is clicked', async () => {
    useSelectionStore.setState({ selectedId: 'jupiter' });
    render(<Header catalog={catalog} />);
    await userEvent.click(screen.getAllByRole('link', { name: /Source \d+/ })[0]!);
    expect(useUiStore.getState().drawerOpen).toBe(true);
    expect(useUiStore.getState().focusSource).not.toBeNull();
  });
  it('tags the on-screen radar view as not visible light, only while it is shown (I3)', () => {
    const radarFiles = makeCatalogFiles();
    const jupiter = radarFiles.bodies.bodies.find((b) => b.id === 'jupiter')!;
    jupiter.render.shader = 'venus';
    jupiter.imagery = { radar: { tiers: { '2k': 'r' }, sourceId: 'nasa-science-jupiter' } };
    const radarCatalog = createCatalog(radarFiles.regions, radarFiles.sources, [radarFiles.bodies]);
    useSelectionStore.setState({ selectedId: 'jupiter' });
    const { rerender } = render(<Header catalog={radarCatalog} />);
    expect(screen.queryByText(/not visible light/i)).toBeNull();
    useViewStore.setState({ venusRadar: true });
    rerender(<Header catalog={radarCatalog} />);
    expect(screen.getByText('Radar view · not visible light')).toBeInTheDocument();
    useSelectionStore.setState({ selectedId: 'earth' });
    rerender(<Header catalog={radarCatalog} />);
    expect(screen.queryByText(/not visible light/i)).toBeNull();
  });

  it('adds the cited field sentence once details load, without renumbering the chips', () => {
    useSelectionStore.setState({ selectedId: 'jupiter' });
    useDetailsStore.setState({ entries: { jupiter: { status: 'loading' } } });
    const { rerender } = render(<Header catalog={catalog} />);
    const header = () => screen.getByRole('banner', { name: 'Selected body' });
    const chips = () => Array.from(header().querySelectorAll('.chip')).map((c) => c.textContent);
    const before = chips();
    expect(header()).not.toHaveTextContent(/tilted/);
    useDetailsStore.setState({ entries: { jupiter: { status: 'ready', details: makeJupiterDetails() } } });
    rerender(<Header catalog={catalog} />);
    expect(chips()).toEqual(before);
    expect(header()).toHaveTextContent(/tilted 9\.4°\[\d+\] from its spin axis/);
    const narrative = header().querySelector('#header-narrative')!;
    expect(within(narrative as HTMLElement).getAllByRole('link', { name: /Source \d+/ }).length).toBeGreaterThanOrEqual(2);
  });

  describe('a satellite', () => {
    const mf = makeCatalogFiles();
    mf.bodies.bodies.push(makeMoon());
    const moonCatalog = createCatalog(mf.regions, mf.sources, [mf.bodies], new Map([['moon', makeMoonTable()]]));
    const header = () => screen.getByRole('banner', { name: 'Selected body' });

    it('shows the Moon in km with a phase chip citing the table source', () => {
      useSelectionStore.setState({ selectedId: 'moon' });
      useTimeStore.setState({ jdTdb: 2451545 + 3, playing: false });
      render(<Header catalog={moonCatalog} />);
      expect(header().querySelector('.header__subtitle')!.textContent).toMatch(/^Moon of Earth · [\d,]+ km$/);
      const chip = (label: string) => Array.from(header().querySelectorAll('.chip')).find((c) => c.querySelector('.chip__label')?.textContent === label) as HTMLElement;
      expect(chip('From Earth').textContent).toMatch(/^From Earth[\d,]+ km/);
      expect(chip('Phase').textContent).toMatch(/^Phase\d+% · (New Moon|Full Moon|(First|Last) quarter|(Waxing|Waning) (crescent|gibbous))/);
      expect(within(chip('Phase')).getByRole('link', { name: /Source \d+/ })).toBeInTheDocument();
      expect(header().textContent).not.toMatch(/ AU/);
    });
    it('shows no phase chip for a planet', () => {
      useSelectionStore.setState({ selectedId: 'jupiter' });
      render(<Header catalog={moonCatalog} />);
      expect(screen.queryByText('Phase')).toBeNull();
    });
  });

  describe('a moon of a planet other than Earth', () => {
    const jf = makeCatalogFiles();
    jf.bodies.bodies.push(makeEllipseMoon('io', 'jupiter'));
    const ioFile = { ...makeEllipseTable(), startJdTdb: MOON_TABLE_RANGE.from };
    const ioCatalog = createCatalog(jf.regions, jf.sources, [jf.bodies], new Map<string, EphemerisTable>([['io', ioFile]]));
    const header = () => screen.getByRole('banner', { name: 'Selected body' });

    it('shows Io in km, not AU, with no phase chip', () => {
      useSelectionStore.setState({ selectedId: 'io' });
      useTimeStore.setState({ jdTdb: MOON_TABLE_RANGE.from + 3, playing: false });
      render(<Header catalog={ioCatalog} />);
      expect(header().querySelector('.header__subtitle')!.textContent).toMatch(/^Moon of Jupiter · [\d,]+ km$/);
      const from = Array.from(header().querySelectorAll('.chip')).find((c) => c.querySelector('.chip__label')?.textContent === 'From Earth') as HTMLElement;
      expect(from.textContent).toMatch(/^From Earth[\d,]+ km/);
      expect(header().textContent).not.toMatch(/ AU/);
      expect(screen.queryByText('Phase')).toBeNull();
    });
    it('says the position is known only from 1800 to 2051 when Io is out of range, and shows no distance', () => {
      const real = realCatalog();
      useSelectionStore.setState({ selectedId: 'io' });
      useTimeStore.setState({ jdTdb: 2451545, playing: false });
      render(<Header catalog={real} />);
      expect(header().querySelector('.header__subtitle')!.textContent).toBe('Position known from 4 Jan 1800 to 9 Feb 2051 only.');
      expect(header().querySelector('.chip')).toBeNull();
      expect(header().textContent).not.toMatch(/Right now/);
    });
  });
  it('the Explore button enters Explore for the selected body', async () => {
    useSelectionStore.setState({ selectedId: 'jupiter' });
    render(<Header catalog={catalog} />);
    const button = screen.getByRole('button', { name: /Explore/ });
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).toHaveAttribute('aria-keyshortcuts', 'X');
    expect(button).toHaveTextContent('(X)');
    await userEvent.click(button);
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'jupiter' });
    useExploreStore.getState().leave();
  });
});
