import { describe, expect, it } from 'vitest';
import type { BodyDetails, Mission } from '../../core/details/schema';
import type { Body } from '../../core/catalog/schema';
import { makeEllipseMoon } from '../../test/fixtures';
import { makeMarsDetails } from '../../test/detailsFixtures';
import { realCatalog, realDetails } from '../../test/realData';
import { citationModel } from '../citations';
import {
  CHAPTERS, CHAPTER_IDS, CHAPTER_TITLES, beatAt, beatDurationS, buildChapters, captionText, closeSentence, keyMissions, missionTypeText, normalisePos, showsCite, stagedBeatScene, stepBeat,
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
  it.each(['makemake', 'haumea'])('quotes the discovery account for %s without filling in missing details', (id) => {
    const d = realDetails(id).discovery;
    if (d?.kind !== 'reported') throw new Error('Expected the original discovery account');
    const overview = chapter(chaptersOf(id), 'overview');
    expect(overview.beats[1]?.caption).toEqual([{ kind: 'quote', text: d.text, sourceId: d.sourceId }]);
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

describe('interior captions cite the layer names', () => {
  it('cites a layer that has a composition source, and the core name shares its quote mark', () => {
    const details = realDetails('earth');
    const layers = details.interior!.layers;
    const first = layers[0]!;
    const interior = chapter(chaptersOf('earth'), 'interior');
    const name = interior.beats[0]!.caption.find((p) => p.kind === 'value' && p.text === first.name);
    expect(name).toBeDefined();
    const core = layers[layers.length - 1]!;
    expect(core.composition).toBeTruthy();
    const coreCaption = interior.beats[1]!.caption;
    expect(coreCaption[0]).toEqual({ kind: 'value', text: core.name, sourceId: core.composition!.sourceId });
    expect(coreCaption.map((_, i) => showsCite(coreCaption, i))).toEqual([false, false, true]);
  });
  it('cites by composition first, then state, then bound; a fixture layer gets its composition source', () => {
    const base = realDetails('earth');
    const layer = { ...base.interior!.layers[0]!, composition: { text: 'Rock.', sourceId: 'fixture-src' } };
    const details = { ...base, interior: { ...base.interior!, layers: [layer, ...base.interior!.layers.slice(1)] } } as BodyDetails;
    const chapters = buildChapters(catalog, catalog.bodyById.get('earth')!, details);
    const cap = chapter(chapters, 'interior').beats[0]!.caption;
    expect(cap).toContainEqual({ kind: 'value', text: layer.name, sourceId: 'fixture-src' });
  });
  it('drops a beat whose caption has no cited part', () => {
    const base = realDetails('earth');
    const bare = { ...base, discovery: undefined, landmarks: [], interior: undefined, missions: [], magnetosphere: { kind: 'unknown' }, fields: {} } as unknown as BodyDetails;
    const chapters = buildChapters(catalog, catalog.bodyById.get('earth')!, bare);
    for (const c of chapters) for (const b of c.beats) expect(b.caption.some((p) => p.kind !== 'text')).toBe(true);
  });
});

describe('Earth Fields caption', () => {
  it('names the dipole pole rather than a tilt', () => {
    const fields = chapter(chaptersOf('earth'), 'fields');
    const text = captionText(fields.beats[0]!.caption);
    expect(text).toContain('Dipole pole: ');
    expect(text).not.toContain('Tilt: Dipole pole');
    expect(text).not.toMatch(/Dipole pole Dipole/);
  });
});

describe('Surface landmark quotes', () => {
  it('Venus does not play the same quote twice in a row', () => {
    const surface = chapter(chaptersOf('venus'), 'surface');
    const quotes = surface.beats.map((b) => b.caption.find((p) => p.kind === 'quote')!.text);
    expect(new Set(quotes).size).toBe(quotes.length);
    expect(surface.beats.length).toBeLessThanOrEqual(3);
  });
  it('skips a repeated quote and takes the next landmark, at most three beats', () => {
    const base = realDetails('mars');
    const l = base.landmarks[0]!;
    const mk = (id: string, text: string) => ({ ...l, id, name: id, quote: { ...l.quote, text } });
    const details = { ...base, landmarks: [mk('a', 'Same.'), mk('b', 'Same.'), mk('c', 'Other.'), mk('d', 'Third.'), mk('e', 'Fourth.')] } as BodyDetails;
    const surface = chapter(buildChapters(catalog, catalog.bodyById.get('mars')!, details), 'surface');
    expect(surface.beats.map((b) => b.id)).toEqual(['surface-a', 'surface-c', 'surface-d']);
  });
});

describe('Missions caption', () => {
  it('shows "sample return" with a space', () => {
    const missions = chapter(chaptersOf('moon'), 'missions');
    const all = missions.beats.map((b) => captionText(b.caption)).join(' | ');
    expect(all).not.toContain('sample-return');
    expect(missionTypeText('sample-return')).toBe('sample return');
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
  it('keeps a single period at a sentence boundary and drops empty trailing text', () => {
    const quote: CaptionPart = { kind: 'quote', text: 'x', sourceId: 's' };
    const parts: CaptionPart[] = [{ kind: 'text', text: 'St.' }, { kind: 'text', text: '. ' }, quote, { kind: 'text', text: ' ' }];
    expect(closeSentence(parts)).toEqual([parts[0], { kind: 'text', text: ' ' }, quote]);
  });
  for (const { id } of catalog.bodies) {
    it.each(['realistic', 'exhibit'] as const)(`holds for ${id} in %s`, style => {
      const body = catalog.bodyById.get(id)!;
      const details = realDetails(id);
      const { numbers } = citationModel(catalog, body, details);
      const chapters = buildChapters(catalog, body, details);
      expect(chapters.length).toBeGreaterThan(0);
      for (const c of chapters) {
        expect(c.beats.length).toBeGreaterThan(0);
        for (const b of c.beats) {
          const scene = stagedBeatScene(b.scene, c.id, style);
          if (c.id === 'overview' && style === 'exhibit') expect(scene).toEqual({ ...b.scene, view: 'studio' });
          else expect(scene).toBe(b.scene);
          expect(b.caption.at(-1)?.text).not.toMatch(/\s$/);
          expect(captionText(b.caption)).not.toContain('. .');
          expect(b.caption.length, `${id}/${b.id} empty`).toBeGreaterThan(0);
          expect(b.caption.some((p) => p.kind !== 'text'), `${id}/${b.id} has no cited part`).toBe(true);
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

describe('a thin moon still gets a chapter', () => {
  const base = makeEllipseMoon('deimos', 'mars');
  const thinDetails: BodyDetails = {
    ...makeMarsDetails(), bodyId: 'deimos', interior: null, atmosphere: null, magnetosphere: { kind: 'unstated' },
    missions: [], discovery: null, features: null, landmarks: [], featureTypes: {},
  };
  const moon = (over: Partial<Body>): Body => ({ ...base, name: 'Deimos', facts: {}, description: null, ...over });
  const REAL = 'nasa-science-mars-facts';
  const chaptersFor = (b: Body) => buildChapters(catalog, b, thinDetails);

  it('tells the overview from the orbit facts and has no chapter for a missing section', () => {
    const b = moon({ facts: { orbitalPeriodDays: { value: 1.26244, sourceId: 'nssdca-mars-fact-sheet' }, meanDistanceFromParentKm: { value: 23459, sourceId: 'nssdca-mars-fact-sheet' } } });
    const chapters = chaptersFor(b);
    expect(ids(chapters)).toEqual(['overview']);
    expect(captionText(chapters[0]!.beats[0]!.caption)).toMatch(/^Deimos orbits Mars every /);
  });

  it('falls back to the description when there is no cited fact to build a sentence from', () => {
    const chapters = chaptersFor(moon({ description: { text: 'Deimos is the smaller moon.', sourceId: REAL } }));
    expect(ids(chapters)).toEqual(['overview']);
    expect(chapters[0]!.beats[0]!.caption).toEqual([{ kind: 'quote', text: 'Deimos is the smaller moon.', sourceId: REAL }]);
  });

  it('falls back to the cited radius when there is neither', () => {
    const chapters = chaptersFor(moon({}));
    expect(ids(chapters)).toEqual(['overview']);
    const caption = chapters[0]!.beats[0]!.caption;
    expect(caption.some((p) => p.kind === 'value' && p.sourceId === base.shape.sourceId)).toBe(true);
    for (const p of caption) if (p.kind === 'text') expect(p.text).not.toMatch(/\d/);
  });
});

describe('Deimos, a thin real moon', () => {
  const chapters = chaptersOf('deimos');
  it('has an overview and a Surface chapter from its landmarks, and none for the interior it lacks', () => {
    expect(chapters.length).toBeGreaterThanOrEqual(1);
    expect(ids(chapters)[0]).toBe('overview');
    expect(ids(chapters)).toContain('surface');
    expect(ids(chapters)).not.toContain('interior');
  });
  it('cites every caption part that is not plain text, and has no empty beat', () => {
    for (const c of chapters) {
      for (const beat of c.beats) {
        expect(beat.caption.some((p) => p.kind !== 'text')).toBe(true);
        for (const p of beat.caption) if (p.kind !== 'text') expect(catalog.sources.has(p.sourceId)).toBe(true);
      }
    }
  });
});
