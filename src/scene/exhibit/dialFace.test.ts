import { describe, expect, it, vi } from 'vitest';
import { dateDial, drawDialFace, isoDateUtc, reliefDial } from './dialFace';
import { stageFraming, standParts, standTop } from './standParts';

describe('display stand', () => {
  it('fits the cradle and the pedestal below the lower of the body and the lowest drawn layer', () => {
    expect(standTop(-0.4)).toBeCloseTo(-1.12, 12);
    expect(stageFraming('lab', { bottom: -1, top: 1 }).bottom).toBeCloseTo(-1.67, 12);
    expect(stageFraming('exploded', { bottom: -1.4, top: 2 })).toEqual({ bottom: expect.closeTo(-2.07, 12), top: 2 });
    const normal = { bottom: -1, top: 1 };
    for (const stage of [null, 'studio', 'fields'] as const) expect(stageFraming(stage, normal)).toBe(normal);
    const { pedestal, cradle, dialSlots } = standParts();
    expect(Math.max(...pedestal.map(([r]) => r))).toBe(0.85);
    expect(cradle.radius).toBe(0.62);
    expect(dialSlots.map(slot => Math.sign(slot.angleRad))).toEqual([-1, 1]);
  });
  it('shows the UTC day and indicates time elapsed since January 1', () => {
    expect(isoDateUtc(2461317.5)).toBe('2026-10-03');
    expect(dateDial(2461318)).toMatchObject({ title: 'DATE', value: '2026-10-04' });
    expect(dateDial(2461318).needle).toBeCloseTo(276.5 / 365.25, 3);
  });
  it('caps the relief needle while displaying the exact factor', () => {
    expect(reliefDial(4)).toEqual({ title: 'RELIEF', value: '×4', needle: 0.1 });
    expect(reliefDial(52)).toEqual({ title: 'RELIEF', value: '×52', needle: 1 });
    expect(reliefDial(null)).toEqual({ title: 'RELIEF', value: 'none', needle: 0 });
  });
  it('prints a dial’s title and value to the canvas', () => {
    const fillText = vi.fn();
    const ctx = { save: vi.fn(), restore: vi.fn(), scale: vi.fn(), beginPath: vi.fn(), fillRect: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillText };
    drawDialFace(ctx as unknown as CanvasRenderingContext2D, reliefDial(16), 256);
    expect(fillText.mock.calls.map(([label]) => label)).toEqual(['RELIEF', '×16']);
  });
});
