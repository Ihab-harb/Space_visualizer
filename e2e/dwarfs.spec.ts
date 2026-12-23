import { expect, test, type Page } from '@playwright/test';
import type { Camera, Line, Scene } from 'three';

const ids = ['pluto', 'ceres', 'vesta', 'eris', 'makemake', 'haumea'];
type Composer = { passes: { scene: Scene; camera: Camera }[] };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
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
  await expect(page.locator('#details-discovery')).toContainText('no official discoverer is listed');
  await expect(page.locator('#details-discovery a')).toHaveAttribute('href', '#source-nasa-science-haumea');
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

test('finds Vesta as an asteroid and opens a cited landmark on Ceres', async ({ page }) => {
  await page.goto('/?pause=1&quality=low&jd=2461317.5');
  const search = page.getByRole('combobox', { name: 'Search bodies and places' });
  await search.fill('vesta');
  await expect(page.getByText('Asteroids', { exact: true })).toBeVisible();
  await search.press('Enter');
  await expect(page.locator('.header__subtitle')).toContainText('Asteroid');
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  await expect(page.locator('#details-missions')).toContainText('Dawn');
  await expect(page.locator('#details-interior')).toContainText('110');
  await page.keyboard.press('Escape');
  await search.fill('ahuna mons');
  await expect(page.getByRole('option', { name: /Ahuna Mons/ })).toBeVisible();
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Ahuna Mons', exact: true })).toBeVisible();
});

for (const id of ['pluto', 'charon']) {
  test(id + ' outside the table range reports the gap and hides both Pluto system labels', async ({ page }) => {
    await page.goto('/?date=2053-01-01T12:00:00&pause=1&quality=low&target=' + id);
    await expect(page.locator('.header h1')).toHaveText(id === 'pluto' ? 'Pluto' : 'Charon');
    await expect(page.locator('.header__subtitle')).toHaveText(`Position known from 4 Jan 1800 to ${id === 'pluto' ? '14 Apr' : '31 Oct'} 2051 only.`);
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
    for (const body of ['pluto', 'charon']) {
      await expect(page.locator('[data-label-id="' + body + '"]:not(.is-hidden)')).toBeHidden();
    }
  });
}

test('Makemake keeps its partial discovery date, plain colour and disabled From-body', async ({ page }) => {
  await page.goto('/?target=makemake&pause=1&quality=low&jd=2461317.5');
  await expect(page.getByRole('button', { name: 'From-body' })).toBeDisabled();
  await page.getByRole('button', { name: /Facts & sources/ }).click();
  await expect(page.locator('.drawer')).toContainText('plain colour');
  await expect(page.locator('#details-discovery')).toContainText('March 2005');
  await expect(page.locator('#details-discovery a')).toHaveAttribute('href', '#source-nasa-science-makemake');
});

test('Pluto identifies the southern gap in Realistic and Exhibit', async ({ page }) => {
  await page.goto('/?target=pluto&dist=7200&pause=1&quality=low&jd=2461317.5');
  await expect(page.locator('.scene')).toHaveAttribute('data-textures-ready', 'true', { timeout: 30000 });
  await page.keyboard.press('f');
  const drawer = page.locator('.drawer');
  await expect(drawer).toContainText('Flat grey marks missing coverage in the south');
  const source = drawer.locator('a[href="#source-usgs-pluto-new-horizons"]').first();
  await expect(source).toBeVisible();
  await page.keyboard.press('s');
  await expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30000 });
  await expect(drawer).toContainText('southern areas unseen by New Horizons');
  await expect(source).toBeVisible();
});

test('Charon surface link keeps Butler Mons selected across styles', async ({ page }, testInfo) => {
  await page.goto('/?target=charon&explore=1&feature=butler-mons&pause=1&quality=low&jd=2461317.5');
  const card = page.getByRole('region', { name: 'Butler Mons', exact: true });
  const pin = page.locator('.xpin').and(page.getByRole('button', { name: 'Butler Mons', exact: true }));
  for (const style of ['textures', 'exhibit']) {
    if (style === 'exhibit') await page.keyboard.press('s');
    await expect(page.locator('.scene')).toHaveAttribute('data-' + style + '-ready', 'true', { timeout: 30000 });
    await expect(card).toBeVisible();
    await expect(page.getByRole('region', { name: 'Composition' })).toContainText('No data available');
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: testInfo.outputPath('charon-' + style + '.png') });
  }
});
