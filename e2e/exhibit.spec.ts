import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Mesh, Scene } from 'three';
import type { BodiesFile } from '../src/core/catalog/schema';
import { collectConsoleErrors } from './consoleErrors';
import { holdLongTimers } from './holdTimers';

const catalogue: BodiesFile = JSON.parse(readFileSync('public/data/solar-system/bodies.json', 'utf8'));
const modelCount = catalogue.bodies.length;

test.use({ reducedMotion: 'reduce' });
let errors: string[];
test.beforeEach(({ page }) => { errors = collectConsoleErrors(page).errors; });
test.afterEach(() => { expect(errors).toEqual([]); });

async function open(page: Page, query: string, jd = 2461317.5) {
  await page.goto(`/?jd=${jd}&quality=low&pause=1&${query}`);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
}

const ready = (page: Page) => expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30_000 });
const pressed = (page: Page, name: 'Exhibit' | 'Realistic') => expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

/** Inspect the scene used by the composer. A placeholder has the same mesh topology and one uniform colour. */
async function mountedFacets(page: Page) {
  return page.evaluate(() => {
    const composer = window.__svComposer?.() as { passes: Array<{ scene?: Scene }> } | undefined;
    const scene = composer?.passes[0]?.scene;
    if (!scene) return null;
    let models = 0, placeholders = 0;
    scene.traverse(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || mesh.geometry.getAttribute('position')?.count !== 61_440) return;
      const colour = mesh.geometry.getAttribute('aColor');
      if (!colour) return;
      const rgb = colour.array;
      if (rgb.some((value, i) => value !== rgb[i % 3])) models++;
      else placeholders++;
    });
    return { models, placeholders };
  });
}

test('an Exhibit link mounts all palette meshes and labels the selected body', async ({ page }) => {
  await open(page, 'target=mars&style=exhibit');
  await pressed(page, 'Exhibit');
  await ready(page);
  await expect(page.locator('.header .stylized-tag')).toHaveText('Stylized');
  await expect.poll(() => mountedFacets(page)).toEqual({ models: modelCount, placeholders: 0 });
});

for (const body of ['io', 'deimos'] as const) {
  test(`shows the ${body} Exhibit model and its colour provenance`, async ({ page }, testInfo) => {
    await open(page, `target=${body}&style=exhibit&dist=${body === 'io' ? 12000 : 60}&azSun=45&el=12`);
    await ready(page);
    await pressed(page, 'Exhibit');
    await page.keyboard.press('f');
    const drawer = page.locator('.drawer');
    if (body === 'io') {
      await expect(drawer.locator('a[href="#source-usgs-io-ssi-voyager-color"]').first()).toBeVisible();
    } else {
      await expect(drawer.getByText('This model uses shades of an illustrative colour without a surface map.', { exact: true }).first()).toBeVisible();
    }
    await page.screenshot({ path: testInfo.outputPath(`${body}.png`) });
  });
}

test('a link without a style opens in Realistic', async ({ page }) => {
  await open(page, 'target=mars');
  await pressed(page, 'Realistic');
  await expect(page.locator('.stylized-tag')).toHaveCount(0);
});

test('S switches to Exhibit and restores the Realistic geometry', async ({ page }) => {
  await open(page, 'target=mars');
  await pressed(page, 'Realistic');
  await page.keyboard.press('s');
  await pressed(page, 'Exhibit');
  await ready(page);
  await page.keyboard.press('s');
  await pressed(page, 'Realistic');
  await expect.poll(() => mountedFacets(page)).toEqual({ models: 0, placeholders: 0 });
});

test('the facts drawer cites the relief and colours of the stylized Mars model', async ({ page }) => {
  await open(page, 'target=mars&style=exhibit');
  await ready(page);
  await page.keyboard.press('f');
  const drawer = page.locator('.drawer');
  await expect(drawer.getByRole('heading', { name: 'Exhibit model (stylized)', exact: true })).toBeVisible();
  const list = drawer.getByRole('list', { name: 'Exhibit model (stylized)' });
  await expect(list.getByRole('link')).toHaveCount(2);
  for (const [label, sourceId] of [['Stylized relief', 'usgs-mars-mola-dem'], ['Stylized colours', 'usgs-mars-viking-color']]) {
    const row = list.getByRole('listitem').filter({ hasText: label });
    const citation = row.getByRole('link', { name: /^Source \d+$/ });
    await expect(citation).toHaveText(/^\[\d+\]$/);
    await expect(citation).toHaveAttribute('href', '#source-' + sourceId);
  }
  await expect(drawer.getByText('Exhibit style: a stylized model built from official data. No value is read from it.', { exact: true })).toBeVisible();
});

test('switching style on Mars Surface preserves the selected pin and its card', async ({ page }) => {
  // At this rotation Olympus Mons and the Tharsis landmarks are on the facing side.
  await open(page, 'target=mars&explore=1&style=exhibit', 2461317.9);
  await ready(page);
  await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(5);
  const pin = page.locator('.xpin').and(page.getByRole('button', { name: 'Olympus Mons', exact: true }));
  await pin.click();
  const card = page.getByRole('region', { name: 'Olympus Mons', exact: true });
  await expect(card).toBeVisible();
  await page.keyboard.press('s');
  await expect(page.locator('.stylized-tag:visible')).toHaveCount(0);
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await page.keyboard.press('Escape');
  await pressed(page, 'Realistic');
});

test('a playing chapter keeps the Stylized tag visible', async ({ page }) => {
  await open(page, 'target=earth&chapter=overview&style=exhibit');
  await ready(page);
  const bar = page.getByRole('region', { name: 'Chapters', exact: true });
  const play = bar.locator('.chapter-bar__play');
  await expect(play).toHaveText('Play');
  await holdLongTimers(page);
  await page.keyboard.press('c');
  await expect(play).toHaveText('Pause');
  await expect(bar.locator('.stylized-tag')).toBeVisible();
});

test('a missing Venus model keeps its placeholder and reports the missing data', async ({ page }) => {
  await page.route('**/data/solar-system/exhibit/venus.json', route => route.fulfill({ status: 404 }));
  await open(page, 'target=venus&style=exhibit');
  await pressed(page, 'Exhibit');
  await page.keyboard.press('f');
  await expect(page.locator('.drawer').getByText('No stylized model', { exact: true })).toBeVisible();
  await expect.poll(() => mountedFacets(page), { timeout: 30_000 }).toEqual({ models: modelCount - 1, placeholders: 1 });
});
