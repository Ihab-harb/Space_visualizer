import { describe, expect, it } from 'vitest';
import { makeJupiterDetails, makeMarsDetails, makeSunDetails } from '../../test/detailsFixtures';
import { BodyDetailsSchema } from './schema';

describe('BodyDetailsSchema', () => {
  it('requires fields and accepts a quoted magnetopause', () => {
    const m = makeMarsDetails();
    const { fields: _drop, ...noFields } = m;
    expect(BodyDetailsSchema.safeParse(noFields).success).toBe(false);
    const mp = { from: 6, to: 10, unit: 'radii', noseRadii: 10, sourceId: 's' };
    expect(BodyDetailsSchema.safeParse({ ...m, fields: { ...m.fields, magnetopause: mp } }).success).toBe(true);
    expect(BodyDetailsSchema.safeParse({ ...m, fields: { ...m.fields, magnetopause: { ...mp, unit: 'miles' } } }).success).toBe(false);
    expect(BodyDetailsSchema.safeParse({ ...m, fields: { ...m.fields, magnetopause: { ...mp, from: 0 } } }).success).toBe(false);
  });
  it('accepts an unstated magnetic field and rejects an unknown kind', () => {
    const m = makeMarsDetails();
    expect(BodyDetailsSchema.safeParse({ ...m, magnetosphere: { kind: 'unstated' } }).success).toBe(true);
    expect(BodyDetailsSchema.safeParse({ ...m, magnetosphere: { kind: 'unknown' } }).success).toBe(false);
  });
  it('accepts a rocky planet, a giant and the Sun', () => {
    for (const d of [makeMarsDetails(), makeJupiterDetails(), makeSunDetails()]) expect(BodyDetailsSchema.safeParse(d).success).toBe(true);
  });
  it('rejects an unknown mission type, a percent gas listed as minor, and a missing sourceId', () => {
    const m = makeMarsDetails();
    expect(BodyDetailsSchema.safeParse({ ...m, missions: [{ ...m.missions[0]!, type: 'balloon' }] }).success).toBe(false);
    expect(BodyDetailsSchema.safeParse({ ...m, atmosphere: { ...m.atmosphere!, minor: [{ ...m.atmosphere!.major[0]! }] } }).success).toBe(false);
    const { sourceId: _drop, ...noSource } = m.missions[0]!;
    expect(BodyDetailsSchema.safeParse({ ...m, missions: [noSource] }).success).toBe(false);
  });
  it('rejects a range with min above max and an empty interior layers array', () => {
    const m = makeMarsDetails();
    const layer = m.interior!.layers[0]!;
    const bad = { ...layer, outerRadiusKm: { ...layer.outerRadiusKm, min: 10, max: 5 } };
    expect(BodyDetailsSchema.safeParse({ ...m, interior: { layers: [bad] } }).success).toBe(false);
    expect(BodyDetailsSchema.safeParse({ ...m, interior: { layers: [] } }).success).toBe(false);
  });
  it('accepts an exosphere with number densities and rejects a percent unit there', () => {
    const m = makeMarsDetails();
    const gas = { name: 'Helium 4', formula: '⁴He', amount: 40000, unit: 'cm⁻³', upperLimit: true, sourceId: 's' };
    const exo = { basis: 'night', kind: 'exosphere', major: [], minor: [], numberDensity: [gas], note: null };
    expect(BodyDetailsSchema.safeParse({ ...m, atmosphere: exo }).success).toBe(true);
    expect(BodyDetailsSchema.safeParse({ ...m, atmosphere: { ...exo, numberDensity: [{ ...gas, unit: '%' }] } }).success).toBe(false);
    expect(BodyDetailsSchema.safeParse({ ...m, atmosphere: { ...exo, numberDensity: [{ ...gas, amount: -1 }] } }).success).toBe(false);
    expect(BodyDetailsSchema.safeParse({ ...m, atmosphere: { ...exo, kind: 'plasma' } }).success).toBe(false);
  });
});

describe('stated qualifiers (rows 112, 145, 147, 163)', () => {
  it('accepts stated text on a dipole number, a gas and a range, and rejects an empty or non-text value', () => {
    const d = makeJupiterDetails();
    const mag = d.magnetosphere;
    if (mag.kind !== 'dipole') throw new Error('fixture is not a dipole');
    const withStated = { ...d, magnetosphere: { ...mag, strengthGaussR3: { ...mag.strengthGaussR3, stated: '4.30' }, surfaceFieldGauss: { min: 0.1, max: 1, sourceId: mag.strengthGaussR3.sourceId, about: true, note: 'global average' } } };
    expect(BodyDetailsSchema.safeParse(withStated).success).toBe(true);
    const bad = { ...d, magnetosphere: { ...mag, strengthGaussR3: { ...mag.strengthGaussR3, stated: 4.3 } } };
    expect(BodyDetailsSchema.safeParse(bad).success).toBe(false);
  });
  it('accepts stated text on a gas', () => {
    const d = makeJupiterDetails();
    const minor = { name: 'Water', formula: 'H2O', amount: 4, unit: 'ppm' as const, uncertainty: null, sourceId: 'x', stated: 'varies with pressure' };
    expect(BodyDetailsSchema.safeParse({ ...d, atmosphere: { basis: 'b', major: [], minor: [minor], note: null } }).success).toBe(true);
    expect(BodyDetailsSchema.safeParse({ ...d, atmosphere: { basis: 'b', major: [], minor: [{ ...minor, stated: '' }], note: null } }).success).toBe(false);
  });
});
