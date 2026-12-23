import type { PerspectiveCamera, Points, Scene, ShaderMaterial } from 'three';
import { expect, test, type Page } from '@playwright/test';
import { collectConsoleErrors } from './consoleErrors';

const url = '/?jd=2461317.5&pause=1&quality=low&fx=0';
const JD = 2461317.5;
test.use({ reducedMotion: 'reduce' });
test.setTimeout(90_000);

async function open(page: Page, query: string) {
  await page.goto(url + query);
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
}
const card = (page: Page) => page.getByRole('banner', { name: 'Selected object' }).or(page.locator('header[aria-label="Selected object"]'));
const title = (page: Page) => card(page).getByRole('heading', { level: 1 });
const dotsReady = (page: Page) => page.waitForFunction(() => {
  const scene = (window.__svComposer?.() as { passes: { scene: Scene }[] } | undefined)?.passes[0]?.scene;
  return scene?.getObjectByName('populations')?.visible === true;
}, undefined, { timeout: 20_000 });

/** A dot of a group that is alone on screen and not under a panel, with the name the data gives it. Uses the tested modules. */
async function loneDot(page: Page, groupId: string) {
  return page.evaluate(async ([groupId, jd]) => {
    const load = (file: string) => import(`/src/core/populations/${file}.ts` as string);
    const { decodeOrbits } = await load('orbit') as typeof import('../src/core/populations/orbit');
    const { objectPositionAu, projectPx } = await load('pick') as typeof import('../src/core/populations/pick');
    const { recordCount } = await load('schema') as typeof import('../src/core/populations/schema');
    const { parseDetails, readNames, shortName } = await load('details') as typeof import('../src/core/populations/details');
    const index = await (await fetch('/data/solar-system/populations/index.json')).json() as import('../src/core/populations/schema').PopulationIndex;
    const orbits = decodeOrbits(await (await fetch('/data/' + index.file)).arrayBuffer(), recordCount(index));
    const names = readNames(await (await fetch('/data/' + index.names.file)).text(), index.count);
    const { scene, camera } = (window.__svComposer!() as { passes: { scene: Scene; camera: PerspectiveCamera }[] }).passes[0]!;
    const { uCameraAu } = (scene.getObjectByName('populations') as Points<never, ShaderMaterial[]>).material[0]!.uniforms;
    const matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements;
    const c = uCameraAu!.value;
    const group = index.groups.find(g => g.id === groupId)!;
    const places = Array.from({ length: group.count }, (_, k) => {
      const p = objectPositionAu(index, orbits, group.first + k, jd);
      const at = projectPx([p[0] - c.x, p[1] - c.y, p[2] - c.z], { matrix, widthPx: innerWidth, heightPx: innerHeight });
      return { object: group.first + k, x: at?.x ?? -1e6, y: at?.y ?? -1e6 };
    });
    const free = places.filter(p => p.x > 40 && p.y > 40 && p.x < innerWidth - 40 && p.y < innerHeight - 40
      && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS');
    const lone = free.map(p => ({ ...p, gap: Math.min(...places.filter(q => q !== p).map(q => Math.hypot(q.x - p.x, q.y - p.y))) }))
      .sort((a, b) => b.gap - a.gap)[0]!;
    return { ...lone, name: shortName(parseDetails(names.lines[lone.object]!).fullName) };
  }, [groupId, JD] as const);
}

test('a click on a dot names it, with its orbit, its facts and its sources', async ({ page }) => {
  const { errors } = collectConsoleErrors(page);
  const names: string[] = [];
  page.on('request', r => { if (r.url().endsWith('/names.txt')) names.push(r.url()); });
  await open(page, '&pop=centaurs&cam=top&target=sun&dist=6000000000');
  await dotsReady(page);
  await page.waitForTimeout(500);
  expect(names).toEqual([]);
  const dot = await loneDot(page, 'centaurs');
  expect(dot.gap).toBeGreaterThan(16);

  // Empty sky near the dot, then the dot itself.
  await page.mouse.click(dot.x + 14, dot.y);
  await expect(card(page)).toHaveCount(0);
  await page.mouse.click(dot.x + 3, dot.y + 2);
  await expect(title(page)).toHaveText(dot.name, { timeout: 20_000 });
  expect(names).toHaveLength(1 + 1); // the page's own download, and loneDot's
  await expect(card(page)).toContainText('Centaur');
  await expect(card(page)).toContainText('From Earth');
  await expect(card(page)).toContainText('40 objects tested');
  await expect(card(page).getByRole('link', { name: /JPL Small-Body Database/ })).toHaveAttribute('href', /sbdb_lookup\.html#\/\?sstr=\d+$/);
  // The marker sits on the dot, and the Top-down view has not moved.
  const ring = (await page.locator('.object-ring').boundingBox())!;
  expect(Math.hypot(ring.x + ring.width / 2 - dot.x, ring.y + ring.height / 2 - dot.y)).toBeLessThan(2);
  await expect(page.locator('[data-label-id="object"]')).toHaveText(dot.name);

  // A body takes its place.
  await page.locator('[data-label-id="jupiter"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Jupiter' })).toBeVisible();
  await expect(page.locator('.object-ring')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('search finds an asteroid with every dot off, switches its group on and centres it', async ({ page }) => {
  await open(page, '');
  const box = page.getByRole('combobox', { name: 'Search bodies and places' });
  await box.fill('apophis');
  await page.keyboard.press('Enter'); // the only row offers the download
  const result = page.getByRole('option', { name: '99942 Apophis' });
  await expect(result).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('99942 Apophis');
  await expect(card(page)).toContainText('Potentially hazardous');
  await dotsReady(page);
  await expect.poll(() => page.evaluate(() => window.__svCamera!())).toMatchObject({ view: 'orbit', targetId: expect.stringMatching(/^object:\d+$/) });
  const ring = page.locator('.object-ring');
  await expect(ring).toBeVisible();
  const at = (await ring.boundingBox())!;
  expect(Math.abs(at.x + at.width / 2 - 640)).toBeLessThan(3);
  expect(Math.abs(at.y + at.height / 2 - 360)).toBeLessThan(3);

  // Follow keeps it there while the date moves.
  await page.keyboard.press('2');
  await page.locator('#date-input').fill('2031-05-05');
  await page.locator('#date-input').press('Enter');
  await expect.poll(async () => Math.abs((await ring.boundingBox())!.x + 9 - 640)).toBeLessThan(3);

  // Outside the shown dates it has no place: the view falls back to the Sun and the card says why.
  await page.locator('#date-input').fill('2045-01-01');
  await page.locator('#date-input').press('Enter');
  await expect(card(page)).toContainText('Shown only from 8 Jun 2016 to 8 Jun 2036');
  await expect(ring).toBeHidden();
  await expect(card(page).getByRole('button', { name: 'Centre view' })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => window.__svCamera!().targetId)).toBe('sun');
  await card(page).getByRole('button', { name: 'Deselect' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Solar System' })).toBeVisible();
});

test('a link opens on a comet, and switching the comets off closes it', async ({ page }) => {
  await open(page, '&obj=1000132');
  await expect(title(page)).toHaveText('C/1995 O1 (Hale-Bopp)', { timeout: 20_000 });
  await expect(card(page)).toContainText('JPL gives this orbit no uncertainty rating.');
  await page.getByText('Layers', { exact: true }).click();
  const panel = page.getByRole('group', { name: 'Populations' });
  await expect(panel.getByRole('checkbox', { name: 'Comets' })).toBeChecked();
  await panel.getByRole('checkbox', { name: 'Comets' }).uncheck();
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.object-ring')).toHaveCount(0);
  // The camera does not stay on a point where nothing is drawn.
  await expect.poll(() => page.evaluate(() => window.__svCamera!().targetId)).toBe('sun');
});

test('a link whose files fail says so and can be opened again', async ({ page }) => {
  let broken = true;
  await page.route('**/populations/orbits.bin', route => (broken ? route.fulfill({ status: 500, body: '' }) : route.continue()));
  await open(page, '&obj=20099942');
  const note = page.locator('.bottom-bar').getByRole('status');
  await expect(note).toContainText('Could not load the linked object.', { timeout: 20_000 });
  broken = false;
  await note.getByRole('button', { name: 'Retry' }).click();
  await expect(title(page)).toHaveText('99942 Apophis', { timeout: 20_000 });
  await expect(page.getByText('Could not load the linked object.')).toHaveCount(0);
});

test('with a dot picked in Top-down, a filter still frames its own result', async ({ page }) => {
  await open(page, '&obj=20000588&cam=top');
  await expect(title(page)).toHaveText('588 Achilles', { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.__svCamera!())).toMatchObject({ view: 'top', targetId: 'sun' });
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Parent body').selectOption('jupiter');
  await dialog.getByRole('button', { name: 'Apply filters' }).click();
  await expect(title(page)).toHaveText('588 Achilles');
  await expect.poll(() => page.evaluate(() => window.__svCamera!().targetId)).toBe('jupiter');
});

test('names that fail to load leave the dots working and can be retried', async ({ page }) => {
  let broken = true;
  await page.route('**/populations/names.txt', route => (broken ? route.fulfill({ status: 500, body: '' }) : route.continue()));
  await open(page, '');
  const box = page.getByRole('combobox', { name: 'Search bodies and places' });
  await box.fill('encke');
  await page.getByRole('option', { name: /Search asteroids and comets/ }).click();
  await expect(page.getByRole('alert')).toContainText('Could not load the names.', { timeout: 20_000 });
  broken = false;
  await page.getByRole('option', { name: /Search asteroids and comets/ }).click();
  await page.getByRole('option', { name: '2P/Encke' }).click();
  await expect(title(page)).toHaveText('2P/Encke');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('a tap near a dot picks it, and the card leaves the dot in view', async ({ page }) => {
    await open(page, '&pop=comets&cam=top&target=sun&dist=9000000000');
    await dotsReady(page);
    await page.waitForTimeout(500);
    const dot = await loneDot(page, 'comets');
    await page.touchscreen.tap(dot.x + 8, dot.y + 5);
    await expect(title(page)).toHaveText(dot.name, { timeout: 20_000 });
    await card(page).getByRole('button', { name: 'Centre view' }).click();
    const ring = page.locator('.object-ring');
    await expect(ring).toBeVisible();
    const header = (await page.locator('header.header').boundingBox())!;
    const at = (await ring.boundingBox())!;
    expect(at.y).toBeGreaterThan(header.y + header.height);
    // The accuracy and the sources are one tap away.
    await expect(card(page).getByRole('link', { name: 'JPL Horizons' })).toBeHidden();
    await card(page).getByRole('button', { name: 'Show more' }).click();
    await expect(card(page).getByRole('link', { name: 'JPL Horizons' })).toBeVisible();
  });
});
