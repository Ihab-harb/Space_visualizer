import { describe, expect, it } from 'vitest';
import { orbitLinesShown, type LayerId } from './layers';

describe('orbit line layers', () => {
  it('follow the two switches outside From-body', () => {
    expect(orbitLinesShown(new Set(), 'orbit')).toEqual({ orbits: true, moonOrbits: true });
    expect(orbitLinesShown(new Set<LayerId>(['orbits']), 'top')).toEqual({ orbits: false, moonOrbits: true });
    expect(orbitLinesShown(new Set<LayerId>(['moon-orbits']), 'fly')).toEqual({ orbits: true, moonOrbits: false });
  });
  it('are hidden in From-body without changing the layer setting', () => {
    const hidden = new Set<LayerId>();
    expect(orbitLinesShown(hidden, 'ground')).toEqual({ orbits: false, moonOrbits: false });
    expect(hidden.size).toBe(0);
  });
});
