import { describe, expect, it } from 'vitest'
import { hexToOklab, linearToSrgb8, oklabToHex, srgb8ToLinear, srgb8ToOklab } from './oklab'

describe('OKLab conversions', () => {
  it('maps white and black to the neutral endpoints', () => {
    for (const lab of [hexToOklab('#ffffff'), hexToOklab('#000000')]) {
      expect(lab[1]).toBeCloseTo(0, 6)
      expect(lab[2]).toBeCloseTo(0, 6)
    }
    expect(hexToOklab('#ffffff')[0]).toBeCloseTo(1, 6)
    expect(hexToOklab('#000000')[0]).toBeCloseTo(0, 6)
  })

  it('converts sRGB red to the published OKLab value', () => {
    const [lightness, a, b] = srgb8ToOklab(255, 0, 0)
    expect(lightness).toBeCloseTo(0.62795536, 7)
    expect(a).toBeCloseTo(0.22486306, 7)
    expect(b).toBeCloseTo(0.12584630, 7)
  })

  it.each(['#4a4a4a', '#ffd27a', '#e2c48e', '#0080ff'])('round trips %s', (hex) => {
    expect(oklabToHex(hexToOklab(hex))).toBe(hex)
  })

  it('rounds and clamps the sRGB byte and preserves every byte on a round trip', () => {
    expect(linearToSrgb8(-0.1)).toBe(0)
    expect(linearToSrgb8(1.1)).toBe(255)
    expect(linearToSrgb8(0.5)).toBe(188)
    for (let c = 0; c < 256; c++) expect(linearToSrgb8(srgb8ToLinear(c))).toBe(c)
  })
})
