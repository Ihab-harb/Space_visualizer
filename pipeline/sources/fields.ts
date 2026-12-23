import {
  checkQuote, checkSources, degreesIn, isPaper, kmIn, pageFor, radiiIn,
  type CuratedSource,
} from './quotedReference';

/**
 * A sentence for each field fact of a body. An absent key means nothing is stated (the card says so).
 * `magnetopause.from`/`to` are in the quote's own unit; the build turns the upper value into radii.
 */
export interface CuratedFields {
  magnetopause?: { sourceId: string; quote: string; from: number; to?: number; unit: 'radii' | 'km' };
  aurora?: { sourceId: string; quote: string };
  auroraLatitude?: { sourceId: string; quote: string; from: number; to?: number };
  note?: { sourceId: string; quote: string };
}
export interface FieldsFile { sources: CuratedSource[]; bodies: Record<string, CuratedFields> }

const same = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function checkNumbers(
  quote: string, from: number, to: number | undefined, read: (q: string) => number[], unitName: string, where: string, errors: string[],
): void {
  const found = read(quote);
  if (!found.some((v) => same(v, from))) errors.push(`${where}: from ${from} ${unitName} not in quote: "${quote}"`);
  if (to !== undefined) {
    if (!found.some((v) => same(v, to))) errors.push(`${where}: to ${to} ${unitName} not in quote: "${quote}"`);
    if (to < from) errors.push(`${where}: to ${to} is below from ${from}`);
  }
}

export function verifyFields(file: FieldsFile, pages: Map<string, string>): string[] {
  const errors: string[] = [];
  checkSources(file.sources, errors);
  for (const s of file.sources) if (isPaper(s)) errors.push(`source ${s.id}: papers are not allowed for fields`);
  for (const [body, f] of Object.entries(file.bodies)) {
    const quoted = (key: string, q: { sourceId: string; quote: string }): string | null => {
      const where = `${body} ${key}`;
      const page = pageFor(pages, file.sources, q.sourceId, where, errors);
      if (page === null) return null;
      checkQuote(q.quote, page, q.sourceId, where, errors);
      return where;
    };
    if (f.magnetopause) {
      const m = f.magnetopause;
      const where = quoted('magnetopause', m);
      if (where !== null) checkNumbers(m.quote, m.from, m.to, m.unit === 'km' ? kmIn : radiiIn, m.unit, where, errors);
    }
    if (f.aurora) quoted('aurora', f.aurora);
    if (f.auroraLatitude) {
      const a = f.auroraLatitude;
      const where = quoted('auroraLatitude', a);
      if (where !== null) checkNumbers(a.quote, a.from, a.to, degreesIn, 'degrees', where, errors);
    }
    if (f.note) quoted('note', f.note);
  }
  return errors;
}
