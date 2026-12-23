// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDevicePixelRatio } from './useDevicePixelRatio';

afterEach(() => vi.unstubAllGlobals());

it('reads the display ratio, follows the new resolution and releases its listeners', () => {
  const first = new EventTarget();
  const second = new EventTarget();
  const removeFirst = vi.spyOn(first, 'removeEventListener');
  const removeSecond = vi.spyOn(second, 'removeEventListener');
  const matchMedia = vi.fn((query: string) => query === '(resolution: 1dppx)' ? first : second);
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('matchMedia', matchMedia);
  const { result, unmount } = renderHook(useDevicePixelRatio);
  expect(result.current).toBe(1);
  expect(matchMedia).toHaveBeenCalledWith('(resolution: 1dppx)');

  vi.stubGlobal('devicePixelRatio', 2);
  act(() => first.dispatchEvent(new Event('change')));
  expect(result.current).toBe(2);
  expect(matchMedia).toHaveBeenCalledWith('(resolution: 2dppx)');
  expect(removeFirst).toHaveBeenCalledWith('change', expect.any(Function));
  unmount();
  expect(removeSecond).toHaveBeenCalledWith('change', expect.any(Function));
});
