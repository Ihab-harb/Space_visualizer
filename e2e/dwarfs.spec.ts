import { expect, test, type Page } from '@playwright/test';
import type { Camera, Line, Scene } from 'three';
import { makeDwarfCatalog } from '../src/test/dwarfCatalog';

const ids = ['pluto', 'ceres', 'vesta', 'eris', 'makemake', 'haumea'];
type Composer = { passes: { scene: Scene; camera: Camera }[] };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Task 6 removes this route once the public catalogue contains the seven orbit records.
  const fixture = makeDwarfCatalog();
  await page.route('**/data/sources.json', async route => {
    const response = await route.fetch();
    const json = await response.json();
    const known = new Set(json.sources.map((s: { id: string }) => s.id));
    json.sources.push(...[...fixture.sources.values()].filter(s => !known.has(s.id)));
    await route.fulfill({ response, json });
  });
  const extra = fixture.bodies.filter(b => ids.includes(b.id) || b.id === 'charon');
  await page.route('**/data/solar-system/bodies.json', async route => {
    const response = await route.fetch();
    const json = await response.json();
    json.bodies.push(...extra);
    await route.fulfill({ response, json });
  });
});

const paths = (page: Page) => page.evaluate(bodyIds => {
  const pass = (window.__svComposer?.() as Composer | undefined)?.passes[0];
  if (!pass) return null;
  const { scene, camera } = pass;
  const point = camera.position.clone();
  return bodyIds.map(id => {
    const line = scene.getObjectByName('orbit-' + id) as Line | undefined;
    if (!line) return 'absent';
    if (!line.visible) return 'hidden';
    const positions = line.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(line.matrixWorld).project(camera);
      if (!(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z <= 1)) return 'clipped';
    }
    return 'framed';
  });
}, ids);

for (const width of [1280, 390]) {
  test(`Top-down Fit includes all six Sun-centred table paths at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 720 });
    await page.goto('/?target=sun&pause=1&quality=low&cam=top&dist=5000000000&jd=2461317.5');
    await expect.poll(() => paths(page), { timeout: 20000 }).toContain('clipped');
    const controls = page.getByRole('button', { name: 'Controls', exact: true });
    if (width === 390) await controls.click();
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await expect.poll(() => paths(page), { timeout: 15000 }).toEqual(ids.map(() => 'framed'));
    if (width === 390) await controls.click();
    // Wait for the 10 Hz declutter pass after Fit. The selected Sun and Eris should both be readable.
    await expect.poll(() => page.evaluate(() => {
      const labels = [...document.querySelectorAll<HTMLElement>('.body-label:not(.is-hidden):not([hidden])')];
      const rects = labels.map(l => l.getBoundingClientRect());
      const clear = rects.every((a, i) => rects.slice(i + 1).every(b =>
        a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left));
      return clear ? labels.map(l => l.dataset.labelId) : [];
    }), { timeout: 10000 }).toEqual(expect.arrayContaining(['sun', 'eris']));
    await page.screenshot({ path: `test-results/dwarf-fit-${width}.png` });
    if (width === 1280) {
      await page.getByText('Layers', { exact: true }).click();
      const orbits = page.getByRole('checkbox', { name: 'Orbits', exact: true });
      await orbits.uncheck();
      await expect.poll(() => paths(page)).toEqual(ids.map(() => 'absent'));
      await orbits.check();
      await expect.poll(() => paths(page)).toEqual(ids.map(() => 'framed'));
    }
  });
}

test('past the tables the solar paths are hidden', async ({ page }) => {
  await page.goto('/?target=sun&pause=1&quality=low&cam=top&date=2053-01-01T12:00:00');
  await expect.poll(() => paths(page), { timeout: 20000 }).toEqual(ids.map(() => 'hidden'));
});

test('Eris separates the table fit from the cited orbit solution', async ({ page }) => {
  await page.goto('/?target=eris&pause=1&quality=low&jd=2461317.5');
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  const accuracy = page.locator('.info-panel__accuracy');
  await expect(accuracy).toContainText('JPL solution #103 has orbit condition code 3');
  await expect(accuracy).toContainText('26,089 days');
  await expect(page.getByRole('button', { name: 'From-body' })).toBeDisabled();
  const mass = page.locator('.facts__row').filter({ has: page.getByText('Mass', { exact: true }) });
  await expect(mass.locator('a[href="#source-naif-gm-de440"]')).toHaveCount(1);
  await expect(mass.locator('a[href="#source-jpl-astro-parameters"]')).toHaveCount(1);
  await expect(accuracy).toContainText('selected date');
  await expect(accuracy.locator('a[href="#source-jpl-sbdb-136199"]')).toHaveText(/^\[\d+\]$/);
  await expect(page.locator('#source-jpl-sbdb-136199 a')).toHaveAttribute('href', 'https://ssd-api.jpl.nasa.gov/sbdb.api?des=136199');
});

test('Haumea discloses the spherical model and omitted ring', async ({ page }) => {
  await page.goto('/?target=haumea&pause=1&quality=low&jd=2461317.5');
  await expect(page.getByRole('button', { name: 'From-body' })).toBeDisabled();
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  const drawer = page.getByRole('complementary', { name: 'Body information' });
  await expect(drawer).toContainText('sphere and omits its ring');
  await expect(drawer).toContainText('plain colour');
  await expect(drawer).toContainText('285 years');
});

test('Charon uses its own cited orbital period and supports From-body', async ({ page }) => {
  await page.goto('/?target=charon&pause=1&quality=low&jd=2461317.5');
  await expect(page.locator('.header__subtitle')).toContainText('Moon of Pluto');
  await expect(page.getByRole('button', { name: 'From-body' })).toBeEnabled();
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  const period = page.locator('.facts__row').filter({ hasText: 'Orbital period' });
  await expect(period).toContainText('6.3872 days');
  await expect(period.locator('a[href="#source-nssdca-pluto-fact-sheet"]')).toHaveCount(1);
});
