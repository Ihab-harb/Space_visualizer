// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChapterStore } from '../../state/chapterStore';
import { useDetailsStore } from '../../state/detailsStore';
import { useExploreStore } from '../../state/exploreStore';
import { useSelectionStore } from '../../state/selectionStore';
import { useViewStore } from '../../state/viewStore';
import { realCatalog, realDetails } from '../../test/realData';
import { ExploreOverlay } from './ExploreOverlay';

const catalog = realCatalog();

function setWidth(narrow: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: narrow && query.includes('max-width'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function explore(bodyId: string, tab: 'surface' | 'interior' | 'fields' = 'surface') {
  useDetailsStore.setState({ entries: { [bodyId]: { status: 'ready', details: realDetails(bodyId) } } });
  useSelectionStore.setState({ selectedId: bodyId });
  act(() => {
    useExploreStore.getState().enter(bodyId);
    useExploreStore.getState().setTab(tab);
  });
}

describe('ExploreOverlay', () => {
  beforeEach(() => {
    setWidth(false);
    useViewStore.setState({ style: 'realistic' });
    useExploreStore.getState().leave();
  });
  afterEach(() => act(() => useExploreStore.getState().leave()));

  it('renders nothing outside Explore', () => {
    const { container } = render(<ExploreOverlay catalog={catalog} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('preserves the tabs, composition strip and open Surface feature list across a style switch', () => {
    explore('mars');
    render(<ExploreOverlay catalog={catalog} />);
    fireEvent.click(screen.getByRole('button', { name: /All features/i }));
    const tabs = screen.getByRole('radiogroup', { name: 'Explore section' });
    const strip = screen.getByRole('region', { name: 'Composition' });
    const list = screen.getByRole('list', { name: 'Features' });
    act(() => useViewStore.getState().setStyle('exhibit'));
    expect(screen.getByRole('radiogroup', { name: 'Explore section' })).toBe(tabs);
    expect(within(tabs).getAllByRole('radio').map(r => r.textContent)).toEqual(['Lab', 'Interior', 'Fields', 'Studio']);
    expect(within(tabs).getByRole('radio', { name: 'Lab' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('region', { name: 'Composition' })).toBe(strip);
    expect(screen.getByRole('list', { name: 'Features' })).toBe(list);
    act(() => useViewStore.getState().setStyle('realistic'));
  });

  it('shows the kind, the body name, the view switch and the leave button', () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Explore · Surface')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Earth' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Leave Explore' })).toBeInTheDocument();
  });

  it('keeps the plaque and its sources available in Lab and Studio without a details file', async () => {
    explore('mars');
    useViewStore.setState({ style: 'exhibit' });
    useDetailsStore.setState({ entries: { mars: { status: 'missing' } } });
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Exhibit · Lab')).toBeVisible();
    const studio = screen.getByRole('radio', { name: 'Studio' });
    expect(studio).toHaveAttribute('aria-keyshortcuts', '5');
    await userEvent.click(studio);
    expect(screen.getByText('Exhibit · Studio')).toBeVisible();
    const plaque = screen.getByRole('region', { name: 'Exhibit plaque' });
    const mark = within(plaque).getByRole('link', { name: /equatorial radius/ });
    await userEvent.click(mark);
    const target = document.getElementById(mark.getAttribute('href')!.slice(1));
    expect(target).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Close chart' }));
    expect(mark).toHaveFocus();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.queryByRole('region', { name: 'Exhibit plaque' })).toBeNull();
  });

  it('shows Surface and Interior, Surface checked on entry', () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    const group = screen.getByRole('radiogroup', { name: 'Explore section' });
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Surface', 'Interior', 'Fields']);
    expect(within(group).getByRole('radio', { name: 'Surface' })).toHaveAttribute('aria-checked', 'true');
    expect(within(group).getByRole('radio', { name: 'Interior' })).toHaveAttribute('aria-checked', 'false');
  });

  it('gives each tab a key hint', () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByRole('radio', { name: 'Surface' })).toHaveAttribute('title', 'Surface (key 1)');
    expect(screen.getByRole('radio', { name: 'Interior' })).toHaveAttribute('title', 'Interior (keys 2, 3)');
    expect(screen.getByRole('radio', { name: 'Fields' })).toHaveAttribute('title', 'Fields (key 4)');
  });

  it('keeps focus in the overlay when a key leaves Interior while the sub-switch has focus', () => {
    explore('earth', 'interior');
    render(<ExploreOverlay catalog={catalog} />);
    screen.getByRole('radio', { name: 'Half-section' }).focus();
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Half-section' }));
    act(() => useExploreStore.getState().setTab('surface')); // what key 1 does
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Surface', checked: true }));
  });

  it('keeps focus in the overlay when a key leaves Interior while Retry has focus', () => {
    useDetailsStore.setState({ entries: { earth: { status: 'error', message: 'x' } }, retry: vi.fn() });
    useSelectionStore.setState({ selectedId: 'earth' });
    act(() => {
      useExploreStore.getState().enter('earth');
      useExploreStore.getState().setTab('interior');
    });
    render(<ExploreOverlay catalog={catalog} />);
    screen.getByRole('button', { name: 'Retry' }).focus();
    act(() => useExploreStore.getState().setTab('surface'));
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Surface', checked: true }));
  });

  it('shows Exploded and Half-section only on Interior', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    const sub = screen.getByRole('radiogroup', { name: 'Interior view' });
    expect(within(sub).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Exploded', 'Half-section']);
    expect(within(sub).getByRole('radio', { name: 'Exploded' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('radio', { name: 'Surface' }));
    expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
  });

  it('names the kicker after the tab', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Explore · Surface')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.getByText('Explore · Interior')).toBeInTheDocument();
  });

  it('keeps the composition strip on both tabs', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByRole('region', { name: 'Composition' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.getByRole('region', { name: 'Composition' })).toBeInTheDocument();
  });

  it('shows the interior notes on Interior only', async () => {
    explore('jupiter');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByText('Estimate', { selector: '.tag' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Illustrative colours' })).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.getByText('Estimate', { selector: '.tag' })).toBeInTheDocument();
  });

  it('shows "No named surface features" on Surface for Jupiter', async () => {
    explore('jupiter');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('No named surface features')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.queryByText('No named surface features')).toBeNull();
  });

  it('does not say "No named surface features" for a body that has some (Mars)', () => {
    explore('mars');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByText('No named surface features')).toBeNull();
  });

  it('labels the feature light as illustrative while it shows, on Surface with a feature selected', async () => {
    const { FEATURE_LIGHT_LABEL, useFeatureLightStore } = await import('../../state/featureLightStore');
    explore('mars');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByText(FEATURE_LIGHT_LABEL)).toBeNull();
    act(() => {
      useExploreStore.getState().selectFeature('hellas-planitia');
      useFeatureLightStore.setState({ shown: true });
    });
    expect(screen.getByText(FEATURE_LIGHT_LABEL)).toBeInTheDocument();
    act(() => useViewStore.getState().setStyle('exhibit'));
    expect(screen.queryByText(FEATURE_LIGHT_LABEL)).toBeNull();
    act(() => useViewStore.getState().setStyle('realistic'));
    expect(screen.getByText(FEATURE_LIGHT_LABEL)).toBeInTheDocument();
    // Not on Interior, and not once the light is off.
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.queryByText(FEATURE_LIGHT_LABEL)).toBeNull();
    act(() => useFeatureLightStore.setState({ shown: false }));
    await userEvent.click(screen.getByRole('radio', { name: 'Surface' }));
    expect(screen.queryByText(FEATURE_LIGHT_LABEL)).toBeNull();
  });

  it('shows the radar tag on Surface for Venus and not on Interior', async () => {
    explore('venus');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Radar view · not visible light')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    expect(screen.queryByText('Radar view · not visible light')).toBeNull();
  });

  it('keeps the Surface-only lines (no features, feature light) off Fields; the radar tag shows whenever the globe shows radar', async () => {
    const { FEATURE_LIGHT_LABEL, useFeatureLightStore } = await import('../../state/featureLightStore');
    explore('jupiter');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('No named surface features')).toBeInTheDocument();
    act(() => useExploreStore.getState().setView('fields'));
    expect(screen.queryByText('No named surface features')).toBeNull();
    act(() => useExploreStore.getState().leave());

    explore('venus');
    expect(screen.getByText('Radar view · not visible light')).toBeInTheDocument();
    act(() => useExploreStore.getState().setView('fields'));
    // Explore turns the radar on for Surface only; Fields shows it when the global radar toggle is on, and labels it then.
    expect(screen.queryByText('Radar view · not visible light')).toBeNull();
    act(() => useViewStore.setState({ venusRadar: true }));
    expect(screen.getByText('Radar view · not visible light')).toBeInTheDocument();
    act(() => useViewStore.setState({ venusRadar: false }));
    act(() => useExploreStore.getState().leave());

    explore('mars');
    // The store clears the feature on Fields, so set it after the switch: the tag must still not show.
    act(() => {
      useExploreStore.getState().setView('fields');
      useExploreStore.setState({ selectedFeatureId: 'hellas-planitia' });
      useFeatureLightStore.setState({ shown: true });
    });
    expect(screen.queryByText(FEATURE_LIGHT_LABEL)).toBeNull();
    expect(screen.getByText('Explore · Fields')).toBeInTheDocument();
    act(() => useFeatureLightStore.setState({ shown: false }));
  });

  describe('the Fields tab', () => {
    it('is a radio named Fields, checked when the view is fields, and clicking it opens the Fields view', async () => {
      explore('earth');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('radio', { name: 'Fields' })).toHaveAttribute('aria-checked', 'false');
      await userEvent.click(screen.getByRole('radio', { name: 'Fields' }));
      expect(useExploreStore.getState().view).toBe('fields');
      expect(screen.getByRole('radio', { name: 'Fields' })).toHaveAttribute('aria-checked', 'true');
    });

    it('shows the card with its rows, and both illustrative labels for Earth, only on Fields', async () => {
      explore('earth');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.queryByText('Field lines · illustrative shape')).toBeNull();
      expect(screen.queryByText('Aurora · illustrative')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Magnetic field' })).toBeNull();
      await userEvent.click(screen.getByRole('radio', { name: 'Fields' }));
      expect(screen.getByText('Field lines · illustrative shape')).toBeInTheDocument();
      expect(screen.getByText('Aurora · illustrative')).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Magnetic field' })).toHaveTextContent('0.306 G·R³');
      await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
      expect(screen.queryByText('Field lines · illustrative shape')).toBeNull();
      expect(screen.queryByText('Aurora · illustrative')).toBeNull();
    });

    it('Mercury has lines but no aurora label; Venus has neither label', () => {
      explore('mercury', 'fields');
      const { unmount } = render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByText('Field lines · illustrative shape')).toBeInTheDocument();
      expect(screen.queryByText('Aurora · illustrative')).toBeNull();
      unmount();
      act(() => useExploreStore.getState().leave());
      explore('venus', 'fields');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.queryByText('Field lines · illustrative shape')).toBeNull();
      expect(screen.queryByText('Aurora · illustrative')).toBeNull();
      expect(screen.getByRole('region', { name: 'Magnetic field' })).toHaveTextContent('No global magnetic field');
    });

    it('closes the card with its button and reopens it when Fields is chosen again', async () => {
      explore('earth', 'fields');
      render(<ExploreOverlay catalog={catalog} />);
      await userEvent.click(screen.getByRole('button', { name: 'Close field card' }));
      expect(screen.queryByRole('region', { name: 'Magnetic field' })).toBeNull();
      await userEvent.click(screen.getByRole('radio', { name: 'Surface' }));
      await userEvent.click(screen.getByRole('radio', { name: 'Fields' }));
      expect(screen.getByRole('region', { name: 'Magnetic field' })).toBeInTheDocument();
    });

    it('a body with no details file says "No field data yet"', () => {
      useDetailsStore.setState({ entries: { moon: { status: 'missing' } } });
      useSelectionStore.setState({ selectedId: 'moon' });
      act(() => {
        useExploreStore.getState().enter('moon');
        useExploreStore.getState().setTab('fields');
      });
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByText('No field data yet')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Magnetic field' })).toBeNull();
      act(() => useExploreStore.getState().setTab('surface'));
      expect(screen.queryByText('No field data yet')).toBeNull();
    });

    it('while loading: a status line and no card; after a failed load: a message and Retry', async () => {
      const retry = vi.fn().mockResolvedValue(undefined);
      useDetailsStore.setState({ entries: { earth: { status: 'loading' } }, retry });
      useSelectionStore.setState({ selectedId: 'earth' });
      act(() => {
        useExploreStore.getState().enter('earth');
        useExploreStore.getState().setTab('fields');
      });
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('status')).toHaveTextContent('Loading the field data…');
      expect(screen.queryByRole('region', { name: 'Magnetic field' })).toBeNull();
      act(() => useDetailsStore.setState({ entries: { earth: { status: 'error', message: 'x' } } }));
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Could not load the field data.');
      expect(screen.queryByText('Field lines · illustrative shape')).toBeNull();
      await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
      expect(retry).toHaveBeenCalledWith('earth');
    });
  });

  describe('Surface while the details are not ready', () => {
    const enterSurface = (entry: { status: 'loading' } | { status: 'error'; message: string }, retry = vi.fn().mockResolvedValue(undefined)) => {
      useDetailsStore.setState({ entries: { venus: entry }, retry });
      useSelectionStore.setState({ selectedId: 'venus' });
      act(() => useExploreStore.getState().enter('venus'));
      render(<ExploreOverlay catalog={catalog} />);
      return retry;
    };

    it('while loading: a status line in the notes row, and no surface notes', () => {
      enterSurface({ status: 'loading' });
      expect(screen.getByRole('radiogroup', { name: 'Explore section' })).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('Loading surface features…');
      expect(screen.getByRole('status')).toHaveAttribute('data-explore-reserved', 'notes');
      expect(screen.queryByText('No named surface features')).toBeNull();
      expect(screen.queryByText('Radar view · not visible light')).toBeNull();
    });

    it('after a failed load: a message and Retry, which loads again', async () => {
      const retry = enterSurface({ status: 'error', message: 'x' });
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Could not load the surface features.');
      expect(alert).toHaveAttribute('data-explore-reserved', 'notes');
      expect(screen.queryByText('No named surface features')).toBeNull();
      await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
      expect(retry).toHaveBeenCalledWith('venus');
    });

    it('keeps focus in the overlay when Retry goes away once the data has loaded', async () => {
      enterSurface({ status: 'error', message: 'x' });
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
      act(() => useDetailsStore.setState({ entries: { venus: { status: 'ready', details: realDetails('venus') } } }));
      expect(screen.queryByRole('alert')).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Surface', checked: true }));
    });
  });

  describe('an unknown selected feature', () => {
    it('is kept while the details load, and cleared once they are ready without it', () => {
      useDetailsStore.setState({ entries: { mars: { status: 'loading' } } });
      useSelectionStore.setState({ selectedId: 'mars' });
      act(() => {
        useExploreStore.getState().enter('mars');
        useExploreStore.getState().selectFeature('nope');
      });
      render(<ExploreOverlay catalog={catalog} />);
      expect(useExploreStore.getState().selectedFeatureId).toBe('nope');
      act(() => useDetailsStore.setState({ entries: { mars: { status: 'ready', details: realDetails('mars') } } }));
      expect(useExploreStore.getState().selectedFeatureId).toBeNull();
      expect(screen.queryByRole('region', { name: 'Nope' })).toBeNull();
    });

    it('keeps a known id once the details arrive', () => {
      useDetailsStore.setState({ entries: { mars: { status: 'loading' } } });
      useSelectionStore.setState({ selectedId: 'mars' });
      act(() => {
        useExploreStore.getState().enter('mars');
        useExploreStore.getState().selectFeature('olympus-mons');
      });
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useDetailsStore.setState({ entries: { mars: { status: 'ready', details: realDetails('mars') } } }));
      expect(useExploreStore.getState().selectedFeatureId).toBe('olympus-mons');
    });
  });

  it('switches the tab and the interior view from the radios and with the arrow keys', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Surface' }), { key: 'ArrowRight' });
    expect(useExploreStore.getState().view).toBe('exploded');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Interior' }));
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Interior' }), { key: 'ArrowLeft' });
    expect(useExploreStore.getState().view).toBe('whole');
    await userEvent.click(screen.getByRole('radio', { name: 'Interior' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Half-section' }));
    expect(useExploreStore.getState().view).toBe('section');
    expect(screen.getByRole('radio', { name: 'Half-section' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Half-section' }), { key: 'ArrowLeft' });
    expect(useExploreStore.getState().view).toBe('exploded');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Exploded' }));
  });

  it('leaves Explore with ✕', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: 'Leave Explore' }));
    expect(useExploreStore.getState().active).toBe(false);
  });

  it('moves focus into the overlay on entry (the checked view)', () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Surface' }));
  });

  it('shows the Estimate tag only when a layer is an estimate', () => {
    explore('jupiter', 'interior');
    const { unmount } = render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Estimate', { selector: '.tag' })).toBeInTheDocument();
    unmount();
    act(() => useExploreStore.getState().leave());
    explore('earth', 'interior');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByText('Estimate', { selector: '.tag' })).toBeNull();
  });

  it('says the layer sizes are not to scale for an all-illustrative interior (Uranus)', () => {
    explore('uranus', 'interior');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Layer sizes are not to scale')).toBeInTheDocument();
  });

  it('the "Illustrative colours" note link opens the card on its note', async () => {
    explore('earth', 'interior');
    render(<ExploreOverlay catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: 'Illustrative colours' }));
    expect(useExploreStore.getState().selectedLayerId).toBe('crust');
    expect(document.activeElement).toHaveTextContent(/^Illustrative colours/);
  });

  it('shows the layer card for the selected layer and clears it with the card ✕', async () => {
    explore('earth', 'interior');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.queryByRole('region', { name: 'Mantle' })).toBeNull();
    act(() => useExploreStore.getState().selectLayer('mantle'));
    expect(screen.getByRole('region', { name: 'Mantle' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close layer card' }));
    expect(useExploreStore.getState().selectedLayerId).toBeNull();
  });

  it('previews the composition in the strip and opens and closes the full chart', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    const strip = screen.getByRole('region', { name: 'Composition' });
    expect(strip).toHaveTextContent('N₂ 78.08 %');
    expect(strip).toHaveTextContent('O₂ 20.95 %');
    await userEvent.click(within(strip).getByRole('button', { name: /Open full chart/ }));
    expect(useExploreStore.getState().chartOpen).toBe(true);
    const panel = screen.getByRole('dialog', { name: 'Composition chart' });
    expect(within(panel).getByRole('heading', { name: /Atmosphere/ })).toBeInTheDocument();
    expect(document.activeElement).toBe(within(panel).getByRole('button', { name: 'Close chart' }));
    await userEvent.click(within(panel).getByRole('button', { name: 'Close chart' }));
    expect(useExploreStore.getState().chartOpen).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(within(strip).getByRole('button', { name: /Open full chart/ }));
  });

  it('shows "No atmosphere" and no chart button when there is nothing to chart (Mercury has a note)', () => {
    explore('mercury');
    render(<ExploreOverlay catalog={catalog} />);
    const strip = screen.getByRole('region', { name: 'Composition' });
    expect(within(strip).queryByRole('button', { name: /Open full chart/ })).toBeNull();
    expect(strip.textContent!.length).toBeGreaterThan(10);
  });

  it('disables Interior with the reason for a body without an interior, and Surface stays open', async () => {
    useDetailsStore.setState({ entries: { earth: { status: 'ready', details: { ...realDetails('earth'), interior: null } } } });
    useSelectionStore.setState({ selectedId: 'earth' });
    act(() => useExploreStore.getState().enter('earth'));
    render(<ExploreOverlay catalog={catalog} />);
    const interior = screen.getByRole('radio', { name: 'Interior' });
    expect(interior).toBeDisabled();
    expect(screen.getByText("No official source gives Earth's interior.")).toBeInTheDocument();
    await userEvent.click(interior);
    expect(useExploreStore.getState().view).toBe('whole');
    expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Surface' })).toHaveAttribute('aria-checked', 'true');
  });

  it('opens Explore on Surface for Deimos (no interior): Interior is disabled with the sentence', () => {
    explore('deimos', 'surface');
    render(<ExploreOverlay catalog={catalog} />);
    expect(screen.getByText('Explore · Surface')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Surface' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Interior' })).toBeDisabled();
    expect(screen.getByText("No official source gives Deimos's interior.")).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Fields' })).not.toBeDisabled();
  });

  it('keeps the arrow keys off a disabled Interior tab', async () => {
    explore('deimos', 'surface');
    render(<ExploreOverlay catalog={catalog} />);
    screen.getByRole('radio', { name: 'Surface' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(useExploreStore.getState().view).toBe('fields');
  });

  it('every [n] in Explore has somewhere to go: a tooltip naming the source, and a Sources list in the chart panel', async () => {
    explore('earth');
    render(<ExploreOverlay catalog={catalog} />);
    const strip = screen.getByRole('region', { name: 'Composition' });
    const stripLink = within(strip).getAllByRole('link')[0]!;
    const sourceId = stripLink.getAttribute('href')!.replace('#chart-source-', '');
    const source = catalog.sources.get(sourceId)!;
    expect(stripLink).toHaveAttribute('title', `${source.title} · ${source.publisher}`);
    // A strip citation opens the full chart on its source.
    await userEvent.click(stripLink);
    const panel = screen.getByRole('dialog', { name: 'Composition chart' });
    const list = within(panel).getByRole('list', { name: 'Sources' });
    const item = document.getElementById(`chart-source-${sourceId}`)!;
    expect(list.contains(item)).toBe(true);
    expect(item).toHaveTextContent(source.title);
    expect(document.activeElement).toBe(item);
    // Every citation in the panel points at an item of that list.
    for (const a of within(panel).getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('#'))) {
      const target = document.getElementById(a.getAttribute('href')!.slice(1));
      expect(target, a.getAttribute('href')!).not.toBeNull();
      expect(list.contains(target)).toBe(true);
    }
  });

  describe('details not ready', () => {
    const enterWith = (entry: Partial<ReturnType<typeof useDetailsStore.getState>>) => {
      useDetailsStore.setState(entry);
      useSelectionStore.setState({ selectedId: 'earth' });
      act(() => {
        useExploreStore.getState().enter('earth');
        useExploreStore.getState().setTab('interior');
      });
      render(<ExploreOverlay catalog={catalog} />);
    };

    it('while loading: a short hint in place of the interior switch; the tabs stay', () => {
      enterWith({ entries: { earth: { status: 'loading' } } });
      expect(screen.getByRole('status')).toHaveTextContent('Loading the interior…');
      expect(screen.getByRole('radiogroup', { name: 'Explore section' })).toBeInTheDocument();
      expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
      expect(screen.queryByRole('region', { name: 'Composition' })).toBeNull();
    });

    it('when the body has no details file: "No interior data yet" and no interior switch', () => {
      enterWith({ entries: { earth: { status: 'missing' } } });
      expect(screen.getByText('No interior data yet')).toBeInTheDocument();
      expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
    });

    it('when loading failed: a short message and Retry, which loads again', async () => {
      const retry = vi.fn().mockResolvedValue(undefined);
      enterWith({ entries: { earth: { status: 'error', message: 'Could not load details for earth (HTTP 500).' } }, retry });
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Could not load the interior.');
      expect(screen.queryByRole('radiogroup', { name: 'Interior view' })).toBeNull();
      await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
      expect(retry).toHaveBeenCalledWith('earth');
    });

    it('keeps focus in the overlay when Retry goes away: on the checked view once the data has loaded', async () => {
      enterWith({ entries: { earth: { status: 'error', message: 'x' } }, retry: vi.fn().mockResolvedValue(undefined) });
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
      act(() => useDetailsStore.setState({ entries: { earth: { status: 'ready', details: realDetails('earth') } } }));
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Interior', checked: true }));
    });

    it('focuses the checked section radio on entry even when there is no interior', () => {
      enterWith({ entries: { earth: { status: 'missing' } } });
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Interior', checked: true }));
    });
  });

  describe('phone width (≤ 720 px)', () => {
    beforeEach(() => setWidth(true));

    it('lists the layers, numbered like the dots, behind a tap-to-open button', async () => {
      explore('earth', 'interior');
      render(<ExploreOverlay catalog={catalog} />);
      const toggle = screen.getByRole('button', { name: /Layers/ });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('list', { name: 'Layers' })).toBeNull();
      await userEvent.click(toggle);
      const list = screen.getByRole('list', { name: 'Layers' });
      const items = within(list).getAllByRole('button');
      expect(items.map((b) => b.textContent)).toEqual([
        expect.stringMatching(/^1\s*Crust/),
        expect.stringMatching(/^2\s*Mantle/),
        expect.stringMatching(/^3\s*Outer core/),
        expect.stringMatching(/^4\s*Inner core/),
      ]);
      await userEvent.click(items[2]!);
      expect(useExploreStore.getState().selectedLayerId).toBe('outer-core');
      expect(screen.queryByRole('list', { name: 'Layers' })).toBeNull();
    });
  });

  describe('the Missions button and panel', () => {
    it('is absent when the body has no missions, and present for Mars', () => {
      useDetailsStore.setState({ entries: { mars: { status: 'ready', details: { ...realDetails('mars'), missions: [] } } } });
      useSelectionStore.setState({ selectedId: 'mars' });
      act(() => useExploreStore.getState().enter('mars'));
      const { unmount } = render(<ExploreOverlay catalog={catalog} />);
      expect(document.querySelector('.explore-missions__open')).toBeNull();
      unmount();
      act(() => useExploreStore.getState().leave());
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('button', { name: 'Missions' })).toHaveAttribute('aria-haspopup', 'dialog');
    });

    it('opens the panel with focus on close, and Esc (closing) returns focus to the button', async () => {
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      const button = screen.getByRole('button', { name: 'Missions' });
      expect(screen.queryByRole('dialog', { name: 'Missions' })).toBeNull();
      await userEvent.click(button);
      const panel = screen.getByRole('dialog', { name: 'Missions' });
      expect(within(panel).getAllByRole('listitem').length).toBeGreaterThan(10);
      expect(document.activeElement).toBe(within(panel).getByRole('button', { name: 'Close missions' }));
      act(() => useExploreStore.getState().showMissions(false));
      expect(screen.queryByRole('dialog', { name: 'Missions' })).toBeNull();
      expect(document.activeElement).toBe(button);
    });

    it('a panel opened from elsewhere does not take focus', () => {
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      const before = document.activeElement;
      act(() => useExploreStore.getState().showMissions(true, 'viking-1'));
      const panel = screen.getByRole('dialog', { name: 'Missions' });
      expect(document.activeElement).toBe(before);
      expect(panel.querySelector('[aria-current="true"]')).toHaveAttribute('data-mission', 'viking-1');
    });
  });

  describe('the chapter bar', () => {
    beforeEach(() => act(() => useChapterStore.getState().stop()));
    afterEach(() => act(() => useChapterStore.getState().stop()));

    it('shows the idle Play chapters button, and hides the strip and cards while playing', () => {
      explore('earth', 'fields');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('button', { name: 'Play chapters' })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Magnetic field' })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Composition' })).toBeInTheDocument();
      act(() => useChapterStore.getState().start('earth', 'fields'));
      expect(screen.getByRole('region', { name: 'Chapters' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Magnetic field' })).toBeNull();
      expect(screen.queryByRole('region', { name: 'Composition' })).toBeNull();
      expect(document.querySelector('.explore-missions__open')).toBeNull();
      act(() => useChapterStore.getState().pause());
      expect(screen.getByRole('region', { name: 'Magnetic field' })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Composition' })).toBeInTheDocument();
    });

    it('is disabled when the body has no details file', () => {
      useDetailsStore.setState({ entries: { earth: { status: 'missing' } } });
      useSelectionStore.setState({ selectedId: 'earth' });
      act(() => useExploreStore.getState().enter('earth'));
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('button', { name: 'Play chapters' })).toHaveAttribute('aria-disabled', 'true');
    });

    it('shows Loading chapters… while the details load, with no cards', () => {
      useDetailsStore.setState({ entries: { earth: { status: 'loading' } } });
      useSelectionStore.setState({ selectedId: 'earth' });
      act(() => useExploreStore.getState().enter('earth'));
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useChapterStore.getState().start('earth'));
      expect(screen.getByText('Loading chapters…')).toBeInTheDocument();
    });

    it('phone: a paused card hides the bar and closing the card brings it back', async () => {
      setWidth(true);
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('region', { name: 'Chapters' })).toBeInTheDocument();
      act(() => useExploreStore.getState().selectFeature('hellas-planitia'));
      expect(screen.queryByRole('region', { name: 'Chapters' })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Close feature card' }));
      expect(screen.getByRole('region', { name: 'Chapters' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Surface', checked: true })).toHaveFocus();
    });

    it('moves lost focus between a feature card and chapter playback on a phone', () => {
      setWidth(true);
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useChapterStore.getState().start('mars', 'surface'));
      act(() => useExploreStore.getState().selectFeature('olympus-mons'));
      screen.getByRole('button', { name: 'Pause' }).focus();
      act(() => useChapterStore.getState().pause());
      expect(screen.getByRole('button', { name: 'Close feature card' })).toHaveFocus();
      act(() => useChapterStore.getState().play());
      expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus();
    });

    it('phone: playing on a Missions beat shows the bar and not the panel; paused shows the panel and not the bar', () => {
      setWidth(true);
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useChapterStore.getState().start('mars', 'missions'));
      expect(useExploreStore.getState().missionsOpen).toBe(true);
      expect(screen.getByRole('region', { name: 'Chapters' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Missions' })).toBeNull();
      act(() => useChapterStore.getState().pause());
      expect(screen.getByRole('dialog', { name: 'Missions' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Chapters' })).toBeNull();
    });

    it('phone: while playing only the bar shows at the bottom (no feature or layer list button); a pause brings them back', () => {
      setWidth(true);
      explore('mars');
      const { unmount } = render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('button', { name: /^All features/ })).toBeInTheDocument();
      act(() => useChapterStore.getState().start('mars', 'overview'));
      expect(screen.getByRole('region', { name: 'Chapters' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^All features/ })).toBeNull();
      act(() => useChapterStore.getState().pause());
      expect(screen.getByRole('button', { name: /^All features/ })).toBeInTheDocument();
      unmount();
      act(() => useChapterStore.getState().stop());
      act(() => useExploreStore.getState().leave());
      explore('earth', 'interior');
      render(<ExploreOverlay catalog={catalog} />);
      expect(screen.getByRole('button', { name: /^Layers/ })).toBeInTheDocument();
      act(() => useChapterStore.getState().start('earth', 'interior'));
      expect(screen.queryByRole('button', { name: /^Layers/ })).toBeNull();
    });

    it('opening the missions panel closes the chart', async () => {
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useExploreStore.getState().toggleChart(true));
      await userEvent.click(document.querySelector('.explore-missions__open')!);
      expect(useExploreStore.getState().chartOpen).toBe(false);
      expect(useExploreStore.getState().missionsOpen).toBe(true);
    });

    it('opening the chart closes the missions panel', async () => {
      explore('mars');
      render(<ExploreOverlay catalog={catalog} />);
      act(() => useExploreStore.getState().showMissions(true));
      await userEvent.click(screen.getByRole('button', { name: /Open full chart/ }));
      expect(useExploreStore.getState().chartOpen).toBe(true);
      expect(useExploreStore.getState().missionsOpen).toBe(false);
    });
  });
});
