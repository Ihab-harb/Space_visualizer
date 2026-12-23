import { describe, expect, it } from 'vitest';
import { placeholderMeshArrays } from '../core/exhibit/mesh';
import type { ExhibitEntry } from '../state/exhibitStore';
import { realCatalog } from '../test/realData';
import { bodyGeometryChoice, exhibitGeometry } from './exhibitBody';
import { exhibitHides } from './materials/BodyMaterial';

describe('Exhibit body geometry', () => {
  it('keeps Realistic active if a model arrives after a style switch', () => {
    const ready: ExhibitEntry = { status: 'ready', model: {
      bodyId: 'mars', heightsM: null, faces: new Uint8Array(), palette: [], noDataIndex: null, reliefExaggeration: null,
    } };
    for (const entry of [undefined, { status: 'loading' }, { status: 'missing' }, { status: 'error', message: 'invalid' }] as const) {
      expect(bodyGeometryChoice('realistic', entry)).toBe('sphere');
      expect(bodyGeometryChoice('exhibit', entry)).toBe('placeholder');
    }
    expect(bodyGeometryChoice('realistic', ready)).toBe('sphere');
    expect(bodyGeometryChoice('exhibit', ready)).toBe('model');
  });

  it('gives every facet three independent vertices and linear colours', () => {
    const geometry = exhibitGeometry(placeholderMeshArrays('#e2c48e'));
    expect(geometry.index).toBeNull();
    expect(geometry.getAttribute('position').count).toBe(61_440);
    expect(geometry.getAttribute('aColor').itemSize).toBe(3);
    expect(geometry.boundingSphere?.radius).toBeCloseTo(1, 6);
    geometry.dispose();
  });

  it('suppresses shells that would obscure the measured surface', () => {
    for (const body of realCatalog().bodies) {
      expect(exhibitHides(body, 'realistic')).toEqual({ atmosphere: false, clouds: false });
      expect(exhibitHides(body, 'exhibit')).toEqual({ atmosphere: body.id === 'venus', clouds: body.id === 'earth' });
    }
  });
});
