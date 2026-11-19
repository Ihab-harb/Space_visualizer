import { describe, expect, it } from 'vitest';
import { realDetails } from '../../test/realData';
import { PRESETS } from '../../render/quality';
import { AURORA_DEFAULT_LAT_DEG, AURORA_DEFAULT_WIDTH_DEG, auroraBand, auroraLook, FIELD_LONGITUDES } from './fieldsLook';

describe('field line counts per quality level', () => {
  it('High and Medium draw every longitude and particles; Low draws 4 longitudes and no particles', () => {
    expect(FIELD_LONGITUDES).toBe(8);
    expect(PRESETS.high.fieldLongitudes).toBe(FIELD_LONGITUDES);
    expect(PRESETS.medium.fieldLongitudes).toBe(FIELD_LONGITUDES);
    expect(PRESETS.low.fieldLongitudes).toBe(4);
    expect(PRESETS.high.fieldParticles).toBeGreaterThan(0);
    expect(PRESETS.medium.fieldParticles).toBeGreaterThan(0);
    expect(PRESETS.low.fieldParticles).toBe(0);
  });
});

describe('auroraBand', () => {
  it("draws Earth's band across the quoted 65 to 70 degrees magnetic latitude", () => {
    expect(auroraBand(realDetails('earth').fields)).toEqual({ fromDeg: 65, toDeg: 70, quoted: true });
  });

  it('centres an unquoted band on the illustrative latitude', () => {
    expect(AURORA_DEFAULT_LAT_DEG).toBe(70);
    const band = auroraBand(realDetails('jupiter').fields)!;
    expect(band.quoted).toBe(false);
    expect((band.fromDeg + band.toDeg) / 2).toBe(AURORA_DEFAULT_LAT_DEG);
    expect(band.toDeg - band.fromDeg).toBe(AURORA_DEFAULT_WIDTH_DEG);
  });

  it('centres a single quoted latitude with the illustrative width', () => {
    const band = auroraBand({ ...realDetails('earth').fields, auroraLatitude: { from: 60, to: null, sourceId: 'x' } })!;
    expect(band).toEqual({ fromDeg: 60 - AURORA_DEFAULT_WIDTH_DEG / 2, toDeg: 60 + AURORA_DEFAULT_WIDTH_DEG / 2, quoted: true });
  });

  it('is null for a body with no aurora sentence (Mercury, Mars)', () => {
    expect(auroraBand(realDetails('mercury').fields)).toBeNull();
    expect(auroraBand(realDetails('mars').fields)).toBeNull();
  });
});

describe('auroraLook', () => {
  it('is green with a red fringe for Earth and pale violet for the giants', () => {
    expect(auroraLook('earth')).toEqual({ core: '#5cff9a', fringe: '#ff5a5a' });
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune']) expect(auroraLook(id).core).toBe('#c9a6ff');
  });
});
