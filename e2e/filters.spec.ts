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
  await expect(panel.getByRole('status')).toContainText('4 of 34');
  await panel.getByRole('button', { name: 'Apply filters' }).click();
  await expect(labels(page)).toHaveCount(4);
  await expect(page.locator('.header h1')).toHaveText('Solar System');
  await expect(page.locator('[data-label-id="io"]')).toBeVisible();
  await expect(page.locator('[data-label-id="jupiter"]')).toHaveCount(0);
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('olympus mons');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(0);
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
  await expect(labels(page)).toHaveCount(34);
});

test('unknowns, conflicting bounds, keyboard dismissal and an empty result', async ({ page }) => {
  await page.goto(url + '&small=comet');
  await filters(page).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Minimum discovery year').fill('2006');
  await panel.getByLabel('Maximum discovery year').fill('2005');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.getByText('Apply filters')).toBeDisabled();
  await panel.getByLabel('Maximum discovery year').fill('');
  await expect(panel.getByRole('status')).toContainText('0 of 34');
  await panel.getByLabel('Include unknown discovery year').check();
  await expect(panel.getByRole('status')).not.toContainText(/^0 of/);
  await panel.getByLabel('Include unknown discovery year').uncheck();
  await panel.getByText('Apply filters').click();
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
