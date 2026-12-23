import { describe, expect, it } from 'vitest';
import { analyseAutoLevels } from './analyseAutoLevels';

const rep = (l: string, n: number) => Array<string>(n).fill(l);

describe('analyseAutoLevels', () => {
  it('accepts a monotonic high to medium to low run that settles', () => {
    const r = analyseAutoLevels([...rep('high', 4), ...rep('medium', 9), ...rep('low', 27)]);
    expect(r).toEqual({ changes: 2, reversed: false, probes: 0, settled: true, final: 'low' });
  });
  it('flags a step down followed later by a step up', () => {
    expect(analyseAutoLevels([...rep('high', 4), ...rep('medium', 12), ...rep('high', 24)]).reversed).toBe(true);
  });
  it('flags a step up that does not come back to the level before it', () => {
    expect(analyseAutoLevels([...rep('high', 4), ...rep('low', 12), ...rep('medium', 24)]).reversed).toBe(true);
  });
  it('counts an up step and straight back as a probe, not a reversal', () => {
    const r = analyseAutoLevels(['high', 'medium', 'medium', 'high', 'high', 'medium', 'medium']);
    expect(r).toMatchObject({ probes: 1, reversed: false, final: 'medium' });
  });
  it('counts a second probe', () => {
    const r = analyseAutoLevels(['high', 'medium', 'high', 'medium', 'high', 'medium']);
    expect(r).toMatchObject({ probes: 2, reversed: false });
  });
  it('flags an oscillation that ends up', () => {
    expect(analyseAutoLevels(['medium', 'high', 'medium', 'high']).reversed).toBe(true);
  });
  it('fails to settle while the tail is still changing', () => {
    expect(analyseAutoLevels([...rep('high', 30), ...rep('medium', 6), ...rep('low', 4)]).settled).toBe(false);
  });
  it('does not settle on too few samples', () => {
    expect(analyseAutoLevels(rep('low', 5)).settled).toBe(false);
  });
  it('reports the last sampled level', () => {
    expect(analyseAutoLevels(['high', 'medium', 'medium']).final).toBe('medium');
    expect(analyseAutoLevels([]).final).toBe('');
  });
});
