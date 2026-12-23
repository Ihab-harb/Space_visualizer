// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useChapterStore } from '../state/chapterStore';
import { useExploreStore } from '../state/exploreStore';
import { useSelectionStore } from '../state/selectionStore';
import { createCatalog } from '../core/catalog/catalog';
import { calendarToJd } from '../core/time/julian';
import { utcToTdb } from '../core/time/timescales';
import { useSkyStore } from '../state/skyStore';
import { useTimeStore } from '../state/timeStore';
import { useTourStore } from '../state/tourStore';
import { makeCatalogFiles, makeTableBody, MOON_TABLE_RANGE } from '../test/fixtures';
import { BottomBar } from './BottomBar';
import { useViewStore } from '../state/viewStore';
import { timelineRangeTdb } from './timeline';

const files = makeCatalogFiles();
const catalog = createCatalog(files.regions, files.sources, [files.bodies]);
const J2000_UTC_TDB = utcToTdb(2451545.0);

beforeEach(() => useTimeStore.setState({ jdTdb: J2000_UTC_TDB, playing: true, rateIndex: 0, direction: 1 }));

describe('BottomBar', () => {
  it('shows the simulation date in UTC and no warning inside 1800-2050', () => {
    render(<BottomBar catalog={catalog} />);
    expect(screen.getByLabelText('Simulation date')).toHaveTextContent('1 Jan 2000, 12:00:00 UTC');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('toggles play/pause and reverse', async () => {
    const user = userEvent.setup();
    render(<BottomBar catalog={catalog} />);
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(useTimeStore.getState().playing).toBe(false);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reverse' }));
    expect(useTimeStore.getState().direction).toBe(-1);
    expect(screen.getByRole('button', { name: 'Reverse' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes speed', async () => {
    const user = userEvent.setup();
    render(<BottomBar catalog={catalog} />);
    await user.selectOptions(screen.getByLabelText('Speed'), '1 day/s');
    expect(useTimeStore.getState().rateIndex).toBe(3);
  });

  it('jumps to a typed date and warns about lower accuracy before 1800', async () => {
    const user = userEvent.setup();
    render(<BottomBar catalog={catalog} />);
    await user.type(screen.getByLabelText('Go to date (UTC)'), '1500-01-01{Enter}');
    expect(useTimeStore.getState().jdTdb).toBeCloseTo(utcToTdb(calendarToJd({ year: 1500, month: 1, day: 1, hour: 0, minute: 0, second: 0 })), 9);
    expect(screen.getByLabelText('Simulation date')).toHaveTextContent('1 Jan 1500, 00:00:00 UT');
    expect(screen.getByRole('status')).toHaveTextContent('Outside 1800–2050');
  });

  it('rejects an invalid date and leaves time unchanged', async () => {
    const user = userEvent.setup();
    render(<BottomBar catalog={catalog} />);
    await user.type(screen.getByLabelText('Go to date (UTC)'), '2026-02-30{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('That date does not exist in the calendar.');
    expect(useTimeStore.getState().jdTdb).toBe(J2000_UTC_TDB);
  });

  it('says positions are extrapolated far outside every model range', () => {
    useTimeStore.setState({ jdTdb: utcToTdb(calendarToJd({ year: 9999, month: 1, day: 1, hour: 0, minute: 0, second: 0 })) });
    render(<BottomBar catalog={catalog} />);
    expect(screen.getByRole('status')).toHaveTextContent('extrapolated');
  });

  it('moves through time with the timeline without changing play state', () => {
    useTimeStore.setState({ jdTdb: 2451545, playing: false });
    render(<BottomBar catalog={catalog} />);
    const slider = screen.getByRole('slider', { name: 'Timeline 1800–2050' });
    fireEvent.change(slider, { target: { value: '0' } });
    expect(useTimeStore.getState().jdTdb).toBeCloseTo(timelineRangeTdb().start, 6);
    expect(useTimeStore.getState().playing).toBe(false);
  });

  it('toggles the tour', async () => {
    useTourStore.setState({ active: false, seq: 0 });
    render(<BottomBar catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: /Tour/ }));
    expect(useTourStore.getState().active).toBe(true);
  });

  it('credits the sky imagery', () => {
    useSkyStore.setState({ ref: { tiers: { '2k': 'x' }, sourceId: 'nasa-svs-deep-star-maps' }, status: 'ready' });
    render(<BottomBar catalog={catalog} />);
    expect(screen.getByText(/Sky:/)).toBeInTheDocument();
  });
});

describe('BottomBar chapters button', () => {
  beforeEach(() => {
    useExploreStore.getState().leave();
    useChapterStore.getState().stop();
  });

  it('is aria-disabled with no selection and a click does nothing', async () => {
    useSelectionStore.setState({ selectedId: null });
    render(<BottomBar catalog={catalog} />);
    const button = screen.getByRole('button', { name: 'Chapters' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('title', 'Select a body to play its chapters');
    await userEvent.click(button);
    expect(useExploreStore.getState().active).toBe(false);
    expect(useChapterStore.getState().bodyId).toBeNull();
  });

  it('with a selection, a click starts Explore on it and plays', async () => {
    useSelectionStore.setState({ selectedId: 'earth' });
    render(<BottomBar catalog={catalog} />);
    const button = screen.getByRole('button', { name: 'Chapters' });
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('title', "Play the selected body's chapters (key C)");
    expect(button).toHaveAttribute('data-chapter-control');
    expect(button).toHaveAttribute('aria-keyshortcuts', 'C');
    await userEvent.click(button);
    expect(useExploreStore.getState()).toMatchObject({ active: true, bodyId: 'earth' });
    expect(useChapterStore.getState()).toMatchObject({ bodyId: 'earth', playing: true });
    useExploreStore.getState().leave();
  });
});

describe('Fly buttons', () => {
  it('move while Enter or Space is held, as they do while pressed', () => {
    useViewStore.setState({ view: 'fly', throttle: 0 });
    render(<BottomBar catalog={catalog} />);
    const forward = screen.getByRole('button', { name: 'Forward' });
    const back = screen.getByRole('button', { name: 'Back' });
    fireEvent.keyDown(forward, { key: 'Enter' });
    expect(useViewStore.getState().throttle).toBe(1);
    fireEvent.keyUp(forward, { key: 'Enter' });
    expect(useViewStore.getState().throttle).toBe(0);
    fireEvent.keyDown(back, { key: ' ' });
    expect(useViewStore.getState().throttle).toBe(-1);
    fireEvent.blur(back);
    expect(useViewStore.getState().throttle).toBe(0);
    fireEvent.keyDown(back, { key: 'x' });
    expect(useViewStore.getState().throttle).toBe(0);
    useViewStore.setState({ view: 'orbit' });
  });
});

describe('bodies without a position at the date', () => {
  const asteroid = (id: string, name: string) => ({ ...makeTableBody(), id, name });
  const show = (...extra: ReturnType<typeof asteroid>[]) => {
    const f = makeCatalogFiles();
    f.bodies.bodies.push(...extra);
    render(<BottomBar catalog={createCatalog(f.regions, f.sources, [f.bodies])} />);
  };
  it('names them, and says nothing about rough planet positions', () => {
    useTimeStore.setState({ jdTdb: MOON_TABLE_RANGE.to + 1 });
    show(asteroid('eros', 'Eros'), asteroid('pallas', 'Pallas'));
    expect(screen.getByText('Not shown (no known position at this date): Eros, Pallas.')).toBeInTheDocument();
    expect(screen.queryByText(/lower-accuracy|lower accuracy/)).not.toBeInTheDocument();
  });
  it('counts them when there are more than three', () => {
    useTimeStore.setState({ jdTdb: MOON_TABLE_RANGE.to + 1 });
    show(...['a', 'b', 'c', 'd'].map(id => asteroid('body-' + id, id)));
    expect(screen.getByText('Not shown (no known position at this date): 4 bodies.')).toBeInTheDocument();
  });
});
