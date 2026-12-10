import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const options = 'pause=1&quality=low&fx=0';
async function capture(page: Page, name: string) {
  await mkdir('test-results/golden', { recursive: true });
  await page.screenshot({ path: `test-results/golden/m3-${name}.png` });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('top-down drag pans and Fit centres the selected system', async ({ page }) => {
  await page.goto(`/?cam=top&target=earth&${options}`);
  const earth = page.locator('[data-label-id="earth"]');
  const x = async () => (await earth.boundingBox())!.x;
  await expect(page.getByRole('button', { name: 'Top-down' })).toHaveAttribute('aria-pressed', 'true');
  await expect(earth).toBeVisible();
  await page.waitForTimeout(500);
  const start = await x();
  await page.mouse.move(640, 355);
  await page.mouse.down();
  await page.mouse.move(740, 370, { steps: 4 });
  await page.mouse.up();
  await expect.poll(x).toBeGreaterThan(start + 30);
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await expect.poll(async () => Math.abs(await x() - start)).toBeLessThan(3);
  await capture(page, 'top');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Orbit', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('from-body faces local north and east longitude moves the equinox Sun west', async ({ page }) => {
  await page.goto(`/?cam=ground&target=earth&lat=-89&lon=0&date=2026-03-20T12:00:00&${options}`);
  await expect(page.getByRole('button', { name: 'From-body', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const sun = page.locator('[data-label-id="sun"]');
  await expect(sun).toBeVisible();
  const centre = async () => { const b = (await sun.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  await expect.poll(async () => Math.abs((await centre()).x - 640)).toBeLessThan(90);
  await expect.poll(async () => Math.abs((await centre()).y - 360)).toBeLessThan(50);
  const first = await centre();
  await page.getByLabel('Longitude E').fill('10');
  await page.getByLabel('Longitude E').press('Tab');
  await expect.poll(async () => (await centre()).x).toBeLessThan(first.x - 60);
  await capture(page, 'ground');
});

test('Fly on a phone has touch movement, clears the time bar and returns to Orbit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/?cam=fly&target=mars&dist=16000&azSun=0&${options}`);
  const forward = page.getByRole('button', { name: 'Forward', exact: true });
  await expect(forward).toBeVisible();
  const b = (await forward.boundingBox())!;
  const header = (await page.locator('.header').boundingBox())!;
  expect(b.y).toBeGreaterThan(header.y + header.height);
  const date = (await page.locator('.time-bar__date').boundingBox())!;
  expect(b.y + b.height).toBeLessThanOrEqual(date.y);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await capture(page, 'fly-phone');
  await page.keyboard.press('Escape');
  await expect(forward).toHaveCount(0);
});
