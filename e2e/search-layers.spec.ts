import { expect, test } from '@playwright/test';

test('search selects a body and opens a landmark from the keyboard', async ({ page }) => {
  await page.goto('/?quality=low');
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await expect(search).toBeVisible();
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('mars');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Mars', exact: true })).toBeVisible();
  await page.keyboard.press('/');
  await search.fill('olympus mons');
  await expect(page.getByRole('option', { name: /Olympus Mons/ })).toBeVisible();
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Olympus Mons', exact: true })).toBeVisible();
});

test('a shared layer setting can be switched back on', async ({ page }) => {
  await page.goto('/?quality=low&hide=labels,stars');
  await page.getByText('Layers', { exact: true }).click();
  const labels = page.getByRole('checkbox', { name: 'Labels', exact: true });
  await expect(labels).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Stars' })).not.toBeChecked();
  await expect(page.locator('.body-label')).toHaveCount(0);
  await labels.check();
  await expect(page.locator('.body-label')).toHaveCount(10);
});
