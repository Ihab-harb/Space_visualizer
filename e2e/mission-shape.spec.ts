import sharp from 'sharp';
import { expect, test, type Page } from '@playwright/test';

const launch = (page: Page) => page.getByRole('button', { name: 'View 3D shape' });
const drawer = async (page: Page, id: string) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?jd=2461317.5&pause=1&quality=low&fx=0&target=' + id);
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  await expect(page.locator('.drawer')).toBeVisible();
};

for (const [id, name, frame, width, height] of [
  ['eros', 'Eros', 'EROS_FIXED', 1280, 800],
  ['itokawa', 'Itokawa', 'IAU_ITOKAWA', 390, 844],
] as const) {
  test(name + ' opens a separate, cited shape only on request', async ({ page }) => {
    test.setTimeout(100_000);
    await page.setViewportSize({ width, height });
    const requests: string[] = [];
    page.on('request', r => { if (r.url().includes('/shapes/')) requests.push(r.url()); });
    await drawer(page, id);
    await expect(launch(page)).toBeVisible();
    expect(requests).toHaveLength(0);
    await launch(page).click();
    const dialog = page.getByRole('dialog', { name: name + ' shape' });
    await expect(dialog).toContainText(frame);
    await expect(dialog.getByRole('link')).toHaveAttribute('href', new RegExp('/asteroids/' + id + '/$'));
    const view = dialog.getByRole('img');
    await expect(view.locator('canvas')).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests.every(url => url.endsWith('/' + id + '.bin'))).toBe(true);
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.screenshot({ path: 'test-results/shapes/' + id + '.png' });
    // A canvas can be interactive while the near plane cuts away almost the entire rock.
    const { data, info } = await sharp(await view.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let litPixels = 0;
    for (let i = 0; i < data.length; i += 3) if (data[i] > 65) litPixels++;
    expect(litPixels / (info.width * info.height)).toBeGreaterThan(.055);
    await view.focus();
    const first = await view.screenshot();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await view.screenshot()).equals(first)).toBe(false);
    await dialog.getByRole('button', { name: 'Reset' }).click();
    const reset = await view.screenshot();
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(async () => (await view.screenshot()).equals(reset)).toBe(false);
    await dialog.getByRole('button', { name: 'Top' }).click();
    await expect.poll(async () => (await view.screenshot()).equals(reset)).toBe(false);
    const box = (await view.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const top = await view.screenshot();
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height * .6, { steps: 3 });
    await page.mouse.up();
    await expect.poll(async () => (await view.screenshot()).equals(top)).toBe(false);
    await dialog.getByRole('button', { name: 'End' }).click();
    await page.screenshot({ path: 'test-results/shapes/' + id + '-end.png' });
    await dialog.getByRole('button', { name: 'Side' }).click();
    await page.screenshot({ path: 'test-results/shapes/' + id + '-side.png' });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(launch(page)).toBeFocused();
    await expect(page.locator('.header h1')).toHaveText(name);
  });
}

test('a damaged shape stays local to the viewer and can be retried', async ({ page }) => {
  await page.route('**/shapes/eros.bin', route => route.fulfill({ body: 'broken' }), { times: 1 });
  await drawer(page, 'eros');
  await launch(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(dialog.locator('canvas')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close shape' }).click();
  await expect(launch(page)).toBeFocused();
});

test('a body without an approved model has no launch control', async ({ page }) => {
  await drawer(page, 'pallas');
  await expect(launch(page)).toHaveCount(0);
});
