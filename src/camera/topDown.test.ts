import { describe, expect, it } from 'vitest';
import { labelSafeRect, largestFreeRect, TOP_LABEL_MARGIN, topDistance, topFit } from './topDown';
import { FOLLOW_DISTANCE_RADII, followFromLink } from './followController';

const W = 1280, H = 720;

describe('top-down fit', () => {
  it('uses the whole viewport when no panel covers it, as before', () => {
    expect(largestFreeRect(W, H, [])).toEqual({ left: 0, top: 0, width: W, height: H });
    const fit = topFit(1000, Math.PI / 3, { width: W, height: H }, { left: 0, top: 0, width: W, height: H });
    expect(fit.distance).toBeCloseTo(topDistance(1000, Math.PI / 3, W / H), 6);
    expect(fit.x).toBeCloseTo(0, 9);
    expect(fit.y).toBeCloseTo(0, 9);
  });

  it('frames the system in the largest square the header, controls, drawer and bottom bar leave free', () => {
    const panels = [
      { left: 16, top: 16, width: 520, height: 170 }, // header
      { left: 724, top: 16, width: 540, height: 110 }, // control panel
      { left: 884, top: 134, width: 380, height: 420 }, // drawer
      { left: 16, top: 562, width: 1248, height: 142 }, // bottom bar
    ];
    const free = largestFreeRect(W, H, panels);
    for (const p of panels) {
      const overlaps = free.left < p.left + p.width && p.left < free.left + free.width && free.top < p.top + p.height && p.top < free.top + free.height;
      expect(overlaps).toBe(false);
    }
    expect(Math.min(free.width, free.height)).toBeGreaterThanOrEqual(370);
    const fov = Math.PI / 3.6;
    const fit = topFit(1000, fov, { width: W, height: H }, free);
    // The system's centre lands on the free area's centre, and its extent fits inside it.
    const kmPerPx = 2 * fit.distance * Math.tan(fov / 2) / H;
    expect(W / 2 - fit.x / kmPerPx).toBeCloseTo(free.left + free.width / 2, 6);
    expect(H / 2 + fit.y / kmPerPx).toBeCloseTo(free.top + free.height / 2, 6);
    expect(1000 / kmPerPx).toBeLessThan(Math.min(free.width, free.height) / 2);
  });

  it('leaves room for the labels that hang below and beside the bodies on the edge of the fit', () => {
    const free = { left: 0, top: 186, width: 884, height: 376 };
    const safe = labelSafeRect(free);
    expect(safe).toEqual({ left: TOP_LABEL_MARGIN.side, top: 186 + TOP_LABEL_MARGIN.top, width: 884 - 2 * TOP_LABEL_MARGIN.side, height: 376 - TOP_LABEL_MARGIN.top - TOP_LABEL_MARGIN.bottom });
    expect(safe.top + safe.height + 30).toBeLessThanOrEqual(free.top + free.height);
    const tiny = { left: 0, top: 0, width: 100, height: 60 };
    expect(labelSafeRect(tiny)).toEqual(tiny);
  });

  it('falls back to the whole viewport when the panels leave almost nothing', () => {
    const free = largestFreeRect(390, 844, [{ left: 0, top: 0, width: 390, height: 800 }]);
    expect(free).toEqual({ left: 0, top: 0, width: 390, height: 844 });
  });
});

describe('cam=follow links', () => {
  const current = { targetId: 'sun', distanceKm: 1, azimuthRad: 0, elevationRad: 0.3, coRotate: true };
  const ctx = { bodyRadiusKm: () => 6378 };
  it('open Follow at the link distance and the azimuth and elevation it asks for', () => {
    expect(followFromLink(current, { targetId: 'earth', distanceKm: 60000 }, { azimuthRad: 1, elevationRad: -0.2 }, ctx))
      .toEqual({ targetId: 'earth', distanceKm: 60000, azimuthRad: 1, elevationRad: -0.2, coRotate: false });
  });
  it('use the default four radii without dist=', () => {
    expect(followFromLink(current, { targetId: 'earth' }, { azimuthRad: 0, elevationRad: 0 }, ctx).distanceKm).toBe(6378 * FOLLOW_DISTANCE_RADII);
  });
});
