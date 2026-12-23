import type { Mission } from '../../core/details/schema';

/** An ISO date (YYYY-MM-DD) as a decimal year: the year plus the day of the year (from 0) over 365.25. */
export function decimalYear(iso: string): number {
  const year = Number(iso.slice(0, 4));
  const day = (Date.UTC(year, Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) - Date.UTC(year, 0, 1)) / 86_400_000;
  return year + day / 365.25;
}

/** One mission's bar. All positions are fractions 0–1 along the axis. */
export interface TimelineRow {
  mission: Mission;
  start: number;
  arrival: number | null;
  end: number;
  /** Still operating with no end date: the bar runs to the present and is drawn open-ended. */
  open: boolean;
}

export interface TimelineLayout {
  fromYear: number;
  toYear: number;
  ticks: Array<{ year: number; at: number }>;
  rows: TimelineRow[];
}

/** The missions laid along a time axis in whole decades (spec §7). Null when there are none. `nowYear` is where open missions end. */
export function missionTimeline(missions: readonly Mission[], nowYear: number): TimelineLayout | null {
  if (missions.length === 0) return null;
  const sorted = [...missions].sort((a, b) => decimalYear(a.launchDate) - decimalYear(b.launchDate));
  const isOpen = (m: Mission) => m.outcome === 'ongoing' && !m.endDate;
  const endOf = (m: Mission) => (isOpen(m) ? nowYear : decimalYear(m.endDate ?? m.arrivalDate ?? m.launchDate));
  const fromYear = Math.floor(Math.min(...sorted.map((m) => decimalYear(m.launchDate))) / 10) * 10;
  const latest = Math.max(...sorted.flatMap((m) => [decimalYear(m.launchDate), m.arrivalDate ? decimalYear(m.arrivalDate) : -Infinity, endOf(m)]));
  const toYear = Math.max(Math.ceil(latest / 10) * 10, fromYear + 10);
  const span = toYear - fromYear;
  const at = (year: number) => (year - fromYear) / span;
  const step = span > 80 ? 20 : 10;
  const ticks: TimelineLayout['ticks'] = [];
  for (let year = fromYear; year <= toYear; year += step) ticks.push({ year, at: at(year) });
  return {
    fromYear,
    toYear,
    ticks,
    rows: sorted.map((m) => ({ mission: m, start: at(decimalYear(m.launchDate)), arrival: m.arrivalDate ? at(decimalYear(m.arrivalDate)) : null, end: at(endOf(m)), open: isOpen(m) })),
  };
}
