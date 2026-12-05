import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { Scene, Mesh, ShaderMaterial } from 'three';
import { collectConsoleErrors } from './consoleErrors';
import { holdLongTimers } from './holdTimers';

test.use({ reducedMotion: 'reduce' });
let errors: string[];
test.beforeEach(({ page }) => { errors = collectConsoleErrors(page).errors; });
test.afterEach(() => { expect(errors).toEqual([]); });

async function open(page: Page, query: string) {
  await page.goto('/?jd=2461317.9&pause=1&quality=low&' + query);
  await expect(page.locator('canvas')).toBeVisible();
  if (query.includes('style=exhibit')) {
    await expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30_000 });
  }
}

const kicker = (page: Page) => page.locator('.explore-title .explore-kicker');
const plaque = (page: Page) => page.getByRole('region', { name: 'Exhibit plaque' });

test('Mars Lab has four tabs, cited dimensions and surface pins', async ({ page }) => {
  await open(page, 'target=mars&explore=1&style=exhibit');
  await expect(kicker(page)).toHaveText('Exhibit · Lab');
  const tabs = page.getByRole('radiogroup', { name: 'Explore section' }).getByRole('radio');
  await expect(tabs).toHaveText(['Lab', 'Interior', 'Fields', 'Studio']);
  await expect(plaque(page)).toContainText('Equatorial radius');
  await expect(plaque(page)).toContainText('Lit by studio lights, not the Sun.');
  await expect(plaque(page).getByRole('link').first()).toHaveText(/^\[\d+\]$/);
  await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(5);
});

test('key 5 opens Studio and S restores Realistic Surface', async ({ page }) => {
  await open(page, 'target=mars&explore=1&style=exhibit');
  await page.keyboard.press('5');
  await expect(kicker(page)).toHaveText('Exhibit · Studio');
  await expect(plaque(page)).toBeVisible();
  await expect(page.locator('.xpin:visible')).toHaveCount(0);
  await page.keyboard.press('s');
  await expect(kicker(page)).toHaveText('Explore · Surface');
  await expect(page.getByRole('radio', { name: 'Surface', exact: true })).toBeChecked();
});

test('a Studio link opens on Surface in Realistic', async ({ page }) => {
  await open(page, 'target=mars&explore=1&view=studio');
  await expect(page.getByRole('radio', { name: 'Surface', exact: true })).toBeChecked();
});

test('Earth exploded shows its four labelled layers in Exhibit', async ({ page }) => {
  await open(page, 'target=earth&explore=1&view=exploded&style=exhibit');
  await expect(kicker(page)).toHaveText('Exhibit · Interior');
  await expect(page.locator('.xlabel:not([data-mode="hidden"])')).toHaveCount(4, { timeout: 30_000 });
});

test('the first Earth Overview beat plays in Studio', async ({ page }) => {
  await open(page, 'target=earth&chapter=overview&style=exhibit');
  await expect(page.locator('.chapter-bar__play')).toHaveText('Play');
  await holdLongTimers(page);
  await page.keyboard.press('c');
  await expect(page.locator('.chapter-bar__play')).toHaveText('Pause');
  await expect(kicker(page)).toHaveText('Exhibit · Studio');
});

async function brightDisc(png: Buffer) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, right = -1, top = info.height, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (data[i]! < 95 || data[i + 1]! < 48) continue;
      left = Math.min(x, left); right = Math.max(x, right);
      top = Math.min(y, top); bottom = Math.max(y, bottom);
    }
  }
  expect(right - left).toBeGreaterThan(50);
  expect(bottom - top).toBeGreaterThan(50);
  return [left, right, top, bottom];
}

test('reduced motion holds the Studio silhouette still', async ({ page }) => {
  await open(page, 'target=mars&explore=1&view=studio&style=exhibit');
  await expect(kicker(page)).toHaveText('Exhibit · Studio');
  await page.waitForFunction(() => window.__svExplore?.()?.focus === 1);
  const canvas = page.locator('canvas');
  const style = '.explore-overlay,.label-layer,.sky-credit,.chapter-bar {visibility:hidden !important}';
  const first = await brightDisc(await canvas.screenshot({ style }));
  await page.waitForTimeout(1000);
  const second = await brightDisc(await canvas.screenshot({ style }));
  first.forEach((v, i) => expect(Math.abs(v - second[i]!)).toBeLessThanOrEqual(1));
});

test('leaving Lab restores the star sky and body labels', async ({ page }) => {
  await open(page, 'target=mars&explore=1&style=exhibit');
  await expect(kicker(page)).toHaveText('Exhibit · Lab');
  const skyVisible = () => page.evaluate(() => {
    const composer = window.__svComposer?.() as { passes: { scene?: Scene }[] } | undefined;
    let found = false;
    composer?.passes[0]?.scene?.traverseVisible(obj => {
      const material = (obj as Mesh).material as ShaderMaterial | undefined;
      if (material?.uniforms?.uSky?.value) found = true;
    });
    return found;
  });
  await expect.poll(skyVisible).toBe(false);
  await page.keyboard.press('Escape');
  await expect(kicker(page)).toHaveCount(0);
  await expect.poll(skyVisible, { timeout: 30_000 }).toBe(true);
  await expect.poll(() => page.locator('.body-label:visible').count()).toBeGreaterThan(0);
});
