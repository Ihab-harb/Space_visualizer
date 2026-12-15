import type { FeatureItem, Features } from '../../src/core/details/schema';
import { featureId } from '../../src/core/details/featureId';
import type { SourceSpec } from './registry';

export const GAZETTEER_TARGETS = {
  mercury: 'MERCURY', venus: 'VENUS', mars: 'MARS', moon: 'MOON',
  phobos: 'PHOBOS', deimos: 'DEIMOS', io: 'IO', europa: 'EUROPA', ganymede: 'GANYMEDE', callisto: 'CALLISTO',
  pluto: 'PLUTO', charon: 'CHARON', ceres: 'CERES', vesta: 'VESTA',
  mimas: 'MIMAS', enceladus: 'ENCELADUS', titan: 'TITAN', iapetus: 'IAPETUS', triton: 'TRITON',
} as const;
export type GazetteerTarget = (typeof GAZETTEER_TARGETS)[keyof typeof GAZETTEER_TARGETS];

export function gazetteerUrl(target: GazetteerTarget): string {
  return `https://asc-planetarynames-data.s3.us-west-2.amazonaws.com/${target}_nomenclature_center_pts.zip`;
}

/** The Gazetteer's web page for a target, which the citation links to (the zip above is only what the pipeline fetches). */
export function gazetteerPageUrl(target: GazetteerTarget): string {
  return `https://planetarynames.wr.usgs.gov/Page/${target}/target`;
}

export function gazetteerSpec(bodyId: keyof typeof GAZETTEER_TARGETS, name: string): SourceSpec {
  return {
    id: `usgs-gazetteer-${bodyId}`,
    title: `${name} nomenclature (feature centre points), Gazetteer of Planetary Nomenclature`,
    publisher: 'USGS Astrogeology Science Center / IAU Working Group for Planetary System Nomenclature',
    url: gazetteerPageUrl(GAZETTEER_TARGETS[bodyId]),
    license: 'Public domain (USGS)',
  };
}

type Row = Record<string, string>;

const isApproved = (r: Row) => (r.approval ?? '').startsWith('Adopted');
const decimals = (s: string | undefined) => (String(Number(s)).split('.')[1] ?? '').length;

/**
 * One row per Gazetteer feature (one `link`). The dbf can list a feature twice, as two revisions of its geometry that the
 * feature page shows side by side, so neither is singled out there. The row whose diameter is given to more decimals is the
 * more exact measurement and is kept; on a tie the first row stays. Rows without a link are never merged.
 */
export function dedupeRows(rows: Row[]): Row[] {
  const byLink = new Map<string, number>();
  const out: Row[] = [];
  for (const r of rows) {
    const link = (r.link ?? '').trim();
    const at = link ? byLink.get(link) : undefined;
    if (at === undefined) {
      if (link) byLink.set(link, out.length);
      out.push(r);
    } else if (decimals(r.diameter) > decimals(out[at]!.diameter)) {
      out[at] = r;
    }
  }
  return out;
}

/** Rounds to `places` decimals; the division gives the nearest double to the decimal, so no float noise is left. */
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** Longitudes are east-positive in [0, 360); the Gazetteer writes 360 (or a negative west longitude) for some features. */
const wrapLon = (lon: number) => round(((lon % 360) + 360) % 360, 4) % 360;

function toItem(r: Row, target: string): FeatureItem {
  const name = (r.clean_name || r.name || '').trim();
  const lat = Number(r.center_lat);
  const lon = Number(r.center_lon);
  if (!r.center_lat?.trim() || !r.center_lon?.trim() || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error(`Gazetteer ${target}: feature "${name}" has no position`);
  }
  const year = /^\d{4}/.exec(r.approvaldt ?? '');
  const approvedYear = year ? Number(year[0]) : 0;
  return {
    id: '',
    name,
    type: (r.type ?? '').split(',')[0].trim(),
    latDeg: round(lat, 4),
    lonDegE: wrapLon(lon),
    diameterKm: round(Number(r.diameter) || 0, 3),
    origin: (r.origin ?? '').trim(),
    // A year of "0000" is the Gazetteer's blank, not the year 0.
    approvedYear: approvedYear > 0 ? approvedYear : null,
  };
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** A positioned feature: `diameterKm` is null where the Gazetteer gives none (a point feature). */
export type PositionedFeature = Omit<FeatureItem, 'diameterKm'> & { diameterKm: number | null };

/**
 * Every approved, deduped feature with a position, largest first, each with its id (`positioned`), and the sized ones among
 * them for the ranked list (`items`). Ties on diameter are broken by name, type, latitude and longitude, so the order (and
 * with it the ids) never depends on the file's row order. Two features that share a name get `-<type>`; a name with nothing
 * to make an id from becomes `feature`. Features with no diameter sort last, so they never change a sized feature's id.
 */
function allFeatures(rows: Row[], target: string): { approvedCount: number; positioned: PositionedFeature[]; items: FeatureItem[] } {
  const approved = dedupeRows(rows.filter(isApproved));
  const sorted = approved
    .map((r) => toItem(r, target))
    .sort((a, b) => b.diameterKm - a.diameterKm || compareText(a.name, b.name) || compareText(a.type, b.type) || a.latDeg - b.latDeg || a.lonDegE - b.lonDegE);
  const used = new Set<string>();
  for (const it of sorted) {
    const base = featureId(it.name) || 'feature';
    let id = base;
    if (used.has(id)) id = `${base}-${featureId(it.type) || 'feature'}`;
    for (let n = 2; used.has(id); n++) id = `${base}-${featureId(it.type) || 'feature'}-${n}`;
    used.add(id);
    it.id = id;
  }
  const positioned = sorted.map((i): PositionedFeature => (i.diameterKm > 0 ? i : { ...i, diameterKm: null }));
  return { approvedCount: approved.length, positioned, items: sorted.filter((i) => i.diameterKm > 0) };
}

export function selectFeatures(rows: Row[], sourceId: string, limit = 200, target = 'target'): Features {
  const { approvedCount, items: all } = allFeatures(rows, target);
  const items = all.slice(0, limit);
  return {
    totalApproved: { value: approvedCount, sourceId },
    thresholdKm: items.length ? items[items.length - 1].diameterKm : 0,
    sourceId,
    items,
  };
}

/** A feature by exact, case-sensitive name, whatever its size, even none (the 200 cut and the size rule do not apply). */
export function findFeature(rows: Row[], name: string, target = 'target'): PositionedFeature | null {
  return allFeatures(rows, target).positioned.find((i) => i.name === name) ?? null;
}
