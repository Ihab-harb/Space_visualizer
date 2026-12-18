import sharp from 'sharp';
import { expect, test, type Locator, type Page } from '@playwright/test';

// SwiftShader screenshots can take longer than the default poll interval under load.
async function expectRedraw(view: Locator, previous: Buffer) {
  await expect.poll(async () => (await view.screenshot()).equals(previous), { timeout: 15000 }).toBe(false);
}

// The main scene may still be fetching maps while the dialog builds its own WebGL context.
// Reset is enabled once the viewer mounts. Use the same deadline as the model fetch.
async function expectShapeReady(dialog: Locator) {
  await expect(dialog.getByRole('button', { name: 'Reset', exact: true })).toBeEnabled({ timeout: 20_000 });
}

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
  ['ryugu', 'Ryugu', 'RYUGU_FIXED', 1280, 800],
  ['ryugu', 'Ryugu', 'RYUGU_FIXED', 390, 844],
] as const) {
  const key = id + (width < 500 ? '-phone' : '');
  test(key + ' opens a separate, cited shape only on request', async ({ page }) => {
    test.setTimeout(100_000);
    await page.setViewportSize({ width, height });
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', r => { if (r.url().includes('/shapes/')) requests.push(r.url()); });
    await drawer(page, id);
    await expect(launch(page)).toBeVisible();
    expect(requests).toHaveLength(0);
    await launch(page).click();
    const dialog = page.getByRole('dialog', { name: name + ' shape' });
    await expect(dialog).toContainText(frame);
    if (id === 'ryugu') {
      await expect(dialog.getByRole('link', { name: /ISAS\/JAXA/ })).toHaveAttribute('href', 'https://naif.jpl.nasa.gov/pub/naif/pds/pds4/hyb2/hyb2_spice/spice_kernels/dsk/');
      await expect(dialog).toContainText('Converted');
      await expect(dialog.getByRole('link', { name: /Ryugu maps/ })).toHaveAttribute('href', 'https://jlpeda.jaxa.jp/en/product/archive/detail_02/');
    } else {
      await expect(dialog.getByRole('link', { name: /Gaskell/ })).toHaveAttribute('href', new RegExp('/asteroids/' + id + '/$'));
    }
    const view = dialog.getByRole('img');
    await expectShapeReady(dialog);
    await expect(view.locator('canvas')).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests.every(url => url.endsWith('/' + id + '.bin'))).toBe(true);
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.screenshot({ path: 'test-results/shapes/' + key + '.png' });
    // A canvas can be interactive while the near plane cuts away almost the entire rock.
    const { data, info } = await sharp(await view.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let litPixels = 0;
    for (let i = 0; i < data.length; i += 3) if (data[i] > 65) litPixels++;
    expect(litPixels / (info.width * info.height)).toBeGreaterThan(.055);
    await view.focus();
    const first = await view.screenshot();
    await page.keyboard.press('ArrowRight');
    await expectRedraw(view, first);
    await dialog.getByRole('button', { name: 'Reset' }).click();
    const reset = await view.screenshot();
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expectRedraw(view, reset);
    const zoomed = await view.screenshot();
    await dialog.getByRole('button', { name: 'Top' }).click();
    await expectRedraw(view, zoomed);
    const box = (await view.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    if (id === 'ryugu') await page.screenshot({ path: 'test-results/shapes/' + key + '-top.png' });
    const top = await view.screenshot();
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height * .6, { steps: 3 });
    await page.mouse.up();
    await expectRedraw(view, top);
    await dialog.getByRole('button', { name: 'End' }).click();
    await page.screenshot({ path: 'test-results/shapes/' + key + '-end.png' });
    await dialog.getByRole('button', { name: 'Side' }).click();
    await page.screenshot({ path: 'test-results/shapes/' + key + '-side.png' });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(launch(page)).toBeFocused();
    await expect(page.locator('.header h1')).toHaveText(name);
    expect(errors).toEqual([]);
  });
}

test('a damaged shape stays local to the viewer and can be retried', async ({ page }) => {
  await page.route('**/shapes/eros.bin', route => route.fulfill({ body: 'broken' }), { times: 1 });
  await drawer(page, 'eros');
  await launch(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expectShapeReady(dialog);
  await expect(dialog.locator('canvas')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close shape' }).click();
  await expect(launch(page)).toBeFocused();
});

test('a body without an approved model has no launch control', async ({ page }) => {
  await drawer(page, 'pallas');
  await expect(launch(page)).toHaveCount(0);
});

for (const phone of [false, true]) {
  test('Eros albedo stays optional, labelled and separate on ' + (phone ? 'phone' : 'desktop'), async ({ page }) => {
    test.setTimeout(100_000);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (/Shader Error|THREE.WebGLProgram/.test(msg.text())) errors.push(msg.text()); });
    let hits = 0;
    await page.route('**/eros-albedo.bin', route => {
      hits++;
      return hits === 1 ? route.fulfill({ body: 'truncated' }) : route.continue();
    });
    await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 800 });
    await drawer(page, 'eros');
    await launch(page).click();
    const dialog = page.getByRole('dialog');
    const toggle = dialog.getByRole('button', { name: '950 nm albedo', exact: true });
    const image = dialog.getByRole('img');
    await expectShapeReady(dialog);
    await expect(toggle).toBeEnabled();
    const original = await image.screenshot();
    expect(hits).toBe(0);
    await toggle.click();
    await expect(dialog.getByRole('alert')).toContainText('map');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 15000 });
    await expectRedraw(image, original);
    await expect(dialog).toContainText('approximate');
    const pixels = await sharp(await image.screenshot()).removeAlpha().raw().toBuffer();
    let cyan = 0, grey = 0;
    for (let i = 0; i < pixels.length; i += 3) {
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      if (r < 40 && g > 160 && b > 195) cyan++;
      if (r > 60 && r === g && g === b) grey++;
    }
    expect(cyan).toBeGreaterThan(100);
    expect(grey).toBeGreaterThan(pixels.length / 3 * .055);
    await expect(dialog.getByRole('link', { name: /Golish/ })).toHaveAttribute('href', /astrogeology.usgs.gov/);
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    const prefix = 'test-results/shapes/eros-albedo' + (phone ? '-phone' : '');
    await page.screenshot({ path: prefix + '.png' });
    await dialog.getByRole('button', { name: 'Top', exact: true }).click();
    await page.screenshot({ path: prefix + '-top.png' });
    await toggle.click();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(hits).toBe(2);
    await page.keyboard.press('Escape');
    await expect(launch(page)).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test('shortcuts leave the scene alone while the shape window is open', async ({ page }) => {
  test.setTimeout(100_000);
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/eros-albedo.bin', async route => { await held; await route.continue(); });
  await drawer(page, 'eros');
  await page.keyboard.press('2');
  const follow = page.getByRole('button', { name: 'Follow', exact: true });
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
  await launch(page).click();
  const dialog = page.getByRole('dialog');
  await expectShapeReady(dialog);
  const toggle = dialog.getByRole('button', { name: '950 nm albedo', exact: true });
  await toggle.click();
  await expect(dialog).toContainText('Loading map');
  await expect(toggle).toBeFocused();
  // Even with focus on the page itself, the keys belong to the window on top.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  for (const key of ['3', 't']) await page.keyboard.press(key);
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
  release();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 15000 });
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(follow).toHaveAttribute('aria-pressed', 'true');
});
