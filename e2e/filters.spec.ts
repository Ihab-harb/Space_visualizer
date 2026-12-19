import { expect, test, type Page } from '@playwright/test';
import { collectConsoleErrors } from './consoleErrors';

const url = '/?jd=2461317.5&pause=1&quality=low&fx=0';
const filters = (page: Page) => page.getByRole('button', { name: 'Filters', exact: true });
const labels = (page: Page) => page.locator('[data-label-id]');
test.use({ reducedMotion: 'reduce' });

test('a parent filter keeps moons functional with no visible Sun, Earth or parent', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  await page.goto(url + '&cam=top&target=jupiter');
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Parent body').selectOption('jupiter');
  await expect(panel.getByRole('status')).toContainText('4 of 35');
  await panel.getByRole('button', { name: 'Apply filters' }).click();
  await expect(labels(page)).toHaveCount(4);
  await expect(page.locator('.header h1')).toHaveText('Solar System');
  await expect(page.locator('[data-label-id="io"]')).toBeVisible();
  await expect(page.locator('[data-label-id="jupiter"]')).toHaveCount(0);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('olympus mons');
  // Only the offer to look among the asteroids and comets.
  await expect(page.getByRole('listbox').getByRole('option')).toHaveText([/^Search asteroids and comets/]);
  await search.fill('Europa');
  await search.press('Enter');
  await expect(page.locator('.header')).toContainText('From Earth');
  await page.keyboard.press('f');
  await expect(page.locator('.drawer')).toContainText('Jupiter');
  await page.reload();
  await expect(labels(page)).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('distance follows the date, updates search and drops an excluded selection', async ({ page }) => {
  await page.goto('/?jd=2451635&pause=1&quality=low&cat=planet&distance=0.99,1.01&target=earth&cam=follow');
  await expect(page.locator('.header h1')).toHaveText('Earth');
  await expect(labels(page)).toHaveCount(1);
  await page.locator('#date-input').fill('2000-01-01');
  await page.locator('#date-input').press('Enter');
  await expect(labels(page)).toHaveCount(0);
  await expect(page.locator('.header h1')).toHaveText('Solar System');
  await expect(page.getByRole('button', { name: 'Orbit', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await filters(page).click();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(labels(page)).toHaveCount(35);
});

test('unknowns, conflicting bounds, keyboard dismissal and an empty result', async ({ page }) => {
  await page.goto(url + '&small=comet');
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Minimum discovery year').fill('2006');
  await panel.getByLabel('Maximum discovery year').fill('2005');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Apply filters' })).toBeDisabled();
  await panel.getByLabel('Maximum discovery year').fill('');
  await expect(panel.getByRole('status')).toContainText('0 of 35');
  await panel.getByLabel('Include unknown discovery year').check();
  await expect(panel.getByRole('status')).not.toContainText(/^0 of/);
  await panel.getByLabel('Include unknown discovery year').uncheck();
  await panel.getByRole('button', { name: 'Apply filters' }).click();
  await expect(labels(page)).toHaveCount(0);
  await expect(page.locator('.filter-launch')).toContainText('0');
  await filters(page).click();
  await panel.getByLabel('Minimum discovery year').fill('1800');
  await page.keyboard.press('Escape');
  await expect(filters(page)).toBeFocused();
  await expect(labels(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.filter-launch')).toContainText('0');
  await expect(labels(page)).toHaveCount(0);
});

test('named presets restore camera, layers and filters locally, links work without storage', async ({ page }) => {
  await page.goto(url + '&cam=top&hide=stars,labels');
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Parent body').selectOption('mars');
  await panel.getByText('Save a preset').click();
  await panel.getByLabel('Preset name').fill('Red moons');
  await panel.getByText('Save and apply').click();
  await expect(panel).toHaveCount(0);
  expect(page.url()).not.toContain('Red');
  await page.goto(url);
  await filters(page).click();
  const choice = panel.getByLabel('Preset', { exact: true });
  await choice.selectOption('Red moons');
  await panel.getByText('Load', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Top-down' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.filter-launch')).toContainText('2');
  await expect(labels(page)).toHaveCount(0);
  const shared = page.url();
  await filters(page).click();
  await choice.selectOption('Red moons');
  await panel.getByText('Delete', { exact: true }).click();
  await panel.getByText('Confirm delete').click();
  await choice.selectOption('Moons of Jupiter');
  await panel.getByText('Load', { exact: true }).click();
  await expect(labels(page)).toHaveCount(4);
  await expect(page.locator('[data-label-id="europa"]')).toBeVisible();
  await page.waitForTimeout(750);
  await page.screenshot({ path: 'test-results/golden/17e-jupiter-moons.png' });
  await page.goto(shared);
  await expect(page.locator('.filter-launch')).toContainText('2');
  await expect(labels(page)).toHaveCount(0);
  await filters(page).click();
  await expect(choice.locator('option', { hasText: 'Red moons' })).toHaveCount(0);
});

test('blocked storage leaves the filter form usable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await page.goto(url);
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Maximum radius (km)').fill('1');
  await panel.getByText('Save a preset').click();
  await panel.getByLabel('Preset name').fill('Small');
  await panel.getByText('Save and apply').click();
  await expect(panel.getByRole('alert')).toContainText('storage is unavailable');
  await panel.getByRole('button', { name: 'Apply filters' }).click();
  await expect(labels(page)).toHaveCount(2);
  for (const id of ['itokawa', 'ryugu']) await expect(page.locator(`[data-label-id="${id}"]`)).toHaveCount(1);
});

for (const phone of [false, true]) {
  test('filters fit the ' + (phone ? 'phone' : 'desktop') + ' viewport', async ({ page }) => {
    const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 720 };
    await page.setViewportSize(viewport);
    await page.goto(url + '&target=earth&dist=39000');
    if (phone) {
      const trigger = page.getByRole('button', { name: 'Controls', exact: true });
      await trigger.click();
      const row = (await trigger.boundingBox())!;
      const button = (await filters(page).boundingBox())!;
      expect(button.x).toBeGreaterThan(row.x + row.width);
      expect(Math.abs(row.y - button.y)).toBeLessThan(5);
    }
    await filters(page).click();
    const panel = page.getByRole('dialog');
    await panel.getByLabel('Maximum radius (km)').fill('2000');
    await panel.getByRole('checkbox', { name: 'Comets' }).uncheck();
    await panel.getByLabel('Minimum discovery year').fill('1800');
    await panel.getByLabel('Include unknown discovery year').check();
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
    expect(await panel.evaluate(el => [el, ...el.querySelectorAll('.filter-scroll, fieldset, .filter-row')].every(n => n.scrollWidth <= n.clientWidth + 1))).toBe(true);
    await expect(panel.getByRole('button', { name: 'Apply filters' })).toBeInViewport();
    await expect(panel.getByLabel('Parent body')).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: 'test-results/golden/' + (phone ? '17b-phone-filters' : '17-filters') + '.png' });
    await panel.getByText('Save a preset').click();
    await panel.getByLabel('Preset name').fill('Small discoveries');
    await expect(panel.getByText('Save and apply')).toBeInViewport();
    await page.screenshot({ path: 'test-results/golden/' + (phone ? '17d-phone-save' : '17c-save') + '.png' });
    await panel.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.locator('.filter-launch')).toContainText('16');
    await expect(page.locator('[data-label-id="ryugu"]')).toHaveCount(1);
    if (phone) await expect(page.getByRole('button', { name: 'Controls', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('[data-label-id="halley"]')).toHaveCount(0);
  });
}

const OVERVIEW_KM = 2.2e9;
const camera = (page: Page) => page.evaluate(() => window.__svCamera!());
async function ready(page: Page, link: string) {
  await page.goto(link);
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
}
async function showMoonsOf(page: Page, parent: string) {
  await filters(page).click();
  await page.getByRole('dialog').getByLabel('Parent body').selectOption(parent);
  await page.getByRole('button', { name: 'Apply filters' }).click();
}
async function goToDate(page: Page, date: string) {
  await page.locator('#date-input').fill(date);
  await page.locator('#date-input').press('Enter');
}

test('filtering out the followed body takes the camera back to the Sun', async ({ page }) => {
  await ready(page, url + '&target=earth&cam=follow');
  await expect.poll(() => camera(page)).toMatchObject({ view: 'follow', targetId: 'earth' });
  await showMoonsOf(page, 'jupiter');
  await expect.poll(() => camera(page)).toEqual({ view: 'orbit', targetId: 'sun', distanceKm: OVERVIEW_KM });
});

test('filtering out the pivot takes the camera back to the Sun with nothing selected', async ({ page }) => {
  for (const cam of ['orbit', 'follow']) {
    await ready(page, url + '&target=eros&dist=57&cam=' + cam);
    await page.getByRole('button', { name: /deselect/i }).first().click();
    await expect.poll(() => camera(page)).toMatchObject({ view: cam, targetId: 'eros' });
    await showMoonsOf(page, 'jupiter');
    await expect.poll(() => camera(page)).toEqual({ view: 'orbit', targetId: 'sun', distanceKm: OVERVIEW_KM });
    await expect(page.getByRole('button', { name: 'Orbit', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
});

test('an Orbit preset moves to its own target while another body is followed', async ({ page }) => {
  await ready(page, url + '&target=mars');
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByText('Save a preset').click();
  await panel.getByLabel('Preset name').fill('Mars orbit');
  await panel.getByText('Save and apply').click();
  await ready(page, url + '&target=earth&cam=follow');
  await expect.poll(() => camera(page)).toMatchObject({ view: 'follow', targetId: 'earth' });
  await filters(page).click();
  await panel.getByLabel('Preset', { exact: true }).selectOption('Mars orbit');
  await panel.getByText('Load', { exact: true }).click();
  await expect.poll(() => camera(page)).toMatchObject({ view: 'orbit', targetId: 'mars' });
  // The distance comes from Mars's own framing, not from how far away Earth was.
  expect((await camera(page)).distanceKm).toBeLessThan(1e5);
});

test('a distance filter refits Top-down only until the reader zooms', async ({ page }) => {
  await ready(page, '/?jd=2451605&pause=1&quality=low&fx=0&cat=planet&distance=0.99,1.01&cam=top');
  await expect(labels(page)).toHaveCount(1);
  // The first fit can come before the fonts, while the panels still have another size. Fit again for the reference.
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await page.waitForTimeout(300);
  const fitted = (await camera(page)).distanceKm;
  await goToDate(page, '2000-01-05');
  await expect(labels(page)).toHaveCount(0);
  await goToDate(page, '2000-03-01');
  await expect(labels(page)).toHaveCount(1);
  await expect.poll(async () => (await camera(page)).distanceKm / fitted).toBeCloseTo(1, 1);

  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, 900);
  await expect.poll(async () => (await camera(page)).distanceKm / fitted).toBeGreaterThan(1.2);
  await page.waitForTimeout(500);
  const zoomed = (await camera(page)).distanceKm;
  await goToDate(page, '2000-01-05');
  await expect(labels(page)).toHaveCount(0);
  await goToDate(page, '2000-03-01');
  await expect(labels(page)).toHaveCount(1);
  await page.waitForTimeout(500);
  expect((await camera(page)).distanceKm).toBeCloseTo(zoomed, 0);

  // A filter the reader edits still frames its result.
  await filters(page).click();
  await page.getByLabel('Maximum Sun distance (AU)').fill('1.6');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect.poll(async () => (await camera(page)).distanceKm).not.toBeCloseTo(zoomed, 0);
});

test('presets saved in two tabs are both kept', async ({ page, context }) => {
  await ready(page, url);
  const other = await context.newPage();
  await ready(other, url);
  async function save(tab: Page, name: string) {
    const panel = tab.getByRole('dialog');
    await panel.getByText('Save a preset').click();
    await panel.getByLabel('Preset name').fill(name);
    await panel.getByText('Save and apply').click();
    await expect(panel).toHaveCount(0);
  }
  await filters(page).click();
  await filters(other).click();
  await save(other, 'Red moons');
  await save(page, 'Small');
  await filters(page).click();
  const options = page.getByRole('dialog').getByLabel('Preset', { exact: true }).locator('option');
  await expect(options.filter({ hasText: 'Red moons' })).toHaveCount(1);
  await expect(options.filter({ hasText: 'Small' })).toHaveCount(1);
});
