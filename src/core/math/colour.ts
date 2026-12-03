/** Decode a channel from 8-bit sRGB to linear RGB in [0, 1]. */
export function srgb8ToLinear(c: number): number {
  const channel = c / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function hexToLinear(hex: string): [number, number, number] {
  const rgb = Number.parseInt(hex.slice(1), 16);
  return [srgb8ToLinear(rgb >> 16), srgb8ToLinear((rgb >> 8) & 255), srgb8ToLinear(rgb & 255)];
}
