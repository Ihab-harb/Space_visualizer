import type { Source } from '../../src/core/catalog/schema';

export interface SourceSpec {
  id: string;
  title: string;
  publisher: string;
  url: string;
  license: string;
}

const NASA_PUBLIC_DOMAIN = 'NASA public domain (NASA media usage guidelines)';
const JPL_CONTENT = 'NASA/JPL public web content (JPL Image Use Policy, https://www.jpl.nasa.gov/jpl-image-use-policy)';

export function sbdbSpec(command: string): SourceSpec {
  const designation = /^(\d+);$/.exec(command)?.[1];
  if (!designation) throw new Error(`Expected a numbered small-body command, got ${command}`);
  return {
    id: `jpl-sbdb-${designation}`,
    title: `Small-Body Database orbit for object ${designation}`,
    publisher: 'NASA/JPL Solar System Dynamics',
    url: `https://ssd-api.jpl.nasa.gov/sbdb.api?des=${designation}`,
    license: JPL_CONTENT,
  };
}

export function smallBodySpec(des: string): SourceSpec {
  if (!/^\d+P?$/.test(des)) throw new Error('Invalid curated designation');
  return {
    id: `jpl-sbdb-${des.toLowerCase()}`,
    title: `Small-Body Database orbit and physical data for ${des}`,
    publisher: 'NASA/JPL Solar System Dynamics',
    url: `https://ssd-api.jpl.nasa.gov/sbdb.api?des=${des}&full-prec=true&phys-par=true`,
    license: JPL_CONTENT,
  };
}

export const SOURCE_SPECS = {
  jplAstroParameters: {
    id: 'jpl-astro-parameters',
    title: 'Astrodynamic Parameters (Newtonian constant of gravitation)',
    publisher: 'NASA/JPL Solar System Dynamics',
    url: 'https://ssd.jpl.nasa.gov/astro_par.html',
    license: JPL_CONTENT,
  },
  jplApproxPos: {
    id: 'jpl-approx-pos',
    title: 'Approximate Positions of the Planets (E. M. Standish and J. G. Williams)',
    publisher: 'NASA/JPL Solar System Dynamics',
    url: 'https://ssd.jpl.nasa.gov/planets/approx_pos.html',
    license: JPL_CONTENT,
  },
  jplHorizons: {
    id: 'jpl-horizons',
    title: 'Horizons System reference vectors (system barycentres, ecliptic J2000)',
    publisher: 'NASA/JPL Solar System Dynamics',
    url: 'https://ssd.jpl.nasa.gov/horizons/',
    license: JPL_CONTENT,
  },
  nssdcaPlanets: {
    id: 'nssdca-planetary-fact-sheet',
    title: 'Planetary Fact Sheet - Metric (D. R. Williams)',
    publisher: 'NASA Goddard Space Flight Center, NSSDCA',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/',
    license: NASA_PUBLIC_DOMAIN,
  },
  nssdcaSun: {
    id: 'nssdca-sun-fact-sheet',
    title: 'Sun Fact Sheet (D. R. Williams)',
    publisher: 'NASA Goddard Space Flight Center, NSSDCA',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
    license: NASA_PUBLIC_DOMAIN,
  },
  naifPck: {
    id: 'naif-pck00011',
    title: 'PCK00011 planetary constants kernel (IAU WGCCRE 2015 report values)',
    publisher: 'NASA/JPL Navigation and Ancillary Information Facility (NAIF)',
    url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc',
    license: NASA_PUBLIC_DOMAIN,
  },
  naifGm: {
    id: 'naif-gm-de440',
    title: 'gm_de440.tpc gravitational parameters (DE440 GM values)',
    publisher: 'NASA/JPL Navigation and Ancillary Information Facility (NAIF)',
    url: 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc',
    license: NASA_PUBLIC_DOMAIN,
  },
  sbdbQuery: {
    id: 'jpl-sbdb-query',
    title: 'Small-Body Database Query: orbital elements by orbit class',
    publisher: 'NASA/JPL Solar System Dynamics',
    url: 'https://ssd-api.jpl.nasa.gov/sbdb_query.api',
    license: JPL_CONTENT,
  },
  jplSatPhys: {
    id: 'jpl-sats-phys',
    title: 'Planetary Satellite Physical Parameters',
    publisher: 'NASA/JPL Solar System Dynamics',
    url: 'https://ssd.jpl.nasa.gov/sats/phys_par/',
    license: JPL_CONTENT,
  },
} satisfies Record<string, SourceSpec>;

export function nasaScienceSpec(bodyId: string, name: string, url: string): SourceSpec {
  return { id: `nasa-science-${bodyId}`, title: `${name} - NASA Science`, publisher: 'NASA', url, license: NASA_PUBLIC_DOMAIN };
}

export function planetSheetUrl(id: string): string {
  return `https://nssdc.gsfc.nasa.gov/planetary/factsheet/${id}fact.html`;
}

export function planetSheetSpec(id: string, name: string): SourceSpec {
  return {
    id: `nssdca-${id}-fact-sheet`,
    title: `${name} Fact Sheet (D. R. Williams)`,
    publisher: 'NASA Goddard Space Flight Center, NSSDCA',
    url: planetSheetUrl(id),
    license: NASA_PUBLIC_DOMAIN,
  };
}

/** The NSSDCA page that holds each planet's satellite table. Mars shares its planet sheet. */
export const SATELLITE_SHEETS = {
  mars: 'marsfact.html',
  jupiter: 'joviansatfact.html',
  saturn: 'saturniansatfact.html',
  neptune: 'neptuniansatfact.html',
} as const;
export type SatelliteSheetId = keyof typeof SATELLITE_SHEETS;

export function satelliteSheetUrl(id: SatelliteSheetId): string {
  return `https://nssdc.gsfc.nasa.gov/planetary/factsheet/${SATELLITE_SHEETS[id]}`;
}

const SATELLITE_SHEET_NAMES = {
  jupiter: { adjective: 'jovian', title: 'Jovian' },
  saturn: { adjective: 'saturnian', title: 'Saturnian' },
  neptune: { adjective: 'neptunian', title: 'Neptunian' },
} as const;

/** Mars reuses the planet sheet's source (one page, one source). The others get a satellite fact sheet source. The id comes from the table, not from `title`. */
export function satelliteSheetSpec(id: SatelliteSheetId, title: string): SourceSpec {
  if (id === 'mars') return planetSheetSpec('mars', title);
  const names = SATELLITE_SHEET_NAMES[id];
  return {
    id: `nssdca-${names.adjective}-satellite-fact-sheet`,
    title: `${names.title} Satellite Fact Sheet (D. R. Williams)`,
    publisher: 'NASA Goddard Space Flight Center, NSSDCA',
    url: satelliteSheetUrl(id),
    license: NASA_PUBLIC_DOMAIN,
  };
}

export function toSource(spec: SourceSpec, retrievedAt: string): Source {
  return { ...spec, retrievedAt };
}
