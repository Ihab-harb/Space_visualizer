export interface Sig {
  value: number;
  sigma: number | null;
  ref: string;
}

export interface SatellitePhysical {
  gm: Sig;
  meanRadiusKm: Sig;
  densityGcm3: Sig;
}

const text = (chunk: string) => chunk.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * https://ssd.jpl.nasa.gov/sats/phys_par/ : GM (km^3/s^2), mean radius (km) and mean density (g/cm^3), each with sigma and reference,
 * keyed by NAIF code. Moons with an "n/a" value are left out. The page leaves its cells unclosed, so rows are split on the opening tags.
 */
export function parseSatellitePhysical(html: string): Map<number, SatellitePhysical> {
  const out = new Map<number, SatellitePhysical>();
  for (const row of html.split(/<tr\b[^>]*>/i).slice(1)) {
    const cells = row.split(/<td\b[^>]*>/i).slice(1).map(text);
    if (cells.length !== 12 || !/^\d+$/.test(cells[2]!)) continue;
    // Some small moons are listed with "n/a" (no measured density): they cannot fill all three values, so they are left out.
    if ([3, 6, 9].some((at) => /^n\/a$/i.test(cells[at]!))) continue;
    const sig = (at: number, what: string): Sig => {
      const value = Number(cells[at]);
      if (!cells[at] || !Number.isFinite(value)) throw new Error(`JPL satellite physical parameters: ${cells[1]} has no ${what}`);
      const sigma = cells[at + 1] ? Number(cells[at + 1]) : null;
      if (sigma !== null && !Number.isFinite(sigma)) throw new Error(`JPL satellite physical parameters: ${cells[1]} has a bad sigma for ${what}`);
      return { value, sigma, ref: cells[at + 2]! };
    };
    out.set(Number(cells[2]), { gm: sig(3, 'GM'), meanRadiusKm: sig(6, 'mean radius'), densityGcm3: sig(9, 'density') });
  }
  if (out.size === 0) throw new Error('JPL satellite physical parameters: no satellite rows found');
  return out;
}
