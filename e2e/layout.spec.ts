import { expect, test, type Locator, type Page } from '@playwright/test';

/** Panels must sit clear of the control panel, whose height grows when its controls wrap (phones) or its hint wraps (desktop). */
const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 720 },
  // Intermediate widths: the control panel collapses behind its button below 1140 px and the drawer sits under the header below 940 px.
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'tablet-portrait', width: 800, height: 1000 },
  { name: 'narrow-desktop', width: 1100, height: 800 },
];

async function box(locator: Locator) {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
}

function intersects(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// The catalogue can take longer than an assertion's five seconds to load while three software renderers share the machine.
async function sceneReady(page: Page) {
  await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 });
}

async function open(page: Page, url: string) {
  await page.goto(url);
  await sceneReady(page);
  await page.waitForTimeout(500); // the bar publishes its edge after mount
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
  test(`the Exhibit label clears the chips, controls and drawer at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '/?target=mars&style=exhibit&pause=1&quality=low');
    await expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30_000 });
    await page.keyboard.press('f');
    const drawer = page.locator('.drawer');
    await expect(drawer).toBeVisible();
    await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
    const tag = await box(page.locator('.header .stylized-tag'));
    expect(tag.y + tag.height).toBeLessThanOrEqual(viewport.height);
    expect(tag.x + tag.width).toBeLessThanOrEqual(viewport.width);
    for (const region of [page.locator('.header .chips'), page.locator('.control-panel'), drawer]) {
      expect(intersects(tag, await box(region))).toBe(false);
    }
  });
}

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('the bottom bar does not overlap the header or the control panel', async ({ page }) => {
      await open(page, '/?quality=low');
      const bar = await box(page.locator('.bottom-bar'));
      expect(intersects(bar, await box(page.locator('.header')))).toBe(false);
      expect(intersects(bar, await box(page.locator('.control-panel')))).toBe(false);
    });

    test('the drawer of a selected body does not overlap the control panel or the bottom bar', async ({ page }) => {
      await open(page, '/?quality=low&target=earth');
      const controls = await box(page.locator('.control-panel'));
      await page.keyboard.press('f');
      await page.waitForTimeout(400); // the slide-in
      const panel = await box(page.locator('.drawer'));
      expect(intersects(panel, controls)).toBe(false);
      expect(intersects(panel, await box(page.locator('.bottom-bar')))).toBe(false);
    });
  });
}

for (const vp of VIEWPORTS) {
  for (const [target, drawer] of [['jupiter', false], ['jupiter', true], ['moon', false], ['moon', true]] as const) {
    test(`panels never overlap at ${vp.width}x${vp.height} for ${target}, drawer ${drawer ? 'open' : 'closed'}`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(`/?target=${target}&pause=1&quality=low`);
      await sceneReady(page);
      if (drawer) await page.keyboard.press('f');
      await page.waitForTimeout(600);
      const ids = ['.header', '.control-panel', '.bottom-bar', ...(drawer ? ['.drawer'] : [])];
      const rects = await Promise.all(ids.map((s) => page.locator(s).boundingBox()));
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          expect(intersects(rects[i]!, rects[j]!), `${ids[i]} overlaps ${ids[j]}`).toBe(false);
        }
      }
      await page.close();
    });
  }
}

test.describe('phone 390x844 specifics', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the bottom bar is compact and its controls stay inside it', async ({ page }) => {
    await open(page, '/?quality=low&pause=1');
    const bar = await box(page.locator('.bottom-bar'));
    expect(bar.height, 'bottom bar height').toBeLessThan(200);
    for (const name of ['Reverse', 'Pause', 'Play', 'Now', 'Go', 'Tour']) {
      const b = page.getByRole('button', { name, exact: true });
      if ((await b.count()) === 0) continue;
      const r = await box(b);
      expect(r.x).toBeGreaterThanOrEqual(bar.x);
      expect(r.x + r.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
    }
    await expect(page.getByRole('slider', { name: 'Timeline 1800–2050' })).toBeVisible();
    await expect(page.getByLabel('Simulation date')).toBeVisible();
    await expect(page.getByLabel('Speed')).toBeVisible();
    // tick labels stay inside the bar (no clipped "2050")
    const ticks = page.locator('.timeline__ticks li');
    for (let i = 0; i < (await ticks.count()); i++) {
      const r = (await ticks.nth(i).boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(bar.x);
      expect(r.x + r.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
    }
  });

  test('the open drawer sits between the header and the bottom bar with no gap under it', async ({ page }) => {
    await open(page, '/?quality=low&pause=1&target=jupiter');
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    const header = await box(page.locator('.header'));
    const bar = await box(page.locator('.bottom-bar'));
    const sheet = await box(page.locator('.drawer'));
    expect(sheet.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(Math.abs(sheet.y + sheet.height - bar.y)).toBeLessThanOrEqual(1.5);
  });

  test('the narrative is clamped and expands through an accessible button', async ({ page }) => {
    await open(page, '/?quality=low&pause=1&target=jupiter');
    const toggle = page.locator('.header__narrative-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const target = await box(toggle);
    expect(target.width).toBeGreaterThanOrEqual(24);
    expect(target.height).toBeGreaterThanOrEqual(24);
    await expect(page.locator('.bottom-bar__footer')).toHaveCSS('font-size', '12px');
    await expect(page.locator('.sky-credit')).toHaveCSS('font-size', '12px');
    const footer = await box(page.locator('.bottom-bar__footer'));
    expect(footer.x + footer.width).toBeLessThanOrEqual(390);
    const header = await box(page.locator('.header'));
    const lastAction = await box(page.locator('.header__actions button').last());
    expect(lastAction.x + lastAction.width).toBeLessThanOrEqual(header.x + header.width);
    const collapsed = await box(page.locator('.header__narrative'));
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const expanded = await box(page.locator('.header__narrative'));
    expect(expanded.height).toBeGreaterThan(collapsed.height);
  });
});

for (const vp of VIEWPORTS) {
  test(`no horizontal scroll at ${vp.width}x${vp.height}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto('/?target=jupiter&pause=1&quality=low');
    await sceneReady(page);
    await page.evaluate(async () => { await document.fonts.ready; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.close();
  });
}

test.describe('phone open Controls dropdown', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens clear of the bar, topmost, closes again, and trades places with the drawer', async ({ page }) => {
    await open(page, '/?quality=low&pause=1&target=jupiter');
    const toggle = page.getByRole('button', { name: 'Controls' });
    await toggle.click();
    await page.waitForTimeout(500);
    const panel = await box(page.locator('.control-panel'));
    expect(intersects(panel, await box(page.locator('.bottom-bar')))).toBe(false);
    const topmost = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.control-panel'), { x: panel.x + panel.width / 2, y: panel.y + panel.height / 2 });
    expect(topmost, 'open panel is the topmost element at its centre').toBe(true);
    // opening the drawer closes the dropdown, so they never share the screen
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const sheet = await box(page.locator('.drawer'));
    expect(intersects(sheet, await box(page.locator('.control-panel')))).toBe(false);
    // and opening the dropdown closes the sheet
    await toggle.click();
    await page.waitForTimeout(500);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.drawer')).not.toHaveClass(/is-open/);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

/**
 * Explore (M2b.3 spec §3.3 and §7): at every viewport the top bar (title, view switch, ✕, notes), the floating layer labels
 * (numbered dots on a phone) and the bottom strip never overlap one another, and the page does not scroll.
 */
for (const vp of VIEWPORTS) {
  for (const view of ['exploded', 'section'] as const) {
    test(`Explore ${view} at ${vp.width}x${vp.height}: top bar, labels and bottom strip stay apart, no scroll`, async ({ browser }) => {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(`/?jd=2461317.5&target=earth&pause=1&quality=low&explore=1&view=${view}`);
      await sceneReady(page);
      await page.waitForFunction((v) => {
        const e = window.__svExplore?.();
        return !!e && e.view === v && e.progress >= 1 && e.focus >= 1;
      }, view, { timeout: 30_000 });
      // Every Earth layer has its label (or dot), then two frames so the projector has laid them out at their final places.
      await expect(page.locator('.xlabel:not([data-mode="hidden"]), .xdot:not([hidden])')).toHaveCount(4, { timeout: 30_000 });
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const parts = await page.evaluate(() => {
        const rect = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
        const reserved = [...document.querySelectorAll('[data-explore-reserved]')].map((el) => ({ name: `reserved:${(el as HTMLElement).dataset.exploreReserved}`, r: rect(el) }));
        const labels = [...document.querySelectorAll<HTMLElement>('.xlabel:not([data-mode="hidden"]), .xdot:not([hidden])')]
          .filter((el) => el.offsetParent !== null || el.getClientRects().length > 0)
          .map((el) => ({ name: `label:${el.textContent?.slice(0, 24)}`, r: rect(el) }));
        // The Half-section depth ruler (wider screens only) is laid out with the labels and must keep clear of everything too.
        // Its root is a zero-size anchor: its box is the union of what it draws (lines; title and values unless compact).
        const union = (els: Element[]) => {
          const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 || r.height > 0);
          const left = Math.min(...rs.map((r) => r.left));
          const top = Math.min(...rs.map((r) => r.top));
          const right = Math.max(...rs.map((r) => r.right));
          const bottom = Math.max(...rs.map((r) => r.bottom));
          return { left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top } as DOMRect;
        };
        const ruler = [...document.querySelectorAll<HTMLElement>('.xruler:not([data-mode="hidden"])')].map((el) => ({
          name: `ruler:${el.dataset.mode}`,
          r: union([...el.querySelectorAll('line'), ...(el.dataset.mode === 'full' ? el.querySelectorAll('.xruler__title, .xruler__value:not(:empty)') : [])]),
        }));
        return { reserved, labels, ruler };
      });
      // Every layer of Earth has a label (or a dot), all on screen.
      expect(parts.labels.length, 'visible labels').toBe(4);
      // The ruler shows in Half-section above phone width (ticks and values at 1280 x 720), never on a phone or in Exploded.
      expect(parts.ruler.length, 'depth ruler shown').toBe(view === 'section' && vp.width > 720 ? 1 : 0);
      if (view === 'section' && vp.width === 1280) expect(parts.ruler[0]!.name).toBe('ruler:full');
      const all = [...parts.reserved, ...parts.labels, ...parts.ruler].filter((p) => p.r.width > 0 && p.r.height > 0);
      for (const p of parts.labels) {
        expect(p.r.left, `${p.name} inside the left edge`).toBeGreaterThanOrEqual(-0.5);
        expect(p.r.right, `${p.name} inside the right edge`).toBeLessThanOrEqual(vp.width + 0.5);
        expect(p.r.top, `${p.name} inside the top edge`).toBeGreaterThanOrEqual(-0.5);
        expect(p.r.bottom, `${p.name} inside the bottom edge`).toBeLessThanOrEqual(vp.height + 0.5);
      }
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          expect(intersects(all[i]!.r, all[j]!.r), `${all[i]!.name} overlaps ${all[j]!.name}`).toBe(false);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
      await page.close();
    });
  }
}

/**
 * Explore Surface (M2b.4a spec §5.1 and §8): at every viewport, Mars with a feature card open, then with the All features
 * list open too, the tabs, title, card, list, strip and ✕ never overlap one another, and no shown pin name overlaps any of
 * them. On a phone the card and the list are both bottom sheets that open over the strip, one at a time, so there each
 * sheet is checked against the top bar only (and each must be in the reserved list, so the check cannot pass on an empty one).
 */
for (const vp of VIEWPORTS) {
  test(`Explore Surface at ${vp.width}x${vp.height}: card, list, top bar, strip and pin names stay apart`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const phone = vp.width <= 720;
    await page.goto('/?jd=2461317.9&target=mars&pause=1&quality=low&explore=1&feature=olympus-mons');
    await sceneReady(page);
    await page.waitForFunction(() => {
      const e = window.__svExplore?.();
      return !!e && e.bodyId === 'mars' && e.view === 'whole' && e.focus >= 1;
    }, null, { timeout: 30_000 });
    await expect(page.getByRole('region', { name: 'Olympus Mons' })).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.locator('.xpin:visible').count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);

    const settle = () => page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const parts = () =>
      page.evaluate(() => {
        const rect = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
        const reserved = [...document.querySelectorAll<HTMLElement>('[data-explore-reserved]')].map((el) => ({ name: `reserved:${el.dataset.exploreReserved}`, r: rect(el) }));
        const names = [...document.querySelectorAll<HTMLElement>('.xpin-name[data-mode="full"]')].map((el) => ({ name: `pin name:${el.textContent}`, r: rect(el) }));
        return { reserved, names };
      });
    const check = (items: Array<{ name: string; r: DOMRect }>, against: Array<{ name: string; r: DOMRect }>) => {
      for (const a of items) {
        for (const b of against) {
          if (a === b || a.r.width === 0 || b.r.width === 0) continue;
          expect(intersects(a.r, b.r), `${a.name} overlaps ${b.name}`).toBe(false);
        }
      }
    };
    const top = (p: Array<{ name: string }>) => p.filter((x) => /reserved:(title|switch|leave|notes)/.test(x.name));

    if (phone) {
      // The card sheet, then the list sheet (which hides the card): each clear of the top bar; no names on a phone.
      await settle();
      let p = await parts();
      expect(p.names, 'no pin names on a phone').toEqual([]);
      expect(p.reserved.map((x) => x.name)).toContain('reserved:card');
      check(p.reserved.filter((x) => x.name === 'reserved:card'), top(p.reserved) as typeof p.reserved);
      // The card sheet covers the list button, as the layer card covers the Layers button: close it first.
      await page.getByRole('button', { name: 'Close feature card' }).click();
      await page.getByRole('button', { name: /^All features/ }).click();
      await expect(page.getByRole('region', { name: 'All features' })).toBeVisible();
      await settle();
      p = await parts();
      expect(p.reserved.map((x) => x.name)).toContain('reserved:features');
      check(p.reserved.filter((x) => x.name === 'reserved:features'), top(p.reserved) as typeof p.reserved);
    } else {
      const apart = (p: Awaited<ReturnType<typeof parts>>) => {
        // The list's button and its panel share a reservation name; every other pair must be apart.
        for (let i = 0; i < p.reserved.length; i++) {
          for (let j = i + 1; j < p.reserved.length; j++) {
            const a = p.reserved[i]!;
            const b = p.reserved[j]!;
            if (a.name === b.name || a.r.width === 0 || b.r.width === 0) continue;
            expect(intersects(a.r, b.r), `${a.name} overlaps ${b.name}`).toBe(false);
          }
        }
        check(p.names, p.reserved);
        check(p.names, p.names);
        for (const n of p.names) {
          expect(n.r.left, `${n.name} inside the left edge`).toBeGreaterThanOrEqual(-0.5);
          expect(n.r.right, `${n.name} inside the right edge`).toBeLessThanOrEqual(vp.width + 0.5);
        }
      };
      // The card alone: names are shown beside the globe, clear of it.
      await expect.poll(() => page.locator('.xpin-name[data-mode="full"]').count(), { timeout: 10_000 }).toBeGreaterThan(0);
      await settle();
      apart(await parts());
      // The card and the list: everything stays apart. With both panels open there may be no room for any name (at
      // 1280x720 the list covers the left column and the card the right one); a name that does not fit is hidden, never
      // drawn over a panel.
      await page.getByRole('button', { name: /^All features/ }).click();
      await expect(page.getByRole('region', { name: 'All features' })).toBeVisible();
      await settle();
      await settle();
      const p = await parts();
      for (const name of ['title', 'switch', 'leave', 'card', 'features', 'strip']) expect(p.reserved.map((x) => x.name), name).toContain(`reserved:${name}`);
      apart(p);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    await page.close();
  });
}

/**
 * Explore Fields (M2b.4b spec §6 and §8): at every viewport, Earth on Fields (two illustrative labels in the notes row, the
 * longest field card), the card, the tab switch, title, ✕ and notes never overlap. Above phone width the card also keeps clear
 * of the composition strip; on a phone the card is a bottom sheet that opens over the strip (as the layer and feature cards
 * do), so there it is checked against the top bar only.
 */
for (const vp of VIEWPORTS) {
  test(`Explore Fields at ${vp.width}x${vp.height}: the field card, the tab switch and the top bar stay apart`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const phone = vp.width <= 720;
    await page.goto('/?jd=2461317.5&target=earth&pause=1&quality=low&explore=1&view=fields');
    await sceneReady(page);
    await page.waitForFunction(() => {
      const e = window.__svExplore?.();
      return !!e && e.bodyId === 'earth' && e.view === 'fields' && e.progress >= 1 && e.focus >= 1;
    }, null, { timeout: 30_000 });
    await expect(page.getByRole('region', { name: 'Magnetic field', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.explore-notes .tag--illustrative')).toHaveCount(2);
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const reserved = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-explore-reserved]')].map((el) => ({ name: el.dataset.exploreReserved!, r: el.getBoundingClientRect().toJSON() as DOMRect })),
    );
    const names = reserved.map((x) => x.name);
    for (const name of ['title', 'switch', 'leave', 'notes', 'card']) expect(names, name).toContain(name);
    const card = reserved.find((x) => x.name === 'card')!;
    const others = reserved.filter((x) => x !== card && x.r.width > 0 && (!phone || /^(title|switch|leave|notes)$/.test(x.name)));
    if (!phone) expect(others.map((x) => x.name)).toContain('strip');
    for (const o of others) expect(intersects(card.r, o.r), `card overlaps ${o.name}`).toBe(false);
    // The top bar's parts keep apart from one another too.
    const top = reserved.filter((x) => /^(title|switch|leave|notes)$/.test(x.name));
    for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) expect(intersects(top[i]!.r, top[j]!.r), `${top[i]!.name} overlaps ${top[j]!.name}`).toBe(false);
    // The card stays inside the screen.
    expect(card.r.left).toBeGreaterThanOrEqual(-0.5);
    expect(card.r.right).toBeLessThanOrEqual(vp.width + 0.5);
    expect(card.r.bottom).toBeLessThanOrEqual(vp.height + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    await page.close();
  });
}

/**
 * Chapters on a phone (M2b.5 spec §6): the bar, idle, paused and playing, keeps clear of the Explore title and the section
 * switch; while playing it is the only thing at the bottom; the page does not scroll.
 */
test('the chapter bar on a phone keeps clear of the title and the section switch', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('/?jd=2461317.5&target=mars&pause=1&quality=low&chapter=interior');
  await sceneReady(page);
  await page.waitForFunction(() => {
    const e = window.__svExplore?.();
    return !!e && e.bodyId === 'mars' && e.view === 'exploded' && e.progress >= 1 && e.focus >= 1;
  }, null, { timeout: 30_000 });
  const bar = page.getByRole('region', { name: 'Chapters', exact: true });
  const check = async (state: string) => {
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const b = await box(bar);
    expect(b.y + b.height, `${state}: bar inside the screen`).toBeLessThanOrEqual(844 + 0.5);
    for (const sel of ['.explore-title', '.explore-switch']) expect(intersects(b, await box(page.locator(sel))), `${state}: the bar overlaps ${sel}`).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
  };
  await expect(bar.locator('.chapter-bar__play')).toHaveText('Play', { timeout: 30_000 });
  await check('paused');
  await page.keyboard.press('c');
  await expect(bar.locator('.chapter-bar__play')).toHaveText('Pause');
  await check('playing');
  // While playing, only the bar shows at the bottom: no strip, no list button, no card.
  await expect(page.locator('.explore-strip, .explore-layers, .explore-features, .explore-card')).toHaveCount(0);
  await bar.getByRole('button', { name: 'Close chapters' }).click();
  await expect(bar.getByRole('button', { name: 'Play chapters' })).toBeVisible();
  await check('idle');
  await page.close();
});

for (const style of ['realistic', 'exhibit'] as const) {
  test(`the ${style === 'exhibit' ? 'four Exhibit' : 'three Realistic'} tabs fit on one phone row`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/?jd=2461317.5&target=earth&pause=1&quality=low&chapter=overview&style=${style}`);
    const group = page.getByRole('radiogroup', { name: 'Explore section' });
    const tabs = group.getByRole('radio');
    await expect(tabs).toHaveText(style === 'exhibit' ? ['Lab', 'Interior', 'Fields', 'Studio'] : ['Surface', 'Interior', 'Fields']);
    const tops = await tabs.evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size, 'all tabs on one row').toBe(1);
    if (style === 'realistic') {
      expect((await box(group)).width).toBeLessThan(390 * 0.6);
      return;
    }

    const plaque = page.getByRole('region', { name: 'Exhibit plaque' });
    await expect(plaque).toHaveClass(/exhibit-plaque--compact/);
    await expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30_000 });
    const regions = [
      { name: 'plaque', rect: await box(plaque) },
      { name: 'tabs', rect: await box(group) },
      { name: 'title', rect: await box(page.locator('.explore-title')) },
      { name: 'chapter bar', rect: await box(page.getByRole('region', { name: 'Chapters', exact: true })) },
    ];
    for (const [i, part] of regions.entries()) {
      expect(part.rect.x, part.name).toBeGreaterThanOrEqual(-0.5);
      expect(part.rect.x + part.rect.width, part.name).toBeLessThanOrEqual(390.5);
      expect(part.rect.y, part.name).toBeGreaterThanOrEqual(-0.5);
      expect(part.rect.y + part.rect.height, part.name).toBeLessThanOrEqual(844.5);
      for (const other of regions.slice(i + 1)) {
        expect(intersects(part.rect, other.rect), `${part.name} overlaps ${other.name}`).toBe(false);
      }
    }
  });
}

test('the Exhibit Lab plaque clears the open feature card at 1280x720', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?jd=2461317.9&target=mars&pause=1&quality=low&style=exhibit&explore=1&feature=olympus-mons');
  const plaque = page.getByRole('region', { name: 'Exhibit plaque' });
  await expect(plaque).toContainText('Equatorial radius');
  const card = page.getByRole('region', { name: 'Olympus Mons', exact: true });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.scene')).toHaveAttribute('data-exhibit-ready', 'true', { timeout: 30_000 });
  expect(intersects(await box(plaque), await box(card)), 'the plaque overlaps the feature card').toBe(false);
});

/** M3.1 views (spec §9): the panels stay apart in Top-down and From-body, and From-body's site row fits its panel. */
for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  for (const view of [
    { name: 'Top-down', url: '/?cam=top&target=earth&pause=1&quality=low' },
    { name: 'From-body', url: '/?cam=ground&target=earth&lat=-89&lon=0&pause=1&quality=low' },
  ]) {
    test(`${view.name} panels stay apart at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, view.url);
      const phone = viewport.width < 700;
      if (phone) {
        await page.getByRole('button', { name: 'Controls' }).click();
        await page.waitForTimeout(300);
      }
      await expect(page.getByRole('button', { name: view.name, exact: true })).toHaveAttribute('aria-pressed', 'true');
      const panel = await box(page.locator('.control-panel'));
      const bar = await box(page.locator('.bottom-bar'));
      expect(intersects(panel, bar), 'control panel overlaps the bottom bar').toBe(false);
      if (!phone) expect(intersects(panel, await box(page.locator('.header'))), 'control panel overlaps the header').toBe(false);
      expect(intersects(await box(page.locator('.header')), bar), 'header overlaps the bottom bar').toBe(false);
      // Every view button keeps its name on one line, inside the panel.
      const orbit = await box(page.getByRole('button', { name: 'Orbit', exact: true }));
      for (const name of ['Orbit', 'Follow', 'Top-down', 'From-body', 'Fly']) {
        const b = await box(page.getByRole('button', { name, exact: true }));
        expect(b.height, `${name} wraps`).toBeLessThanOrEqual(orbit.height + 0.5);
        expect(b.x + b.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      }
      if (view.name === 'From-body') {
        for (const label of ['Latitude (°)', 'Longitude E (°)']) {
          const input = page.getByLabel(label);
          const r = await box(input);
          expect(r.x + r.width, `${label} leaves the panel`).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
          expect(r.y + r.height).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
          // The whole value shows ("-89", and room for "-89.5"), beside the spin arrows (about 16 px).
          const fits = await input.evaluate((el: HTMLInputElement) => {
            const style = getComputedStyle(el);
            const context = document.createElement('canvas').getContext('2d')!;
            context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 16;
            return el.scrollWidth <= el.clientWidth && context.measureText('-89.5').width <= room;
          });
          expect(fits, `${label} clips its value`).toBe(true);
        }
        await expect(page.getByLabel('Latitude (°)')).toHaveValue('-89');
      }
    });
  }
}

for (const view of [
  { name: '67P', query: 'target=67p&dist=14&small=comet', panels: ['.header', '.control-panel', '.bottom-bar'] },
  { name: 'Itokawa', query: 'target=itokawa&dist=1.3&small=near-earth', panels: ['.header', '.control-panel', '.bottom-bar'] },
  { name: 'Pluto system', query: 'target=pluto&dist=132000&azSun=50&el=15', panels: ['.header', '.control-panel', '.bottom-bar'] },
  { name: 'Eris', query: 'target=eris&dist=6500', panels: ['.header', '.control-panel', '.bottom-bar'] },
  { name: 'Charon in Explore', query: 'target=charon&explore=1&feature=butler-mons', panels: ['.explore-title', '.explore-switch', '.explore-leave', '.explore-card'] },
  { name: 'Ceres in Explore', query: 'target=ceres&explore=1&feature=ahuna-mons', panels: ['.explore-title', '.explore-switch', '.explore-leave', '.explore-card'] },
  { name: 'Jupiter system', query: 'target=jupiter&dist=4000000&azSun=60&el=10', panels: ['.header', '.control-panel', '.bottom-bar'] },
  { name: 'Io in Explore', query: 'target=io&explore=1&feature=loki-patera', panels: ['.explore-title', '.explore-switch', '.explore-leave', '.explore-card'] },
]) {
  test(`phone layout keeps panels clear for ${view.name}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, `/?jd=2461317.5&pause=1&quality=low&${view.query}`);
    await page.waitForSelector('.scene[data-textures-ready="true"]');
    const panels = [...view.panels];
    if (view.query.includes('feature=')) {
      await page.waitForFunction(() => window.__svExplore?.()?.focus === 1);
      panels.push('.xpin.is-selected');
    }
    const rects = await Promise.all(panels.map(selector => box(page.locator(selector))));
    for (const [i, a] of rects.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(-0.5);
      expect(a.y).toBeGreaterThanOrEqual(-0.5);
      expect(a.x + a.width).toBeLessThanOrEqual(390.5);
      expect(a.y + a.height).toBeLessThanOrEqual(844.5);
      for (let j = i + 1; j < rects.length; j++) {
        expect(intersects(a, rects[j]!), `${panels[i]} overlaps ${panels[j]}`).toBe(false);
      }
    }
  });
}

test('phone filters stay inside Controls and can restore hidden bodies', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/?pause=1&quality=low&target=67p&small=comet');
  const title = page.locator('.header h1');
  await expect(title).toHaveText('67P/Churyumov-Gerasimenko');
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await page.locator('.layer-controls summary').click();
  const choice = page.getByRole('combobox', { name: 'Small bodies' });
  const bounds = await box(choice);
  expect(bounds.x).toBeGreaterThan(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
  await choice.selectOption('all');
  await expect(page.locator('[data-label-id="eros"]')).toHaveCount(1);
});
