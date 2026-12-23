import { describe, expect, it } from 'vitest';
import { FACT_DEFS, FACT_KEYS } from './facts';

describe('fact keys', () => {
  it('defines every key once', () => {
    expect(new Set(FACT_KEYS).size).toBe(FACT_KEYS.length);
    expect(Object.keys(FACT_DEFS).sort()).toEqual([...FACT_KEYS].sort());
  });

  it('has the geometric albedo as a physical fact with no unit', () => {
    expect(FACT_KEYS).toContain('geometricAlbedo');
    expect(FACT_DEFS.geometricAlbedo).toEqual({ label: 'Geometric albedo', unit: '', group: 'physical' });
  });
});
