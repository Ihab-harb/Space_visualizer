import type { Scene } from 'three';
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
  // The card opens once the body's details have loaded.
  await expect(page.getByRole('heading', { name: 'Olympus Mons', exact: true })).toBeVisible({ timeout: 20_000 });
});

test('a shared layer setting can be switched back on', async ({ page }) => {
  await page.goto('/?quality=low&hide=labels,stars');
  await page.getByText('Layers', { exact: true }).click();
  const labels = page.getByRole('checkbox', { name: 'Labels', exact: true });
  await expect(labels).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Stars' })).not.toBeChecked();
  await expect(page.locator('.body-label')).toHaveCount(0);
  await labels.check();
  await expect(page.locator('.body-label')).toHaveCount(35);
});

test('Moon orbits toggles all thirteen lines together', async ({ page }) => {
  await page.goto('/?jd=2461317.5&quality=low&pause=1');
  await page.getByRole('button', { name: 'True scale' }).click();
  const lines = () => page.evaluate(() => {
    const composer = window.__svComposer?.() as { passes: { scene: Scene }[] } | undefined;
    const ids: string[] = [];
    composer?.passes[0]!.scene.traverseVisible(object => {
      if (object.name.startsWith('moon-orbit-')) ids.push(object.name.slice('moon-orbit-'.length));
    });
    return ids.sort();
  });
  const all = ['callisto', 'charon', 'deimos', 'enceladus', 'europa', 'ganymede', 'iapetus', 'io', 'mimas', 'moon', 'phobos', 'titan', 'triton'];
  await expect.poll(lines).toEqual(all);
  await page.getByText('Layers', { exact: true }).click();
  const moons = page.getByRole('checkbox', { name: 'Moon orbits' });
  await moons.uncheck();
  await expect.poll(lines).toEqual([]);
  await moons.check();
  await expect.poll(lines).toEqual(all);
});
