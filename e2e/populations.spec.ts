import sharp from 'sharp';
import type { PerspectiveCamera, Points, Scene, ShaderMaterial } from 'three';
import { expect, test, type Page } from '@playwright/test';
import { collectConsoleErrors } from './consoleErrors';

const url = '/?jd=2461317.5&pause=1&quality=low&fx=0';
const dots = (page: Page) => page.evaluate(() => {
  const scene = (window.__svComposer?.() as { passes: { scene: Scene }[] } | undefined)?.passes[0]?.scene;
  const points = scene?.getObjectByName('populations') as Points<never, ShaderMaterial[]> | undefined;
  return points ? { visible: points.visible, groups: points.material.map(m => m.visible) } : null;
});
async function ready(page: Page, query: string) {
  await page.goto(url + query);
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
}
const layers = (page: Page) => page.getByText('Layers', { exact: true });
const files = (page: Page) => {
  const seen: string[] = [];
  page.on('request', r => { if (r.url().includes('/data/solar-system/populations/')) seen.push(r.url().split('/').at(-1)!); });
  return seen;
};
test.use({ reducedMotion: 'reduce' });
/** The first switch downloads 2.7 MB, which takes a while with three browsers at once. */
const pollDots = (page: Page) => expect.poll(() => dots(page), { timeout: 20_000 });

test('nothing loads until a group is switched on, and each switch shows its own group', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  const requests = files(page);
  await ready(page, '');
  expect(await dots(page)).toBeNull();
  expect(requests).toEqual([]);
  await layers(page).click();
  const panel = page.getByRole('group', { name: 'Populations' });
  await panel.getByRole('checkbox', { name: 'Jupiter trojans' }).check();
  await pollDots(page).toEqual({ visible: true, groups: [false, false, true, false, false, false] });
  await expect(panel).toContainText('14,535');
  await expect(panel).toContainText('Shown from 8 Jun 2016 to 8 Jun 2036');
  await expect(panel).not.toContainText('magnitude');
  await panel.getByRole('checkbox', { name: 'Main asteroid belt' }).check();
  await expect(panel).toContainText('65,018 of 1,531,272 listed');
  await expect(panel.getByRole('link', { name: 'JPL Small-Body Database' })).toHaveAttribute('href', /ssd-api\.jpl\.nasa\.gov/);
  await expect(panel.getByRole('link', { name: 'JPL Horizons' })).toBeVisible();
  await panel.getByRole('checkbox', { name: 'Comets' }).check();
  await expect(panel).toContainText('1,168 of 4,098 listed are shown');
  for (const name of ['Jupiter trojans', 'Main asteroid belt', 'Comets']) await panel.getByRole('checkbox', { name }).uncheck();
  await pollDots(page).toBeNull();
  expect(requests.sort()).toEqual(['index.json', 'orbits.bin']);
  expect(errors).toEqual([]);
});

test('the GPU draws each object where the tested orbit code puts it', async ({ page }) => {
  await ready(page, '&pop=trojans&cam=top&target=sun&dist=3600000000&hide=orbits,moon-orbits,labels,stars');
  await pollDots(page).toMatchObject({ visible: true });
  await page.addStyleTag({ content: '.app-chrome, .label-layer { display: none !important; }' });
  await page.waitForTimeout(500);
  const places = await page.evaluate(async () => {
    // Served by the dev server, so this is the same module the unit tests check.
    const { populationPositionAu, decodeOrbits } = await import('/src/core/populations/orbit.ts' as string) as typeof import('../src/core/populations/orbit');
    const { recordCount } = await import('/src/core/populations/schema.ts' as string) as typeof import('../src/core/populations/schema');
    const index = await (await fetch('/data/solar-system/populations/index.json')).json();
    const orbits = decodeOrbits(await (await fetch('/data/' + index.file)).arrayBuffer(), recordCount(index));
    const { scene, camera } = (window.__svComposer!() as { passes: { scene: Scene; camera: PerspectiveCamera }[] }).passes[0]!;
    const points = scene.getObjectByName('populations') as Points<never, ShaderMaterial[]>;
    const { uCameraAu, uDays } = points.material[0]!.uniforms;
    const trojans = index.groups.find((g: { id: string }) => g.id === 'trojans');
    const project = ([x, y, z]: readonly number[]) => {
      const v = uCameraAu.value.clone().set(x! - uCameraAu.value.x, y! - uCameraAu.value.y, z! - uCameraAu.value.z)
        .applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
      return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
    };
    return Array.from({ length: 400 }, (_, k) => {
      const p = populationPositionAu(orbits, trojans.first + Math.floor((k / 400) * trojans.count), uDays.value);
      return { drawn: project(p), opposite: project([-p[0], -p[1], p[2]]) };
    });
  });
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const lit = ([px, py]: number[]) => {
    const x = Math.floor(px!), y = Math.floor(py!);
    if (x < 1 || y < 1 || x >= info.width - 1 || y >= info.height - 1) return null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = ((y + dy) * info.width + x + dx) * 3;
      if (data[i + 1]! > 25 && data[i + 1]! > data[i]!) return true;
    }
    return false;
  };
  const share = (key: 'drawn' | 'opposite') => {
    const hits = places.map(p => lit(p[key])).filter(h => h !== null);
    expect(hits.length).toBeGreaterThan(200);
    return hits.filter(Boolean).length / hits.length;
  };
  expect(share('drawn')).toBeGreaterThan(0.97);
  expect(share('opposite')).toBeLessThan(0.35);
});

test('the dots leave when they would mislead: outside their dates, on a surface, in Explore', async ({ page }) => {
  await ready(page, '&pop=all&target=mars');
  await pollDots(page).toMatchObject({ visible: true });
  const note = page.getByText('Populations show only from 8 Jun 2016 to 8 Jun 2036.');
  await expect(note).toHaveCount(0);
  await page.locator('#date-input').fill('2040-01-01');
  await page.locator('#date-input').press('Enter');
  await expect(note).toBeVisible();
  await pollDots(page).toMatchObject({ visible: false });
  await page.locator('#date-input').fill('2030-01-01');
  await page.locator('#date-input').press('Enter');
  await pollDots(page).toMatchObject({ visible: true });
  await page.locator('#date-input').blur();
  await page.keyboard.press('4');
  await pollDots(page).toMatchObject({ visible: false });
  await page.keyboard.press('1');
  await pollDots(page).toMatchObject({ visible: true });
  await page.keyboard.press('x');
  await pollDots(page).toMatchObject({ visible: false });
});

test('a failed download stays in the panel and can be retried', async ({ page }) => {
  let broken = true;
  await page.route('**/populations/orbits.bin', route => (broken ? route.fulfill({ body: 'truncated' }) : route.continue()));
  await ready(page, '&pop=belt');
  // Visible without opening Layers, as a shared link would show it.
  await expect(page.locator('.bottom-bar').getByRole('status')).toContainText('Could not load the populations.');
  await layers(page).click();
  const panel = page.getByRole('group', { name: 'Populations' });
  await expect(panel.getByRole('alert')).toContainText('Could not load the orbits.');
  await expect(page.locator('[data-label-id="earth"]')).toHaveCount(1);
  broken = false;
  await panel.getByRole('button', { name: 'Retry' }).click();
  await pollDots(page).toMatchObject({ visible: true });
  await expect(panel.getByRole('alert')).toHaveCount(0);
});

test('a saved preset brings its populations back', async ({ page }) => {
  await ready(page, '&pop=kuiper,belt');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Save a preset').click();
  await dialog.getByLabel('Preset name').fill('Belts');
  await dialog.getByText('Save and apply').click();
  expect(new URL(page.url()).searchParams.get('pop')).toBe('belt,kuiper');
  await ready(page, '');
  expect(await dots(page)).toBeNull();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await dialog.getByLabel('Preset', { exact: true }).selectOption('Belts');
  await dialog.getByText('Load', { exact: true }).click();
  await pollDots(page).toEqual({ visible: true, groups: [false, true, false, false, true, false] });
});

for (const [width, height] of [[1280, 720], [390, 844]] as const) {
  test(`the open panel stays clear of the bottom bar at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await ready(page, '&pop=all&target=earth');
    if (width < 700) await page.getByRole('button', { name: 'Controls', exact: true }).click();
    await layers(page).click();
    const link = page.getByRole('link', { name: 'JPL Horizons' });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport({ ratio: 1 });
    const panel = (await page.locator('.control-panel').boundingBox())!;
    const bar = (await page.locator('.bottom-bar').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(bar.y);
    if (width > 700) {
      await page.keyboard.press('f');
      const drawer = page.locator('.drawer');
      await expect(drawer).toBeVisible();
      await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
      // The panel above makes room first, and the drawer follows a frame later.
      await expect.poll(async () => (await drawer.boundingBox())!.height).toBeGreaterThan(150);
    }
  });
}
