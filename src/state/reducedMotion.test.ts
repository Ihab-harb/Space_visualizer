import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion, resetReducedMotionForTests } from './reducedMotion';

function fakeMatchMedia() {
  const state = { calls: 0, listener: null as ((e: { matches: boolean }) => void) | null };
  const matchMedia = vi.fn(() => {
    state.calls++;
    return {
      matches: false,
      addEventListener: (_type: string, l: (e: { matches: boolean }) => void) => {
        state.listener = l;
      },
    };
  });
  return { state, matchMedia };
}

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetReducedMotionForTests();
  });

  it('asks matchMedia once and follows the change event', () => {
    const { state, matchMedia } = fakeMatchMedia();
    vi.stubGlobal('window', { matchMedia });
    resetReducedMotionForTests();
    for (let i = 0; i < 100; i++) expect(prefersReducedMotion()).toBe(false);
    expect(state.calls).toBe(1);
    state.listener!({ matches: true });
    expect(prefersReducedMotion()).toBe(true);
    state.listener!({ matches: false });
    expect(prefersReducedMotion()).toBe(false);
    expect(state.calls).toBe(1);
  });

  it('reads false when matchMedia is missing', () => {
    vi.stubGlobal('window', {});
    resetReducedMotionForTests();
    expect(prefersReducedMotion()).toBe(false);
  });

  it.each([true, false])('removes the registered listener on reset (legacy=%s)', (legacy) => {
    const add = vi.fn();
    const remove = vi.fn();
    const query = legacy
      ? { matches: false, addListener: add, removeListener: remove }
      : { matches: false, addEventListener: add, removeEventListener: remove };
    vi.stubGlobal('window', { matchMedia: () => query });
    expect(prefersReducedMotion()).toBe(false);
    expect(add).toHaveBeenCalledTimes(1);
    const args = add.mock.calls[0]!;
    args.at(-1)({ matches: true });
    expect(prefersReducedMotion()).toBe(true);
    resetReducedMotionForTests();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(...args);
  });

  it('reads false when there is no window', () => {
    vi.stubGlobal('window', undefined);
    resetReducedMotionForTests();
    expect(prefersReducedMotion()).toBe(false);
  });
});
