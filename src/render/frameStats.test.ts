import { describe, expect, it } from 'vitest';
import { frameStats, medianOf } from './frameStats';

describe('frameStats', () => {
  it('takes the upper middle sample without changing the input', () => {
    const samples = new Float64Array([3, 1, 2]);
    expect(medianOf(samples)).toBe(2);
    expect([...samples]).toEqual([3, 1, 2]);
    expect(medianOf([2, 6])).toBe(6);
    expect(medianOf([])).toBe(0);
  });
  it('summarises a run with one long frame', () => {
    const s = frameStats([16.7, 16.7, 16.7, 16.7, 100]);
    expect(s).toMatchObject({ frames: 5, medianMs: 16.7, maxMs: 100, over50: 1, over250: 0 });
    expect(Math.abs(s.meanMs - 33.36)).toBeLessThan(1e-9);
  });
  it('gives zeros for no frames', () => {
    expect(frameStats([])).toEqual({ frames: 0, medianMs: 0, meanMs: 0, p95Ms: 0, maxMs: 0, over50: 0, over250: 0 });
  });
  it('takes median at n>>1 and p95 at floor(n*0.95)', () => {
    const s = frameStats(Array.from({ length: 20 }, (_, i) => 20 - i));
    expect(s.p95Ms).toBe(20);
    expect(s.medianMs).toBe(11);
  });
  it('counts frames over 250 ms', () => {
    const s = frameStats([10, 300, 60]);
    expect(s.over50).toBe(2);
    expect(s.over250).toBe(1);
  });
});
