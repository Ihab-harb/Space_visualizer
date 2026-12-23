// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCatalog } from '../core/catalog/catalog';
import { makeCatalogFiles, makeProbe, PROBE_RANGE } from '../test/fixtures';
import { useCatalogStore } from '../state/catalogStore';
import { useSelectionStore } from '../state/selectionStore';
import { useSpacecraft } from '../state/spacecraftStore';
import { useTimeStore } from '../state/timeStore';
import { BottomBar } from './BottomBar';
import { FactsDrawer } from './FactsDrawer';
import { Header } from './Header';
import { SpacecraftControls } from './SpacecraftControls';
import { useUiStore } from '../state/uiStore';

function show(loaded = true, jd = PROBE_RANGE.from + 100) {
  const files = makeCatalogFiles();
  files.bodies.bodies.push(makeProbe(loaded));
  const catalog = createCatalog(files.regions, files.sources, [files.bodies]);
  useCatalogStore.setState({ status: 'ready', catalog });
  useTimeStore.setState({ jdTdb: jd, playing: false });
  return catalog;
}
const card = () => screen.getByRole('banner', { name: 'Selected spacecraft' });

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)));
  useSpacecraft.setState({ shown: new Set(), status: {}, models: {}, closeUpId: null });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); useSelectionStore.setState({ selectedId: null }); useUiStore.setState({ drawerOpen: false }); });

describe('spacecraft card', () => {
  it('says where the craft is, measured from the planet it is at', () => {
    const catalog = show();
    useSelectionStore.getState().select('probe');
    render(<Header catalog={catalog} />);
    expect(card()).toHaveTextContent('From Jupiter400,000 km');
    expect(card()).toHaveTextContent(/Speed relative to Jupiter1\.45 km\/s/);
    expect(card()).toHaveTextContent('In a test, the path lay within 100 km of JPL Horizons between planets, and within 1 km near them.');
    expect(within(card()).getByRole('link', { name: 'Horizons System reference vectors' })).toBeInTheDocument();
    expect(within(card()).queryByRole('button', { name: /Explore/ })).toBeNull();
  });
  it('marks a predicted date and the moment that has passed', () => {
    const catalog = show(true, PROBE_RANGE.from + 160);
    useSelectionStore.getState().select('probe');
    render(<Header catalog={catalog} />);
    expect(card()).toHaveTextContent('Predicted path');
    expect(card()).toHaveTextContent(/Speed relative to the Sun29\.9 km\/s/);
    expect(within(card()).getByRole('button', { name: /Closest to Jupiter/ })).toHaveAttribute('aria-current', 'step');
    expect(within(card()).getByRole('button', { name: /Launch/ })).not.toHaveAttribute('aria-current');
  });
  it.each([[-10, /Not launched yet/], [210, /The path here ends on/]])('has no position %i days from the start, and offers the moments', (days, text) => {
    const catalog = show(true, PROBE_RANGE.from + days);
    useSelectionStore.getState().select('probe');
    render(<Header catalog={catalog} />);
    expect(card()).toHaveTextContent(text);
    expect(card()).not.toHaveTextContent('From the Sun');
    expect(within(card()).getByRole('button', { name: 'Centre view' })).toBeDisabled();
    fireEvent.click(within(card()).getByRole('button', { name: /Closest to Jupiter/ }));
    expect(useTimeStore.getState().jdTdb).toBe(PROBE_RANGE.from + 100);
  });
  it('offers a close-up only where there is a model and a position, and says what is illustrative', () => {
    const files = makeCatalogFiles(), probe = makeProbe();
    const model = { file: 'solar-system/spacecraft/models/probe.glb', sha256: '0'.repeat(64), radiusM: 10, facing: 'earth' as const, coloursIllustrative: true as const, sourceId: 'jpl-horizons', sizeSourceId: 'jpl-horizons',
      released: { part: 'lander', name: 'Lander', jdTdb: 2453364.5, sourceId: 'jpl-horizons' } };
    files.bodies.bodies.push({ ...probe, mission: { ...probe.mission!, model } });
    const catalog = createCatalog(files.regions, files.sources, [files.bodies]);
    useCatalogStore.setState({ status: 'ready', catalog });
    useTimeStore.setState({ jdTdb: PROBE_RANGE.from + 100, playing: false });
    useSelectionStore.getState().select('probe');
    render(<Header catalog={catalog} />);
    expect(within(card()).getByRole('button', { name: 'Close-up' })).toBeEnabled();
    expect(card()).toHaveTextContent('Its direction is illustrative: its antenna is pointed at Earth. So are its colours, because NASA’s model has none.');
    expect(card()).toHaveTextContent('It carries Lander until 24 Dec 2004, when it was released.');
    act(() => useSpacecraft.setState({ models: { probe: 'error' } }));
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the 3D model.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();
    render(<Header catalog={show()} />);
    expect(within(card()).queryByRole('button', { name: 'Close-up' })).toBeNull();
  });
  it('says so when a path does not load, with a Retry', () => {
    const catalog = show(false);
    useSelectionStore.getState().select('probe');
    useSpacecraft.setState({ status: { probe: 'error' } });
    render(<Header catalog={catalog} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the path.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(fetch).toHaveBeenCalled();
  });
  it('keeps the drawer, the chapters and the missing-body note for natural bodies', () => {
    const catalog = show(true, PROBE_RANGE.from - 400);
    useSelectionStore.getState().select('probe');
    useUiStore.setState({ drawerOpen: true });
    render(<><FactsDrawer catalog={catalog} /><BottomBar catalog={catalog} /></>);
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getByRole('button', { name: 'Chapters' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText(/Not shown/)).toBeNull();
  });
});

describe('spacecraft switches', () => {
  it('switch one or all, and say when the list is missing', () => {
    show();
    const { rerender } = render(<SpacecraftControls />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'All spacecraft' }));
    expect([...useSpacecraft.getState().shown]).toEqual(['probe']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Probe' }));
    expect(useSpacecraft.getState().shown.size).toBe(0);
    const files = makeCatalogFiles();
    useCatalogStore.setState({ catalog: createCatalog(files.regions, files.sources, [files.bodies]) });
    rerender(<SpacecraftControls />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the spacecraft.');
  });
});
