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

test('top-down Fit on Earth frames Earth and the Moon clear of the panels', async ({ page }) => {
  await page.goto(`/?cam=top&target=earth&${options}`);
  await expect(page.getByRole('button', { name: 'Top-down' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await page.waitForTimeout(500);
  for (const id of ['earth', 'moon']) {
    const label = page.locator(`[data-label-id="${id}"]`);
    await expect(label).toBeVisible();
    await expect(label).not.toHaveClass(/is-hidden/);
    // The label is the topmost element at its centre: no panel covers it.
    const onTop = await label.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    expect(onTop, `${id} label under a panel`).toBe(true);
  }
  await capture(page, 'top-earth');
});

test('the default overview shows Earth beside the Sun, and label dots glow in the body colour', async ({ page }) => {
  await page.goto('/?quality=low&fx=0');
  const earth = page.locator('[data-label-id="earth"]');
  await expect(earth).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(earth).not.toHaveClass(/is-hidden/);
  const dot = earth.locator('.body-label__dot');
  const { background, shadow } = await dot.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, shadow: getComputedStyle(el).boxShadow }));
  expect(shadow).toContain(background);
  // A selected label shows at once and stays shown.
  await page.getByRole('button', { name: 'Mercury', exact: true }).dispatchEvent('click');
  await expect(page.locator('[data-label-id="mercury"]')).toHaveCSS('opacity', '1', { timeout: 150 });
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
