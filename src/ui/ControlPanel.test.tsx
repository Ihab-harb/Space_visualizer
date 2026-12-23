// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRenderStore } from '../state/renderStore';
import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { ControlPanel } from './ControlPanel';

beforeEach(() => useViewStore.setState({ view: 'orbit', coRotate: false, scaleMode: 'readable', style: 'realistic' }));

describe('ControlPanel', () => {
  it('switches style in both directions with keyboard-accessible controls', async () => {
    const user = userEvent.setup();
    render(<ControlPanel />);
    const exhibit = screen.getByRole('button', { name: 'Exhibit' });
    const realistic = screen.getByRole('button', { name: 'Realistic' });
    for (const button of [exhibit, realistic]) {
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute('aria-disabled');
      expect(button.title).toMatch(/\(key S\)$/);
    }
    realistic.focus();
    await user.tab();
    expect(exhibit).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(useViewStore.getState().style).toBe('exhibit');
    expect(exhibit).toHaveAttribute('aria-pressed', 'true');
    await user.click(realistic);
    expect(realistic).toHaveAttribute('aria-pressed', 'true');
    expect(exhibit).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/S style/)).toBeVisible();
  });

  it('publishes its bottom edge for the drawer', () => {
    const { unmount } = render(<ControlPanel />);
    expect(document.documentElement.style.getPropertyValue('--control-panel-bottom')).toMatch(/px$/);
    unmount();
    expect(document.documentElement.style.getPropertyValue('--control-panel-bottom')).toBe('');
  });

  it('the Controls button toggles the phone dropdown', async () => {
    useUiStore.setState({ controlsOpen: false });
    render(<ControlPanel />);
    await userEvent.click(screen.getByRole('button', { name: 'Controls' }));
    expect(useUiStore.getState().controlsOpen).toBe(true);
    expect(screen.getByRole('button', { name: 'Controls' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('switches views with buttons and shows co-rotation only in follow view', async () => {
    const user = userEvent.setup();
    render(<ControlPanel />);
    expect(screen.queryByLabelText('Rotate with body')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Follow' }));
    expect(useViewStore.getState().view).toBe('follow');
    expect(screen.getByRole('button', { name: 'Follow' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByLabelText('Rotate with body'));
    expect(useViewStore.getState().coRotate).toBe(true);
  });

  it('commits the From-body site on Enter as well as on blur, in degrees', async () => {
    const user = userEvent.setup();
    useViewStore.setState({ view: 'ground', latitude: 0, longitude: 0 });
    render(<ControlPanel />);
    const latitude = screen.getByLabelText('Latitude (°)');
    const longitude = screen.getByLabelText('Longitude E (°)');
    await user.clear(latitude);
    await user.type(latitude, '-89{Enter}');
    expect(useViewStore.getState().latitude).toBe(-89);
    expect(latitude).toHaveValue(-89);
    await user.clear(longitude);
    await user.type(longitude, '190');
    await user.tab();
    expect(useViewStore.getState().longitude).toBe(-170);
    expect(longitude).toHaveValue(-170);
  });

  it('lists the flight keys in Fly without the S style key, which moves there', () => {
    useViewStore.setState({ view: 'fly' });
    render(<ControlPanel />);
    const hint = screen.getByText(/WASD move/);
    expect(hint).not.toHaveTextContent('S style');
  });

  it('switches scale mode', async () => {
    const user = userEvent.setup();
    render(<ControlPanel />);
    await user.click(screen.getByRole('button', { name: 'True scale' }));
    expect(useViewStore.getState().scaleMode).toBe('true');
  });
});

describe('quality and camera effects', () => {
  beforeEach(() => useRenderStore.setState({ mode: 'auto', level: 'high', effects: true }));
  it('shows the Auto level and switches quality from the buttons', async () => {
    render(<ControlPanel />);
    expect(screen.getByRole('button', { name: /Auto · High/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Medium' }));
    expect(useRenderStore.getState()).toMatchObject({ mode: 'medium', level: 'medium' });
  });
  it('toggles camera effects from the checkbox', async () => {
    render(<ControlPanel />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Camera effects/ }));
    expect(useRenderStore.getState().effects).toBe(false);
  });
});

describe('control panel edge', () => {
  it('publishes its bottom edge as --control-panel-bottom while mounted and on resize', () => {
    let callback: ResizeObserverCallback = () => undefined;
    const disconnect = vi.fn();
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    let bottom = 102;
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ bottom }) as DOMRect);
    const root = document.documentElement.style;
    const { unmount } = render(<ControlPanel />);
    expect(root.getPropertyValue('--control-panel-bottom')).toBe('102px');
    bottom = 195;
    act(() => callback([], {} as ResizeObserver));
    expect(root.getPropertyValue('--control-panel-bottom')).toBe('195px');
    unmount();
    expect(disconnect).toHaveBeenCalled();
    expect(root.getPropertyValue('--control-panel-bottom')).toBe('');
    rect.mockRestore();
    vi.unstubAllGlobals();
  });
});
