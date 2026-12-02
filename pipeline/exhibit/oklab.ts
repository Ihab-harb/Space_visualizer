// sRGB transfer functions and Björn Ottosson's OKLab matrices.
// https://www.w3.org/TR/css-color-4/#predefined-sRGB
// https://bottosson.github.io/posts/oklab/
export function srgb8ToLinear(c: number): number {
  const channel = c / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

export function linearToSrgb8(c: number): number {
  const channel = Math.max(0, Math.min(1, c))
  const srgb = channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055
  return Math.round(255 * srgb)
}

export function srgb8ToOklab(r: number, g: number, b: number): [number, number, number] {
  const red = srgb8ToLinear(r)
  const green = srgb8ToLinear(g)
  const blue = srgb8ToLinear(b)
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ]
}

export function oklabToHex([lightness, a, b]: readonly [number, number, number]): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ]
  return '#' + channels.map((channel) => linearToSrgb8(channel).toString(16).padStart(2, '0')).join('')
}

export function hexToOklab(hex: string): [number, number, number] {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Invalid sRGB hex colour: ${hex}`)
  const rgb = Number.parseInt(hex.slice(1), 16)
  return srgb8ToOklab(rgb >> 16, (rgb >> 8) & 255, rgb & 255)
}
