import { expect, test, type Page } from '@playwright/test';
import type { Scene } from 'three';

const url = '/?jd=2461317.5&pause=1&quality=low&fx=0';
const paths = (page: Page) => page.evaluate(() => {
  const scene = (window.__svComposer?.() as { passes: { scene: Scene }[] } | undefined)?.passes[0]?.scene;
  return ['vesta', 'eros', 'itokawa', 'ryugu', 'pallas', 'psyche', 'halley', '67p'].filter(id => scene?.getObjectByName('orbit-' + id)?.visible);
});
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the small-body filter keeps search, paths, labels, selection and shared URLs together', async ({ page }) => {
  // Navigation can finish before the catalogue and scene are mounted.
  const firstFrame = () => page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  await page.goto(url + '&target=eros&dist=60&small=near-earth');
  await firstFrame();
  await expect(page.locator('.header h1')).toHaveText('Eros');
  await expect.poll(() => paths(page)).toEqual(['eros', 'itokawa', 'ryugu']);
  await page.getByText('Layers', { exact: true }).click();
  const filter = page.getByRole('combobox', { name: 'Small bodies', exact: true });
  await expect(filter).toHaveValue('near-earth');
  await filter.selectOption('main-belt');
  await expect(page.locator('[data-label-id="eros"]')).toHaveCount(0);
  await expect(page.locator('.header h1')).toHaveText('Solar System');
  await expect.poll(() => paths(page)).toEqual(['vesta', 'pallas', 'psyche']);
  expect(new URL(page.url()).searchParams.has('target')).toBe(false);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('433');
  await expect(page.getByRole('option', { name: /Eros/ })).toHaveCount(0);
  await search.fill('2');
  await search.press('Enter');
  await expect(page.locator('.header h1')).toHaveText('Pallas');
  await filter.selectOption('comet');
  await expect.poll(() => paths(page)).toEqual(['halley','67p']);
  await page.reload();
  await firstFrame();
  await expect.poll(() => paths(page)).toEqual(['halley','67p']);
  await page.getByText('Layers', { exact: true }).click();
  await filter.selectOption('none');
  await expect(page.locator('[data-label-id="halley"]')).toHaveCount(0);
  await expect(page.locator('[data-label-id="earth"]')).toHaveCount(1);
  await filter.selectOption('all');
  await expect.poll(() => paths(page)).toHaveLength(8);
  expect(new URL(page.url()).searchParams.has('small')).toBe(false);
});

test('the designation opens the cited comet solution and nucleus note', async ({ page }) => {
  await page.goto(url);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('67P');
  await search.press('Enter');
  await expect(page.locator('.header h1')).toHaveText('67P/Churyumov-Gerasimenko');
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  const drawer = page.locator('.drawer');
  await expect(drawer).toContainText('K284/1');
  await expect(drawer).toContainText('2457305.5 TDB');
  await expect(drawer).toContainText('Only the nucleus');
  await expect(drawer.locator('a[href*="sbdb.api?des=67P"]').first()).toBeAttached();
});

test('a filtered link cannot enter Explore on a hidden body', async ({ page }) => {
  await page.goto(url + '&small=comet&target=vesta&explore=1');
  await expect(page.locator('[data-label-id="halley"]')).toHaveCount(1);
  await expect(page.locator('[data-label-id="vesta"]')).toHaveCount(0);
  await expect(page.locator('.explore-title')).toHaveCount(0);
});

test('an unavailable date hides the comet path and labels', async ({ page }) => {
  await page.goto('/?date=1950-01-01T12:00:00&pause=1&quality=low&target=halley');
  await expect(page.locator('.header__subtitle')).toContainText('Position known from 1 Jan 1980');
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  await expect.poll(() => paths(page)).toEqual(['vesta']);
  await expect(page.locator('[data-label-id="halley"]')).toBeHidden();
});

test('Ryugu opens from its designation with a matching solution, citation and sphere label', async ({ page }) => {
  await page.goto(url + '&small=near-earth');
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('162173');
  await search.press('Enter');
  await expect(page.locator('.header h1')).toHaveText('Ryugu');
  await expect(page.locator('.header')).toContainText(/illustrative sphere/i);
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  const drawer = page.locator('.drawer');
  await expect(drawer).toContainText('270');
  await expect(drawer.locator('a[href*="sbdb.api?des=162173"]')).toHaveCount(1);
  await expect(drawer.getByRole('button', { name: 'View 3D shape' })).toBeVisible();
});

test.describe('a date with no position for the selected body', () => {
  const at = (query: string) => '/?pause=1&quality=low&fx=0&' + query;
  async function ready(page: Page, link: string) {
    await page.goto(link);
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  }
  const camera = (page: Page) => page.evaluate(() => window.__svCamera!());
  const overview = { view: 'orbit', targetId: 'sun', distanceKm: 2.2e9 };
  async function goTo1970(page: Page) {
    await page.locator('#date-input').fill('1970-01-01');
    await page.locator('#date-input').press('Enter');
  }

  for (const cam of ['orbit', 'follow']) test(`${cam} goes to the Sun overview, not inside the Sun`, async ({ page }) => {
    await ready(page, at(`jd=2461317.5&target=eros&dist=57&cam=${cam}`));
    await expect.poll(() => camera(page)).toMatchObject({ view: cam, targetId: 'eros' });
    await goTo1970(page);
    await expect.poll(() => camera(page)).toEqual(overview);
    await expect(page.locator('.header')).toContainText('Position known from 1 Jan 1980');
  });

  test('a link to that date opens on the overview and offers no Explore', async ({ page }) => {
    await ready(page, at('date=1970-01-01&target=eros&explore=1'));
    await expect.poll(() => camera(page)).toEqual(overview);
    const explore = page.locator('.header').getByRole('button', { name: /Explore/ });
    await expect(explore).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('x');
    await page.keyboard.press('c');
    await expect(page.locator('.header h1')).toBeVisible();
    expect(await page.evaluate(() => window.__svExplore!())).toBeNull();
    await expect(page.getByText(/no known position at this date\): 7 bodies/)).toBeVisible();
    await expect(page.getByText(/rough|lower.accuracy/)).toHaveCount(0);
  });

  test('Top-down frames the Sun, and a moon falls back to its planet', async ({ page }) => {
    await ready(page, at('date=1970-01-01&target=eros&cam=top'));
    await expect.poll(() => camera(page)).toMatchObject({ view: 'top', targetId: 'sun' });
    expect((await camera(page)).distanceKm).toBeGreaterThan(1e8);
    await ready(page, at('date=1750-01-01&target=moon'));
    await expect.poll(() => camera(page)).toMatchObject({ view: 'orbit', targetId: 'earth' });
    await expect(page.locator('.header')).toContainText('Position known from 1 Jan 1800 to 5 Jan 2051 only');
    await expect(page.locator('[data-label-id="earth"]')).toHaveCount(1);
    await ready(page, at('date=2100-01-01&target=io'));
    await expect.poll(() => camera(page)).toMatchObject({ view: 'orbit', targetId: 'jupiter' });
  });
});
