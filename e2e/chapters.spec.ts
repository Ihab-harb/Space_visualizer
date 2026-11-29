import { expect, test, type Page } from '@playwright/test';
import { holdLongTimers } from './holdTimers';

/**
 * The chapters end to end (M2b.5 spec §5–§9): open by link, play, step, pause on a drag, pause on Esc, start from the bottom
 * bar, the missions timeline, the auto-advance, and leaving mid-play. Quality is Low throughout (SwiftShader);
 * `window.__svExplore()` (dev only) reads the scene's Explore frame.
 */

let pageErrors: string[] = [];
let shaderErrors: string[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  shaderErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|THREE\.WebGLProgram/.test(msg.text())) shaderErrors.push(msg.text().slice(0, 500));
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(shaderErrors).toEqual([]);
});

const JD = 2461317.5;
const header = (page: Page) => page.getByRole('banner', { name: 'Selected body' });
const bar = (page: Page) => page.getByRole('region', { name: 'Chapters', exact: true });
const caption = (page: Page) => bar(page).locator('.chapter-bar__caption');
const playButton = (page: Page) => bar(page).locator('.chapter-bar__play');
const chapterList = (page: Page) => bar(page).getByRole('list', { name: 'Chapter list' });
const tab = (page: Page, name: 'Surface' | 'Interior' | 'Fields') => page.getByRole('radiogroup', { name: 'Explore section' }).getByRole('radio', { name, exact: true });

async function open(page: Page, query: string) {
  await page.goto(`/?jd=${JD}&quality=low&${query}`);
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => typeof window.__svExplore === 'function');
}

/** Waits until the scene shows the body in Explore with its focus fully in. */
async function settled(page: Page, bodyId: string) {
  await page.waitForFunction(
    (bodyId) => {
      const e = window.__svExplore?.();
      return !!e && e.bodyId === bodyId && e.focus >= 1;
    },
    bodyId,
    { timeout: 30_000 },
  );
}

/** Waits until the body has fully closed and the normal interface is back. */
async function closed(page: Page) {
  await page.waitForFunction(() => window.__svExplore?.() === null, null, { timeout: 30_000 });
  await expect(header(page)).toBeVisible();
}

/** Opens Mars paused on Interior, then plays. */
async function marsPlaying(page: Page) {
  await open(page, 'target=mars&pause=1&chapter=interior');
  await expect(playButton(page)).toHaveText('Play', { timeout: 30_000 });
  await settled(page, 'mars');
  await page.keyboard.press('c');
  await expect(playButton(page)).toHaveText('Pause');
}

test('chapter=interior opens Mars paused on Interior, with its cited caption', async ({ page }) => {
  await open(page, 'target=mars&pause=1&chapter=interior');
  await expect(bar(page)).toBeVisible();
  const items = chapterList(page).getByRole('button');
  await expect(items).toHaveText(['Overview', 'Surface', 'Interior', 'Fields', 'Missions'], { timeout: 30_000 });
  await expect(chapterList(page).getByRole('button', { name: 'Interior' })).toHaveAttribute('aria-current', 'step');
  await expect(caption(page)).toContainText('Crust');
  expect(await caption(page).locator('a').count()).toBeGreaterThanOrEqual(1);
  await expect(caption(page).locator('a').first()).toHaveText(/^\[\d+\]$/);
  await expect(playButton(page)).toHaveText('Play');
  await expect(tab(page, 'Interior')).toHaveAttribute('aria-checked', 'true');

  // C plays; Next beat goes to the core in Half-section. Under load (several workers on SwiftShader) the checks below can take
  // longer than a beat (6 s), so the beat timer is held here: from now on a new timer of 4 s or more never fires. The
  // auto-advance has its own test below.
  await holdLongTimers(page);
  await page.keyboard.press('c');
  await expect(playButton(page)).toHaveText('Pause');
  await bar(page).getByRole('button', { name: 'Next beat' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Interior view' }).getByRole('radio', { name: 'Half-section' })).toHaveAttribute('aria-checked', 'true');
  await expect(caption(page)).toContainText('Core');
});

test('reduced motion steps through the beat while Tab navigates its controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'target=mars&pause=1&chapter=interior');
  await expect(playButton(page)).toHaveText('Play');
  await holdLongTimers(page);
  await playButton(page).click();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(playButton(page)).toBeFocused();
  await expect(playButton(page)).toHaveText('Pause');
  const progress = bar(page).locator('.chapter-bar__progress');
  await expect(progress).toHaveCSS('animation-name', 'chapter-progress');
  await expect(progress).toHaveCSS('animation-play-state', 'running');
  // Chromium may omit the default "end" in computed CSS.
  await expect(progress).toHaveCSS('animation-timing-function', /^steps\(4(?:, end)?\)$/);
  const beatDuration = await progress.evaluate((el) => (el as HTMLElement).style.animationDuration);
  expect(parseFloat(beatDuration)).toBeGreaterThan(1);
  await expect(progress).toHaveCSS('animation-duration', beatDuration);
});

test('a mouse drag on the scene pauses the chapters', async ({ page }) => {
  await marsPlaying(page);
  const box = (await page.locator('canvas').boundingBox())!;
  const x = box.x + box.width * 0.3;
  const y = box.y + box.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(playButton(page)).toHaveText('Play');
  await expect(page.getByRole('button', { name: 'Leave Explore' })).toBeVisible();
});

test('Esc only pauses while playing; then Esc steps back out of Explore', async ({ page }) => {
  await marsPlaying(page);
  await page.keyboard.press('Escape');
  await expect(playButton(page)).toHaveText('Play');
  await expect(page.getByRole('button', { name: 'Leave Explore' })).toBeVisible();
  expect(await page.evaluate(() => window.__svExplore?.()?.bodyId)).toBe('mars');
  // Each further Esc closes one thing (a card, then Explore itself).
  for (let i = 0; i < 5 && (await page.getByRole('button', { name: 'Leave Explore' }).count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  await closed(page);
});

test("the bottom bar's Chapters button opens Explore on Jupiter, playing Overview, with no Surface chapter", async ({ page }) => {
  await open(page, 'target=jupiter&pause=1');
  await expect(header(page)).toBeVisible();
  await page.locator('.bottom-bar').getByRole('button', { name: 'Chapters', exact: true }).click();
  await expect(bar(page)).toBeVisible();
  await expect(playButton(page)).toHaveText('Pause', { timeout: 30_000 });
  await expect(chapterList(page).getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-current', 'step');
  await expect(chapterList(page).getByRole('button', { name: 'Surface', exact: true })).toHaveCount(0);
  await settled(page, 'jupiter');
  expect(await page.evaluate(() => window.__svExplore?.()?.bodyId)).toBe('jupiter');
});

test('chapter=missions opens the Venus mission timeline with the first mission marked', async ({ page }) => {
  await open(page, 'target=venus&pause=1&chapter=missions');
  const dialog = page.getByRole('dialog', { name: 'Missions' });
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  const rows = dialog.locator('.explore-missions__row');
  await expect(rows.first()).toContainText('Mariner 2');
  await expect(dialog.locator('.explore-missions__row[aria-current="true"]')).toHaveCount(1);
  await expect(dialog.locator('.explore-missions__row[aria-current="true"]')).toContainText('Mariner 2');
  await expect(caption(page)).toContainText('Mariner 2');
});

test('playing on Uranus Fields, the caption moves on to the aurora by itself', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 'target=uranus&pause=1&chapter=fields');
  await expect(playButton(page)).toHaveText('Play', { timeout: 30_000 });
  const first = (await caption(page).textContent()) ?? '';
  expect(first.length).toBeGreaterThan(0);
  await page.keyboard.press('c');
  await expect(playButton(page)).toHaveText('Pause');
  await expect(caption(page)).not.toHaveText(first, { timeout: 20_000 });
  await expect(caption(page)).toContainText('aurora', { ignoreCase: true });
  await expect(chapterList(page).getByRole('button', { name: 'Fields' })).toHaveAttribute('aria-current', 'step');
});

test('leaving Explore mid-play ends the chapters; the next visit starts idle', async ({ page }) => {
  await marsPlaying(page);
  await page.getByRole('button', { name: 'Leave Explore' }).click();
  await closed(page);
  await page.keyboard.press('x');
  await settled(page, 'mars');
  await expect(bar(page).getByRole('button', { name: 'Play chapters' })).toBeVisible();
  await expect(bar(page).locator('.chapter-bar__caption')).toHaveCount(0);
});
