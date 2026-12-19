import { groupOf, type PopulationGroup, type PopulationIndex } from './schema';

/** What JPL's Small-Body Database says about one object. Numbers JPL does not give are null. */
export interface ObjectDetails {
  /** JPL's number for the object. 20,000,000 plus the number for a numbered asteroid. */
  spkid: number;
  /** "588 Achilles (A906 DN)", "(2025 OT908)", "1P/Halley". */
  fullName: string;
  orbitClass: string;
  absoluteMagnitude: number | null;
  diameterKm: number | null;
  /** The orbit's uncertainty, 0 (best) to 9. JPL gives none to most long-period comets. */
  conditionCode: number | null;
  /** Days spanned by the observations behind the orbit. */
  arcDays: number | null;
  /** JPL's potentially hazardous asteroid flag. */
  hazardous: boolean;
}

/** The orbit classes of https://ssd-api.jpl.nasa.gov/doc/sbdb_filter.html, in the singular. */
const CLASSES: Record<string, string> = {
  IEO: 'Atira asteroid', ATE: 'Aten asteroid', APO: 'Apollo asteroid', AMO: 'Amor asteroid',
  MCA: 'Mars-crossing asteroid', IMB: 'Inner main-belt asteroid', MBA: 'Main-belt asteroid', OMB: 'Outer main-belt asteroid',
  TJN: 'Jupiter trojan', CEN: 'Centaur', TNO: 'Trans-Neptunian object',
  ETc: 'Encke-type comet', JFc: 'Jupiter-family comet', JFC: 'Jupiter-family comet', CTc: 'Chiron-type comet',
  HTC: 'Halley-type comet', COM: 'Comet', HYP: 'Comet',
};
export const orbitClassName = (code: string): string => CLASSES[code] ?? 'Small body';

const COLUMNS = 8;

/** One line of names.txt. `text` keeps JPL's own digits. */
export function formatDetails(d: Omit<ObjectDetails, 'absoluteMagnitude' | 'diameterKm'> & { text: { absoluteMagnitude: string | null; diameterKm: string | null } }): string {
  const line = [d.spkid, d.fullName, d.orbitClass, d.text.absoluteMagnitude, d.text.diameterKm, d.conditionCode, d.arcDays, d.hazardous ? 'Y' : null];
  if (line.some(v => typeof v === 'string' && /[\t\r\n]/.test(v))) throw new Error(`Object ${d.spkid} has a tab or a line break`);
  return line.map(v => v ?? '').join('\t');
}

export function parseDetails(line: string): ObjectDetails {
  const c = line.split('\t');
  if (c.length !== COLUMNS) throw new Error(`Names line has ${c.length} columns: ${line}`);
  const number = (text: string) => (text === '' ? null : Number(text));
  return {
    spkid: Number(c[0]), fullName: c[1]!, orbitClass: c[2]!, absoluteMagnitude: number(c[3]!), diameterKm: number(c[4]!),
    conditionCode: number(c[5]!), arcDays: number(c[6]!), hazardous: c[7] === 'Y',
  };
}

/** The name people use: "588 Achilles" for "588 Achilles (A906 DN)", "2025 OT908" for "(2025 OT908)". */
export function shortName(fullName: string): string {
  const bare = /^\(([^()]+)\)$/.exec(fullName);
  if (bare) return bare[1]!;
  const named = /^(\d+ [^()]+) \([^()]+\)$/.exec(fullName);
  return named ? named[1]! : fullName;
}

/** The names file split into lines. Each line is read only when its object is asked for. */
export interface ObjectNames {
  lines: readonly string[];
  /** Lower-case full names for the search. */
  folded: readonly string[];
}

export function readNames(text: string, count: number): ObjectNames {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  if (lines.length !== count) throw new Error(`Names file holds ${lines.length} objects, expected ${count}`);
  return { lines, folded: lines.map(line => line.split('\t', 2)[1]!.toLowerCase()) };
}

export function findSpkId({ lines }: ObjectNames, spkid: number): number | null {
  const n = lines.findIndex(line => line.startsWith(`${spkid}\t`));
  return n < 0 ? null : n;
}

export interface ObjectMatch { object: number; name: string; group: PopulationGroup }

/** Lower is better; null is no match. A number typed alone means that asteroid or comet first. */
function rank(name: string, query: string): number | null {
  const at = name.indexOf(query);
  if (at < 0) return null;
  const before = name[at - 1], after = name[at + query.length];
  const wordStart = before === undefined || !/[a-z0-9]/.test(before);
  const wordEnd = after === undefined || !/[a-z0-9]/.test(after);
  if (at === 0) return /^\d+[a-z]?$/.test(query) && wordEnd ? 0 : wordEnd ? 2 : 3;
  if (!wordStart) return 5;
  return wordEnd ? 1 : 4;
}

/** The best matches by name, designation or number. The first object wins a tie: JPL's lower number, so the better known one. */
export function searchObjects(index: PopulationIndex, { lines, folded }: ObjectNames, text: string, limit = 12): ObjectMatch[] {
  const query = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (query.length < 2) return [];
  const best: number[][] = [[], [], [], [], [], []];
  folded.forEach((name, object) => {
    const r = rank(name, query);
    if (r !== null && best[r]!.length < limit) best[r]!.push(object);
  });
  const matches = best.flat().slice(0, limit).map(object => ({
    object, name: shortName(lines[object]!.split('\t', 2)[1]!), group: groupOf(index, object),
  }));
  // The list shows one block per group, the group of the best match first.
  const order = matches.map(m => m.group);
  return matches.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}
