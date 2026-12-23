import { readFileSync } from 'node:fs';
import { labelLongitude, lonOffsetFromLabel } from './rasters';
import { describe, expect, it } from 'vitest';
import { IMAGERY_SOURCE_SPECS, imagerySpec, PRODUCTS } from './manifest';

describe('imagery manifest', () => {
  it('cites a registered source for every product', () => {
    const ids = new Set(IMAGERY_SOURCE_SPECS.map((s) => s.id));
    for (const [id, p] of Object.entries(PRODUCTS)) {
      expect(ids.has(p.sourceId), `${id} -> ${p.sourceId}`).toBe(true);
      expect(p.url.startsWith('https://'), id).toBe(true);
    }
  });
  it('lists 35 products including Venus radar and topography', () => {
    expect(Object.keys(PRODUCTS)).toHaveLength(35);
    for (const id of ['pluto-color', 'charon-color', 'ceres-color', 'vesta-color'] as const) {
      const product = PRODUCTS[id];
      expect(product.url).toMatch(/^https:\/\/planetarymaps\.usgs\.gov\/mosaic\//);
      expect(imagerySpec(product.sourceId).url).toBe(product.url);
    }
    expect(PRODUCTS['venus-radar']!.sourceId).toBe('usgs-venus-magellan-c3');
    expect(PRODUCTS['venus-topography'].sourceId).toBe('usgs-venus-magellan-topography');
  });
  it('has unique source ids and cache names', () => {
    const ids = IMAGERY_SOURCE_SPECS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const caches = Object.values(PRODUCTS).map((p) => p.cacheName);
    expect(new Set(caches).size).toBe(caches.length);
  });
  it('marks only the 8k star map as HD-only', () => {
    expect(Object.entries(PRODUCTS).filter(([, p]) => p.hdOnly).map(([id]) => id)).toEqual(['sky-starmap-8k']);
  });
  it('looks up specs and fails loudly for unknown ids', () => {
    expect(imagerySpec('stsci-opal').publisher).toContain('STScI');
    expect(() => imagerySpec('nope')).toThrow(/Unknown imagery source "nope"/);
  });
});

it('agrees with the thirteen official cylindrical labels', () => {
  const labelled = Object.values(PRODUCTS).filter(p => p.label);
  expect(labelled).toHaveLength(13);
  for (const p of labelled) {
    const label = readFileSync('pipeline/fixtures/labels/' + p.label, 'utf8');
    expect(lonOffsetFromLabel(labelLongitude(label)), p.label).toBe(p.lonOffsetDeg);
    if (p.grayNoData !== undefined) {
      expect(label).toContain(p.label!.replace('.lbl', '.tif'));
      expect(label).toMatch(/Bands\s*=\s*1\b/);
      expect(label).toMatch(/Type\s*=\s*UnsignedByte/);
    }
  }
});
