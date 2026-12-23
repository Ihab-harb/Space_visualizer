import { expect, test, type Browser } from '@playwright/test';
import { preview } from 'vite';
import type { BodiesFile } from '../src/core/catalog/schema';

async function coldLoad(browser: Browser, url: string, fullCatalogue: boolean): Promise<number> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  try {
    const page = await context.newPage();
    let count = 0;
    const shapeRequests: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/solar-system/shapes/')) shapeRequests.push(request.url());
    });
    // Intercept both arms so routing and HTTP cache behaviour are identical.
    await page.route('**/data/solar-system/bodies.json', async route => {
      const response = await route.fetch();
      const file: BodiesFile = await response.json();
      if (!fullCatalogue) {
        // Pre-M3 catalogue: the Sun, eight planets and Earth's Moon.
        file.bodies = file.bodies.filter(body => body.category === 'star' || body.category === 'planet' || body.id === 'moon');
      }
      count = file.bodies.length;
      await route.fulfill({ response, json: file });
    });
    await page.goto(url);
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length > 0);
    expect(count).toBe(fullCatalogue ? 35 : 10);
    const marks = await page.evaluate(() => performance.getEntriesByName('first-frame').map(entry => entry.startTime));
    expect(marks).toHaveLength(1);
    expect(shapeRequests).toEqual([]);
    return marks[0]!;
  } finally {
    await context.close();
  }
}

test('the 25 M3 and M4 additions cost at most one second to first frame', async ({ browser }) => {
  // The other performance tests need the development server. This test measures dist/ separately.
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  try {
    const url = server.resolvedUrls!.local[0]!;
    const baseline: number[] = [], full: number[] = [];
    for (let i = 0; i < 5; i++) {
      for (const fullCatalogue of i % 2 === 0 ? [false, true] : [true, false]) {
        const ms = await coldLoad(browser, url, fullCatalogue);
        (fullCatalogue ? full : baseline).push(ms);
      }
    }
    const median = (times: number[]) => [...times].sort((a, b) => a - b)[2]!;
    const a = median(baseline), b = median(full);
    console.log('First frame (ms)', { baseline, full, medianA: a, medianB: b, difference: b - a });
    expect(b - a).toBeLessThanOrEqual(1000);
  } finally {
    await server.close();
  }
});
