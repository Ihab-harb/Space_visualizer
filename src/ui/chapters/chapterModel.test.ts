import { describe, expect, it } from 'vitest';
import type { Mission } from '../../core/details/schema';
import { realCatalog, realDetails } from '../../test/realData';
import { citationModel } from '../citations';
import {
  CHAPTERS, CHAPTER_IDS, CHAPTER_TITLES, beatAt, beatDurationS, buildChapters, captionText, keyMissions, normalisePos, showsCite, stepBeat,
  type Beat, type CaptionPart, type Chapter,
} from './chapterModel';

const catalog = realCatalog();
const chaptersOf = (id: string): Chapter[] => buildChapters(catalog, catalog.bodyById.get(id)!, realDetails(id));
const ids = (chapters: Chapter[]) => chapters.map((c) => c.id);
const chapter = (chapters: Chapter[], id: string) => chapters.find((c) => c.id === id)!;

describe('constants', () => {
  it('has the five chapters in order with their titles', () => {
    expect(CHAPTER_IDS).toEqual(['overview', 'surface', 'interior', 'fields', 'missions']);
    expect(CHAPTER_TITLES).toEqual({ overview: 'Overview', surface: 'Surface', interior: 'Interior', fields: 'Fields', missions: 'Missions' });
    expect(CHAPTERS.maxLandmarks).toBe(3);
  });
});

describe('buildChapters', () => {
  it('builds the chapters a body has data for', () => {
    expect(ids(chaptersOf('mars'))).toEqual(['overview', 'surface', 'interior', 'fields', 'missions']);
    expect(ids(chaptersOf('jupiter'))).toEqual(['overview', 'interior', 'fields', 'missions']);
  });
  it('adds a discovery beat to the overview', () => {
    const overview = chapter(chaptersOf('uranus'), 'overview');
    expect(overview.beats).toHaveLength(2);
    expect(overview.beats[1]!.id).toBe('overview-discovery');
    const d = realDetails('uranus').discovery;
    if (d?.kind !== 'discovered') throw new Error('fixture');
    expect(overview.beats[1]!.caption).toEqual([
      { kind: 'text', text: 'Discovered by ' }, { kind: 'value', text: d.by, sourceId: d.sourceId },
      { kind: 'text', text: ' on ' }, { kind: 'value', text: d.date, sourceId: d.sourceId },
      { kind: 'text', text: ', ' }, { kind: 'value', text: d.method, sourceId: d.sourceId },
    ]);
  });
  it('counts the Fields beats: no aurora on Mars, aurora on Earth', () => {
    expect(chapter(chaptersOf('mars'), 'fields').beats).toHaveLength(1);
    expect(chapter(chaptersOf('earth'), 'fields').beats).toHaveLength(2);
  });
  it('builds the Mars Surface beats from the landmarks', () => {
    const surface = chapter(chaptersOf('mars'), 'surface');
    const lm = realDetails('mars').landmarks;
    expect(surface.beats).toHaveLength(3);
    expect(surface.beats[0]!.id).toBe(`surface-${lm[0]!.id}`);
    expect(surface.beats[0]!.scene).toEqual({ view: 'whole', featureId: lm[0]!.id, layerId: null, missionsOpen: false, missionId: null });
    expect(surface.beats[0]!.caption[0]).toEqual({ kind: 'text', text: `${lm[0]!.name}. ` });
    expect(surface.beats[0]!.caption[1]!.kind).toBe('quote');
  });
  it('builds the Earth Interior beats', () => {
    const interior = chapter(chaptersOf('earth'), 'interior');
    const layers = realDetails('earth').interior!.layers;
    expect(interior.beats[0]!.scene.view).toBe('exploded');
    expect(captionText(interior.beats[0]!.caption)).toContain('Crust');
    expect(captionText(interior.beats[0]!.caption)).toContain('Inner core');
    expect(interior.beats[1]!.scene.view).toBe('section');
    expect(interior.beats[1]!.scene.layerId).toBe(layers[layers.length - 1]!.id);
  });
  it('states the Venus lack of a field as a value, not a quote', () => {
    const fields = chapter(chaptersOf('venus'), 'fields');
    const mag = realDetails('venus').magnetosphere;
    if (mag.kind !== 'none') throw new Error('fixture');
    expect(fields.beats[0]!.caption).toEqual([{ kind: 'value', text: 'No global magnetic field', sourceId: mag.sourceId }]);
  });
  it('builds Mission beats with a scene that opens the panel', () => {
    const missions = chapter(chaptersOf('mars'), 'missions');
    expect(missions.beats.length).toBeLessThanOrEqual(3);
    expect(missions.beats[0]!.id).toMatch(/^missions-/);
    expect(missions.beats[0]!.scene).toMatchObject({ view: 'whole', missionsOpen: true });
    expect(missions.beats[0]!.scene.missionId).not.toBeNull();
  });
});

describe('keyMissions', () => {
  const m = (name: string, type: Mission['type'], launchDate: string): Mission => ({ id: name.toLowerCase(), name, agency: 'A', type, launchDate, arrivalDate: null, endDate: null, outcome: 'success', sourceId: 's' });
  it('picks the first, an orbiter-or-lander, and the latest', () => {
    expect(keyMissions(realDetails('mars').missions).map((x) => x.name)).toEqual(['Mariner 4', 'Mariner 9', 'Perseverance (Mars 2020)']);
    expect(keyMissions(realDetails('uranus').missions).map((x) => x.name)).toEqual(['Voyager 2']);
  });
  it('breaks date ties by name', () => {
    const list = [m('Zed', 'flyby', '2000-01-01'), m('Beta', 'orbiter', '2000-01-01'), m('Alpha', 'orbiter', '2000-01-01')];
    expect(keyMissions(list).map((x) => x.name)).toEqual(['Alpha', 'Beta', 'Zed']);
  });
});

describe('the caption rule over every committed details file', () => {
  for (const id of ['earth', 'jupiter', 'mars', 'mercury', 'moon', 'neptune', 'saturn', 'sun', 'uranus', 'venus']) {
    it(`holds for ${id}`, () => {
      const body = catalog.bodyById.get(id)!;
      const details = realDetails(id);
      const { numbers } = citationModel(catalog, body, details);
      const chapters = buildChapters(catalog, body, details);
      expect(chapters.length).toBeGreaterThan(0);
      for (const c of chapters) {
        expect(c.beats.length).toBeGreaterThan(0);
        for (const b of c.beats) {
          expect(b.caption.length, `${id}/${b.id} empty`).toBeGreaterThan(0);
          for (const p of b.caption) {
            if (p.kind === 'text') expect(p.text, `${id}/${b.id}`).not.toMatch(/\d/);
            else expect(numbers.has(p.sourceId), `${id}/${b.id} source ${p.sourceId}`).toBe(true);
          }
        }
      }
    });
  }
});

describe('showsCite', () => {
  const val = (sourceId: string): CaptionPart => ({ kind: 'value', text: 'x', sourceId });
  const txt: CaptionPart = { kind: 'text', text: ', ' };
  it('puts one mark after the last of a run from the same source', () => {
    const a = [val('a'), txt, val('a')];
    expect(a.map((_, i) => showsCite(a, i))).toEqual([false, false, true]);
    const b = [val('a'), val('b')];
    expect(b.map((_, i) => showsCite(b, i))).toEqual([true, true]);
  });
});

describe('beatDurationS', () => {
  const beat = (words: number): Beat => ({ id: 'b', scene: { view: 'whole', featureId: null, layerId: null, missionsOpen: false, missionId: null }, caption: [{ kind: 'text', text: Array(words).fill('w').join(' ') }] });
  it('adds the lead and tail and clamps to 6-16 seconds', () => {
    expect(beatDurationS(beat(10), false)).toBe(Math.max(6, 10 / 3.3 + 1.5));
    expect(beatDurationS(beat(60), true)).toBe(16);
    expect(Math.abs(beatDurationS(beat(20), true) - (1.5 + 20 / 3.3 + 1.5))).toBeLessThan(1e-9);
  });
});

describe('positions', () => {
  const mars = chaptersOf('mars');
  const jupiter = chaptersOf('jupiter');
  it('steps across chapters and stops at the ends', () => {
    const last = chapter(mars, 'overview').beats.length - 1;
    expect(stepBeat(mars, { chapterId: 'overview', beatIndex: last }, 1)).toEqual({ chapterId: 'surface', beatIndex: 0 });
    const surfaceLast = chapter(mars, 'surface').beats.length - 1;
    expect(stepBeat(mars, { chapterId: 'surface', beatIndex: 0 }, -1)).toEqual({ chapterId: 'overview', beatIndex: last });
    expect(stepBeat(mars, { chapterId: 'interior', beatIndex: 0 }, -1)).toEqual({ chapterId: 'surface', beatIndex: surfaceLast });
    const end = mars[mars.length - 1]!;
    expect(stepBeat(mars, { chapterId: end.id, beatIndex: end.beats.length - 1 }, 1)).toBeNull();
    expect(stepBeat(mars, { chapterId: 'overview', beatIndex: 0 }, -1)).toBeNull();
  });
  it('normalises an unknown chapter, an out-of-range beat and no chapters', () => {
    expect(normalisePos(jupiter, { chapterId: 'surface', beatIndex: 2 })).toEqual({ chapterId: 'overview', beatIndex: 0 });
    expect(normalisePos(jupiter, { chapterId: 'interior', beatIndex: 99 })).toEqual({ chapterId: 'interior', beatIndex: 0 });
    expect(normalisePos(jupiter, null)).toBeNull();
    expect(normalisePos([], { chapterId: 'surface', beatIndex: 2 })).toBeNull();
  });
  it('finds the beat at a position', () => {
    expect(beatAt(mars, { chapterId: 'overview', beatIndex: 0 })?.id).toBe('overview');
    expect(beatAt(mars, { chapterId: 'overview', beatIndex: 99 })).toBeNull();
    expect(beatAt(jupiter, { chapterId: 'surface', beatIndex: 0 })).toBeNull();
  });
});
