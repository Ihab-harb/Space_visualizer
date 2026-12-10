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

const GROUPS = [
  { key: 'gm', what: 'GM', test: (h: string) => /^GM\b/i.test(h) && /km3\/s2/i.test(h.replace(/\s/g, '')) },
  { key: 'radius', what: 'mean radius (km)', test: (h: string) => /^Mean Radius\b/i.test(h) && /\(km\)/i.test(h) },
  { key: 'density', what: 'mean density (g/cm3)', test: (h: string) => /^Mean Density\b/i.test(h) && /g\/cm3/i.test(h.replace(/\s/g, '')) },
] as const;

/** Reads the header (first row of <thead>) and returns the first cell index of each group. Throws if a group or its unit is missing. */
function groupColumns(html: string): Record<(typeof GROUPS)[number]['key'], number> {
  const head = /<thead\b[\s\S]*?<\/thead>/i.exec(html)?.[0] ?? '';
  const firstRow = head.split(/<tr\b[^>]*>/i)[1] ?? '';
  const ths = [...firstRow.matchAll(/<th\b([^>]*)>([\s\S]*?)<\/th>/gi)];
  let col = 0;
  const found: Partial<Record<string, number>> = {};
  for (const [, attrs, inner] of ths) {
    const span = Number(/colspan="(\d+)"/i.exec(attrs!)?.[1] ?? 1);
    const label = text(inner!);
    for (const g of GROUPS) if (g.test(label)) found[g.key] = col;
    col += span;
  }
  for (const g of GROUPS) {
    if (found[g.key] === undefined) throw new Error(`JPL satellite physical parameters: the ${g.what} column is missing from the header`);
  }
  return found as Record<(typeof GROUPS)[number]['key'], number>;
}

/**
 * https://ssd.jpl.nasa.gov/sats/phys_par/ : GM (km^3/s^2), mean radius (km) and mean density (g/cm^3), each with sigma and reference,
 * keyed by NAIF code. Columns are found from the header. The page leaves its cells unclosed, so rows are split on the opening tags.
 * A data row with the wrong cell count throws; only a row with "n/a" in a needed value is left out.
 */
export function parseSatellitePhysical(html: string): Map<number, SatellitePhysical> {
  const cols = groupColumns(html);
  const out = new Map<number, SatellitePhysical>();
  for (const row of html.split(/<tr\b[^>]*>/i).slice(1)) {
    if (!/<td\b[^>]*class="text-left"/i.test(row)) continue;
    const cells = row.split(/<td\b[^>]*>/i).slice(1).map(text);
    const label = `${cells[1] ?? '?'} (${cells[2] ?? '?'})`;
    if (cells.length !== 12) throw new Error(`JPL satellite physical parameters: row ${label} has ${cells.length} cells, expected 12`);
    if (!/^\d+$/.test(cells[2]!)) throw new Error(`JPL satellite physical parameters: row ${label} has no NAIF code`);
    // Some small moons are listed with "n/a" (no measured value): they cannot fill all three values, so they are left out.
    if ([cols.gm, cols.radius, cols.density].some((at) => /^n\/a$/i.test(cells[at]!))) continue;
    const sig = (at: number, what: string): Sig => {
      const value = Number(cells[at]);
      if (!cells[at] || !Number.isFinite(value)) throw new Error(`JPL satellite physical parameters: ${label} has no ${what}`);
      const sigma = cells[at + 1] ? Number(cells[at + 1]) : null;
      if (sigma !== null && !Number.isFinite(sigma)) throw new Error(`JPL satellite physical parameters: ${label} has a bad sigma for ${what}`);
      return { value, sigma, ref: cells[at + 2]! };
    };
    out.set(Number(cells[2]), { gm: sig(cols.gm, 'GM'), meanRadiusKm: sig(cols.radius, 'mean radius'), densityGcm3: sig(cols.density, 'density') });
  }
  if (out.size === 0) throw new Error('JPL satellite physical parameters: no satellite rows found');
  return out;
}
