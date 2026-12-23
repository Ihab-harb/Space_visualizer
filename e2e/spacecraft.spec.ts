import { expect, test, type Page } from '@playwright/test';
import type { Scene, Line } from 'three';
import { collectConsoleErrors } from './consoleErrors';

const NOW = '/?jd=2461317.5&pause=1&quality=low&fx=0';
test.use({ reducedMotion: 'reduce' });
test.setTimeout(90_000);

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
}
const card = (page: Page) => page.locator('header[aria-label="Selected spacecraft"]');
const label = (page: Page, id: string) => page.locator(`[data-label-id="${id}"]`);
const camera = (page: Page) => page.evaluate(() => window.__svCamera!());
/** How many of a craft's four lines are drawn, or null while it has none. */
const lines = (page: Page, id: string) => page.evaluate(name => {
  const { scene } = (window.__svComposer!() as { passes: { scene: Scene }[] }).passes[0]!;
  const group = scene.getObjectByName(name);
  return group ? { visible: group.visible, drawn: group.children.map(c => c.visible && (c as Line).geometry.drawRange.count > 1) } : null;
}, `flight-${id}`);

test('no path is downloaded until a spacecraft is shown', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  const paths: string[] = [];
  page.on('request', r => { if (/spacecraft\/.*\.bin$/.test(r.url())) paths.push(r.url().split('/').at(-1)!); });
  await open(page, NOW);
  await page.waitForTimeout(500);
  expect(paths).toEqual([]);
  await page.getByText('Layers', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Voyager 1' }).check();
  await expect(label(page, 'voyager-1')).toBeAttached();
  expect(paths).toEqual(['voyager-1.bin']);
  await page.getByRole('checkbox', { name: 'All spacecraft' }).check();
  await expect.poll(() => paths.length).toBe(7);
  await expect.poll(() => lines(page, 'voyager-1')).toMatchObject({ visible: true });
  await page.getByRole('checkbox', { name: 'All spacecraft' }).uncheck();
  await expect(label(page, 'voyager-1')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('search opens a mission, and a moment goes to the flyby', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  await open(page, NOW);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('voyager 1');
  await search.press('Enter');
  await expect(card(page).getByRole('heading', { level: 1 })).toHaveText('Voyager 1');
  await expect(card(page)).toContainText('Predicted path');
  await card(page).getByRole('button', { name: /Closest to Jupiter/ }).click();
  await expect(page.getByLabel('Simulation date')).toContainText('5 Mar 1979, 12:0');
  await expect(card(page)).toContainText(/From Jupiter34\d,\d{3} km/);
  await expect.poll(async () => (await camera(page)).targetId).toBe('voyager-1');
  expect((await camera(page)).distanceKm).toBeLessThan(600_000);
  await expect(label(page, 'voyager-1')).toBeVisible();
  // Before the flight was predicted, so no dashes are needed near Jupiter.
  await expect.poll(() => lines(page, 'voyager-1')).toMatchObject({ visible: true, drawn: [true, true, false, false] });
  expect(errors).toEqual([]);
});

test('a link opens on a spacecraft, and waits for its path', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(done => { release = done; });
  await page.route('**/spacecraft/cassini.bin', async route => { await held; await route.continue(); });
  await open(page, '/?date=2005-06-01&pause=1&quality=low&fx=0&target=cassini');
  await expect(card(page)).toContainText('Loading the path…');
  expect((await camera(page)).targetId).toBe('sun');
  release();
  await expect.poll(async () => (await camera(page)).targetId).toBe('cassini');
  await expect(card(page)).toContainText('From Saturn');
  // About Saturn, not the 9.5 AU to the Sun.
  expect((await camera(page)).distanceKm).toBeLessThan(2e7);
});

test('outside its dates a spacecraft is not drawn, and the card offers its moments', async ({ page }) => {
  await open(page, '/?date=1990-01-01&pause=1&quality=low&fx=0&target=cassini');
  await expect(card(page)).toContainText('Not launched yet.');
  await expect(label(page, 'cassini')).toBeHidden();
  expect((await camera(page)).targetId).toBe('sun');
  await card(page).getByRole('button', { name: /Huygens lands on Titan/ }).click();
  await expect(label(page, 'cassini')).toBeVisible();
  await expect.poll(async () => (await camera(page)).targetId).toBe('cassini');
});

test('a path that fails says so and loads on Retry', async ({ page }) => {
  await page.route('**/spacecraft/juno.bin', route => route.abort());
  await open(page, `${NOW}&target=juno`);
  await expect(card(page).getByRole('alert')).toContainText('Could not load the path.');
  await page.unroute('**/spacecraft/juno.bin');
  await card(page).getByRole('button', { name: 'Retry' }).click();
  await expect(card(page)).toContainText('From Jupiter');
  await expect(label(page, 'juno')).toBeVisible();
});

test('Follow keeps a spacecraft in the middle, and Top-down looks at its planet', async ({ page }) => {
  await open(page, '/?date=2005-06-01&pause=1&quality=low&fx=0&target=cassini&cam=follow');
  await expect.poll(() => camera(page)).toMatchObject({ view: 'follow', targetId: 'cassini' });
  await page.keyboard.press('3');
  await expect.poll(() => camera(page)).toMatchObject({ view: 'top', targetId: 'saturn' });
});

test('keys that need a round body do nothing on a spacecraft', async ({ page }) => {
  await open(page, `${NOW}&target=juno`);
  await expect(card(page)).toContainText('From Jupiter');
  for (const key of ['x', 'c', 'f', '4']) await page.keyboard.press(key);
  await expect(card(page)).toBeVisible();
  await expect(page.locator('.explore-title')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chapters' })).toHaveAttribute('aria-disabled', 'true');
  expect((await camera(page)).view).toBe('orbit');
});

test('the Missions list opens a mission at its body', async ({ page }) => {
  await open(page, `${NOW}&target=jupiter&explore=1`);
  await page.getByRole('button', { name: /Missions/ }).first().click();
  await page.getByRole('button', { name: 'See Voyager 2: Closest to Jupiter' }).click();
  await expect(card(page).getByRole('heading', { level: 1 })).toHaveText('Voyager 2');
  await expect(page.getByLabel('Simulation date')).toContainText('9 Jul 1979');
  await expect.poll(async () => (await camera(page)).targetId).toBe('voyager-2');
});

test('on a phone the card stays small and the moments scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, `${NOW}&target=voyager-2`);
  await expect(card(page)).toContainText('From the Sun');
  const box = (await card(page).boundingBox())!;
  expect(box.height).toBeLessThan(330);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await card(page).getByRole('button', { name: /Closest to Neptune/ }).click();
  await expect(card(page)).toContainText('From Neptune');
});

/** The model of a craft: whether it is drawn, and whether a named part of it is. */
const model = (page: Page, id: string, part = '') => page.evaluate(([name, wanted]) => {
  const { scene } = (window.__svComposer!() as { passes: { scene: Scene }[] }).passes[0]!;
  const group = scene.getObjectByName(name!);
  if (!group) return null;
  const parts: boolean[] = [];
  group.traverse(o => { if (wanted && o.name.startsWith(wanted)) parts.push(o.visible); });
  return { visible: group.visible, parts };
}, [`model-${id}`, part]);

test('a close-up loads the model once it is needed, and Centre view brings the marker back', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  const models: string[] = [];
  page.on('request', r => { if (r.url().endsWith('.glb')) models.push(r.url().split('/').at(-1)!); });
  await open(page, '/?date=2015-07-14T11:48:00&pause=1&quality=low&fx=0&target=new-horizons');
  await expect(card(page).getByRole('button', { name: 'Close-up' })).toBeEnabled();
  await page.waitForTimeout(500);
  expect(models).toEqual([]);
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect.poll(() => model(page, 'new-horizons'), { timeout: 20_000 }).toMatchObject({ visible: true });
  expect(models).toEqual(['new-horizons.glb']);
  expect((await camera(page)).distanceKm).toBeLessThan(0.05);
  await expect(label(page, 'new-horizons')).toHaveCount(0);
  // As near as the wheel goes, the camera stays outside the model.
  await page.mouse.move(900, 400);
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -600);
  await expect.poll(async () => (await camera(page)).distanceKm).toBeLessThan(0.0035);
  expect((await camera(page)).distanceKm).toBeGreaterThan(0.0022);
  await card(page).getByRole('button', { name: 'Centre view' }).click();
  await expect(label(page, 'new-horizons')).toBeVisible();
  await expect.poll(() => model(page, 'new-horizons')).toBeNull();
  expect(errors).toEqual([]);
});

test('Cassini carries Huygens until its release', async ({ page }) => {
  for (const [date, aboard] of [['2004-12-20', true], ['2005-06-01', false]] as const) {
    await open(page, `/?date=${date}&pause=1&quality=low&fx=0&target=cassini`);
    await card(page).getByRole('button', { name: 'Close-up' }).click();
    await expect.poll(() => model(page, 'cassini', 'huygens'), { timeout: 20_000 }).toEqual({ visible: true, parts: [aboard, aboard] });
  }
});

test('a model that fails leaves the marker, says so and loads on Retry', async ({ page }) => {
  let broken = true;
  await page.route('**/*.glb', route => (broken ? route.fulfill({ status: 404, body: '' }) : route.continue()));
  await open(page, '/?date=1989-08-25T04:00:00&pause=1&quality=low&fx=0&target=voyager-2');
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect(card(page).getByRole('alert')).toContainText('Could not load the 3D model.');
  await expect(label(page, 'voyager-2')).toBeAttached();
  broken = false;
  await card(page).getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => model(page, 'voyager-2'), { timeout: 20_000 }).toMatchObject({ visible: true });
  await expect(card(page).getByRole('alert')).toHaveCount(0);
});

test('leaving before the model has arrived ends the message about it', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(done => { release = done; });
  await page.route('**/*.glb', async route => { await held; await route.continue(); });
  await open(page, '/?date=1989-08-25T04:00:00&pause=1&quality=low&fx=0&target=voyager-2');
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect(card(page)).toContainText('Loading the 3D model');
  await card(page).getByRole('button', { name: 'Centre view' }).click();
  await expect(card(page)).not.toContainText('Loading the 3D model');
  release();
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect.poll(() => model(page, 'voyager-2'), { timeout: 20_000 }).toMatchObject({ visible: true });
  await expect(card(page)).not.toContainText('Loading the 3D model');
});

test('switching a craft off in its close-up gives the lines back', async ({ page }) => {
  await open(page, '/?date=1989-08-25T04:00:00&pause=1&quality=low&fx=0&target=voyager-2&craft=voyager-2,cassini');
  /** Whether the group that holds every orbit and flight line is drawn. */
  const linesDrawn = () => page.evaluate(() => {
    const { scene } = (window.__svComposer!() as { passes: { scene: Scene }[] }).passes[0]!;
    return scene.getObjectByName('flight-cassini')?.parent?.visible;
  });
  await expect.poll(linesDrawn).toBe(true);
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect.poll(linesDrawn, { timeout: 20_000 }).toBe(false);
  await page.getByText('Layers', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Voyager 2' }).uncheck();
  await expect.poll(linesDrawn).toBe(true);
});

test('a close-up stays on its craft while time runs fast', async ({ page }) => {
  await open(page, '/?date=2005-06-01&pause=1&quality=low&fx=0&target=cassini');
  await card(page).getByRole('button', { name: 'Close-up' }).click();
  await expect.poll(() => model(page, 'cassini'), { timeout: 20_000 }).toMatchObject({ visible: true });
  const before = (await camera(page)).distanceKm;
  await page.getByLabel('Speed').selectOption({ index: 3 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForTimeout(1500);
  expect(await model(page, 'cassini')).toMatchObject({ visible: true });
  expect(await camera(page)).toMatchObject({ targetId: 'cassini', distanceKm: before });
});
