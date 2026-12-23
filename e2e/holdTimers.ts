import type { Page } from '@playwright/test';

/**
 * Holds every timer of 4 s or more: from the call on, a new `window.setTimeout` with a delay of 4000 ms or longer never fires
 * (it returns 0). Every shorter timer runs as usual. Why: SwiftShader screenshots and slow checks take longer than a chapter
 * beat (6 s or more), so the beat's timer would advance the chapters mid-check. Call it after the page has loaded.
 */
export async function holdLongTimers(page: Page): Promise<void> {
  await page.evaluate(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...args: unknown[]) => ((ms ?? 0) >= 4000 ? 0 : real(fn, ms, ...args))) as typeof window.setTimeout;
  });
}
