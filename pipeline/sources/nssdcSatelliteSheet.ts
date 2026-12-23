import { cellText, decodeEntities, parseHtml, type HTMLElement } from '../lib/html';
import { foldText } from '../../src/core/details/featureId';

export interface SatelliteRow {
  name: string;
  massKg: number | null;
  radiusText: string | null;
  radiiKm: [number, number, number] | null;
  densityKgM3: number | null;
  albedo: number | string | null;
  semiMajorAxisKm: number | null;
  orbitalPeriodDays: number | null;
  retrograde: boolean;
  rotation: { kind: 'synchronous' } | { kind: 'days'; days: number } | null;
  inclinationDeg: number | null;
  eccentricity: number | null;
}

/** The footnote the satellite sheets give for the "S" in the rotation column. */
export const SATELLITE_SYNC_NOTE = 'S indicates synchronous rotation - the rotation period is the same as the orbital period';

/** Returns the footnote, after checking the page really carries it. Throws if the page does not. */
export function readSatelliteSyncNote(html: string): string {
  const flat = decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ');
  if (!flat.includes(SATELLITE_SYNC_NOTE)) throw new Error(`NSSDCA satellite sheet: the footnote "${SATELLITE_SYNC_NOTE}" is missing`);
  return SATELLITE_SYNC_NOTE;
}

const NUMBER = /^-?\d[\d,]*\.?\d*$/;

function num(text: string): number | null {
  const t = text.trim();
  return NUMBER.test(t) ? Number(t.replace(/,/g, '')) : null;
}

/** A header's visible text: line breaks become spaces, tags go, superscripts stay as plain digits. */
function headerText(th: HTMLElement): string {
  return decodeEntities(th.innerHTML.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

/** The power of ten in a header such as "Mass (10<sup>20</sup> kg)". Throws if the header has no digit exponent. */
function headerScale(th: HTMLElement): number {
  const m = /10\s*<sup>\s*(-?\d+)\s*<\/sup>/i.exec(th.innerHTML);
  if (!m) throw new Error(`NSSDCA satellite sheet: unknown unit "${headerText(th)}"`);
  return 10 ** Number(m[1]);
}

function newRow(name: string): SatelliteRow {
  return {
    name, massKg: null, radiusText: null, radiiKm: null, densityKgM3: null, albedo: null, semiMajorAxisKm: null,
    orbitalPeriodDays: null, retrograde: false, rotation: null, inclinationDeg: null, eccentricity: null,
  };
}

/** "Io (I)" -> "Io"; "Metis (XVI, S/1979 J3)" -> "Metis". The Roman numeral suffix and the designation are dropped. */
function rowName(label: string): string {
  return label.replace(/\s*\(.*$/, '').trim();
}

function radiusFields(raw: string): Pick<SatelliteRow, 'radiusText' | 'radiiKm'> {
  const text = raw.replace(/(?<=\d),(?=\d)/g, '').trim();
  if (!text) return { radiusText: null, radiiKm: null };
  const parts = text.split(/\s*x\s*/i);
  const nums = parts.map(num);
  const radiiKm = parts.length === 3 && nums.every((n) => n !== null) ? (nums as [number, number, number]) : null;
  return { radiusText: text, radiiKm };
}

function albedoField(raw: string): number | string | null {
  const t = raw.trim();
  if (!t) return null;
  return num(t) ?? t;
}

function periodFields(raw: string): { days: number | null; retrograde: boolean } {
  const m = /^(-?\d[\d,]*\.?\d*)\s*(R?)$/.exec(raw.trim());
  return m ? { days: Number(m[1]!.replace(/,/g, '')), retrograde: m[2] === 'R' } : { days: null, retrograde: false };
}

function rotationField(raw: string): SatelliteRow['rotation'] {
  const t = raw.trim();
  if (t === 'S') return { kind: 'synchronous' };
  const days = num(t);
  return days === null ? null : { kind: 'days', days };
}

function tableByCaption(root: HTMLElement, caption: RegExp): HTMLElement | null {
  return root.querySelectorAll('table').find((t) => {
    const c = t.querySelector('caption');
    return c ? caption.test(cellText(c)) : false;
  }) ?? null;
}

/** The three-line orbit rows of every satellite: a name header, then data cells. Section rows have no usable cells and are skipped. */
function dataRows(table: HTMLElement): { name: string; cells: string[] }[] {
  const out: { name: string; cells: string[] }[] = [];
  for (const tr of table.querySelectorAll('tr')) {
    const ths = tr.querySelectorAll('th');
    const tds = tr.querySelectorAll('td');
    if (ths.length !== 1 || tds.length === 0) continue;
    const cells = tds.map(cellText);
    if (tds.some((td) => td.getAttribute('colspan'))) continue;
    const name = rowName(cellText(ths[0]!));
    if (name) out.push({ name, cells });
  }
  return out;
}

/**
 * A Jovian, Saturnian or Neptunian satellite fact sheet: the bulk table and the orbital table, merged by folded name.
 * Scales come from the column headers, never from a constant (an unknown header throws).
 */
export function parseSatelliteSheet(html: string): Map<string, SatelliteRow> {
  const root = parseHtml(html);
  const bulk = tableByCaption(root, /bulk/i);
  const orbital = tableByCaption(root, /orbital/i);
  if (!bulk || !orbital) throw new Error('NSSDCA satellite sheet: bulk or orbital table not found');
  const out = new Map<string, SatelliteRow>();
  const rowFor = (name: string) => {
    const key = foldText(name);
    let row = out.get(key);
    if (!row) { row = newRow(name); out.set(key, row); }
    return row;
  };

  const massTh = bulk.querySelectorAll('th').find((th) => /^Mass\b/i.test(headerText(th)));
  if (!massTh) throw new Error('NSSDCA satellite sheet: no Mass column');
  const massScale = headerScale(massTh);
  for (const { name, cells } of dataRows(bulk)) {
    const row = rowFor(name);
    const mass = num(cells[0] ?? '');
    row.massKg = mass === null ? null : Number((mass * massScale).toPrecision(12));
    Object.assign(row, radiusFields(cells[1] ?? ''));
    row.densityKgM3 = num(cells[2] ?? '');
    row.albedo = albedoField(cells[3] ?? '');
  }

  // The semi-major axis in thousands of km; the next column (in planet radii) has no "km".
  const axisTh = orbital.querySelectorAll('th').find((th) => /<sup>[^<]*<\/sup>\s*km/i.test(th.innerHTML));
  if (!axisTh) throw new Error('NSSDCA satellite sheet: unknown unit "Semi-major axis (no km column)"');
  const axisScale = headerScale(axisTh);
  for (const { name, cells } of dataRows(orbital)) {
    const row = rowFor(name);
    const a = num(cells[0] ?? '');
    row.semiMajorAxisKm = a === null ? null : Math.round(a * axisScale * 1e6) / 1e6;
    const period = periodFields(cells[2] ?? '');
    row.orbitalPeriodDays = period.days;
    row.retrograde = period.retrograde;
    row.rotation = rotationField(cells[3] ?? '');
    row.inclinationDeg = num(cells[4] ?? '');
    row.eccentricity = num(cells[5] ?? '');
  }
  return out;
}

/** The "Satellites of Mars" table on the Mars fact sheet (rows are quantities, columns are the moons). */
export function parseMarsSatellites(html: string): Map<string, SatelliteRow> {
  const root = parseHtml(html);
  const table = root.querySelectorAll('table').find((t) => t.querySelectorAll('th').some((th) => /^Subplanetary axis radius/i.test(cellText(th))));
  if (!table) throw new Error('NSSDCA satellite sheet: "Satellites of Mars" table not found');
  const rows = table.querySelectorAll('tr');
  const names = rows[0]!.querySelectorAll('th').map(cellText);
  const out = new Map<string, SatelliteRow>();
  for (const name of names) out.set(foldText(name), newRow(name));
  const byLabel = (re: RegExp) => {
    for (const tr of rows) {
      const th = tr.querySelector('th');
      if (th && re.test(headerText(th))) return { th, cells: tr.querySelectorAll('td').map(cellText) };
    }
    throw new Error(`NSSDCA satellite sheet: Mars row ${re} not found`);
  };
  const each = (re: RegExp, set: (row: SatelliteRow, text: string) => void) =>
    byLabel(re).cells.forEach((text, i) => { const row = out.get(foldText(names[i] ?? '')); if (row) set(row, text); });

  const axis = byLabel(/^Semimajor axis/i);
  if (!/\(km\)/.test(headerText(axis.th))) throw new Error(`NSSDCA satellite sheet: unknown unit "${headerText(axis.th)}"`);
  each(/^Semimajor axis/i, (r, t) => { r.semiMajorAxisKm = num(t); });
  each(/^Sidereal orbit period/i, (r, t) => { r.orbitalPeriodDays = num(t); });
  each(/^Sidereal rotation period/i, (r, t) => { r.rotation = rotationField(t); });
  each(/^Orbital inclination/i, (r, t) => { r.inclinationDeg = num(t); });
  each(/^Orbital eccentricity/i, (r, t) => { r.eccentricity = num(t); });
  const radii: Record<string, (number | null)[]> = {};
  for (const [key, re] of [['a', /^Subplanetary axis radius/i], ['b', /^Along-orbit axis radius/i], ['c', /^Polar axis radius/i]] as const) {
    byLabel(re).cells.forEach((t, i) => { (radii[foldText(names[i] ?? '')] ??= [null, null, null])['abc'.indexOf(key)] = num(t); });
  }
  for (const [key, row] of out) {
    const r = radii[key];
    if (r && r.every((n) => n !== null)) {
      row.radiiKm = r as [number, number, number];
      row.radiusText = (r as number[]).map((n) => n.toFixed(1)).join(' x ');
    }
  }
  const massScale = headerScale(byLabel(/^Mass\b/i).th);
  each(/^Mass\b/i, (r, t) => { const m = num(t); r.massKg = m === null ? null : Number((m * massScale).toPrecision(12)); });
  each(/^Mean density/i, (r, t) => { r.densityKgM3 = num(t); });
  each(/^Geometric albedo/i, (r, t) => { r.albedo = albedoField(t); });
  return out;
}
