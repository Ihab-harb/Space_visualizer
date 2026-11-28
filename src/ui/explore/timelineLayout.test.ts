import { describe, expect, it } from 'vitest';
import type { Mission } from '../../core/details/schema';
import { realDetails } from '../../test/realData';
import { decimalYear, missionTimeline } from './timelineLayout';

const m = (id: string, launchDate: string, over: Partial<Mission> = {}): Mission => ({ id, name: id, agency: 'A', type: 'probe', launchDate, arrivalDate: null, endDate: null, outcome: 'success', sourceId: 's', ...over });

describe('decimalYear', () => {
  it('is the year plus the day of the year (from 0) over 365.25', () => {
    expect(decimalYear('2000-01-01')).toBe(2000);
    expect(Math.abs(decimalYear('1964-11-28') - (1964 + 332 / 365.25))).toBeLessThan(1e-9);
  });
});

describe('missionTimeline', () => {
  it('is null for no missions', () => expect(missionTimeline([], 2026)).toBeNull());

  it('Mars: 1960 to 2030, ticks every 10, ten rows in launch order, Perseverance open to now', () => {
    const t = missionTimeline(realDetails('mars').missions, 2026)!;
    expect(t.fromYear).toBe(1960);
    expect(t.toYear).toBe(2030);
    expect(t.ticks.map((x) => x.year)).toEqual([1960, 1970, 1980, 1990, 2000, 2010, 2020, 2030]);
    expect(t.ticks[0]!.at).toBe(0);
    expect(t.ticks.at(-1)!.at).toBe(1);
    expect(t.rows).toHaveLength(10);
    expect(t.rows[0]!.mission.id).toBe('mariner-4');
    const launches = t.rows.map((r) => r.start);
    expect([...launches].sort((a, b) => a - b)).toEqual(launches);
    const perseverance = t.rows.find((r) => r.mission.id === 'perseverance')!;
    expect(perseverance.mission.outcome).toBe('ongoing');
    expect(perseverance.open).toBe(true);
    expect(perseverance.end).toBeCloseTo((2026 - 1960) / 70, 12);
    expect(perseverance.arrival).not.toBeNull();
    expect(t.rows.find((r) => r.mission.id === 'spirit')!.open).toBe(false);
  });

  it('the Moon: 1950 to 2030 (80 years) keeps ticks every 10', () => {
    const t = missionTimeline(realDetails('moon').missions, 2026)!;
    expect([t.fromYear, t.toYear]).toEqual([1950, 2030]);
    expect(t.ticks.map((x) => x.year)).toEqual([1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2030]);
  });

  it('a span over 80 years has ticks every 20', () => {
    const t = missionTimeline([m('a', '1905-03-01'), m('b', '2020-01-01')], 2026)!;
    expect([t.fromYear, t.toYear]).toEqual([1900, 2020]);
    expect(t.ticks.map((x) => x.year)).toEqual([1900, 1920, 1940, 1960, 1980, 2000, 2020]);
  });

  it('is at least ten years wide, and a missing end falls back to arrival, then launch', () => {
    const t = missionTimeline([m('a', '1971-05-01'), m('b', '1972-01-01', { arrivalDate: '1972-06-01' })], 2026)!;
    expect([t.fromYear, t.toYear]).toEqual([1970, 1980]);
    expect(t.rows[0]!.end).toBe(t.rows[0]!.start);
    expect(t.rows[1]!.end).toBe(t.rows[1]!.arrival);
    expect(t.rows.every((r) => !r.open)).toBe(true);
  });

  it('an ongoing mission with an end date is not open', () => {
    const t = missionTimeline([m('a', '2000-01-01', { outcome: 'ongoing', endDate: '2005-01-01' })], 2026)!;
    expect(t.rows[0]!.open).toBe(false);
    expect(t.toYear).toBe(2010);
  });
});
