import type { Catalog } from '../../core/catalog/catalog';
import type { Body } from '../../core/catalog/schema';
import type { BodyDetails, Mission } from '../../core/details/schema';
import type { ExploreView } from '../../state/exploreStore';
import type { BodyStyle } from '../../state/viewStore';
import { tidyQuote } from '../explore/featureModel';
import { fieldsRows, fieldsSentences } from '../explore/fieldsModel';
import { formatNumber } from '../format';
import { layerLabelText } from '../interiorText';
import type { LiveStats } from '../liveStats';
import { buildNarrative, type NarrativePart } from '../narrative';

export type ChapterId = 'overview' | 'surface' | 'interior' | 'fields' | 'missions';
export const CHAPTER_IDS: readonly ChapterId[] = ['overview', 'surface', 'interior', 'fields', 'missions'];
export const CHAPTER_TITLES: Record<ChapterId, string> = { overview: 'Overview', surface: 'Surface', interior: 'Interior', fields: 'Fields', missions: 'Missions' };

/** A caption part: a text part never holds a digit; a value or quote part carries its source. */
export type CaptionPart = NarrativePart | { kind: 'quote'; text: string; sourceId: string };

/** What Explore shows while a beat is on screen. */
export interface BeatScene {
  view: ExploreView;
  featureId: string | null;
  layerId: string | null;
  missionsOpen: boolean;
  missionId: string | null;
}

export function stagedBeatScene(scene: BeatScene, chapterId: ChapterId, style: BodyStyle): BeatScene {
  return style === 'exhibit' && chapterId === 'overview' ? { ...scene, view: 'studio' } : scene;
}

export interface Beat {
  id: string;
  scene: BeatScene;
  caption: CaptionPart[];
}

export interface Chapter {
  id: ChapterId;
  title: string;
  beats: Beat[];
}

export interface ChapterPos {
  chapterId: ChapterId;
  beatIndex: number;
}

export const CHAPTERS = { minBeatS: 6, maxBeatS: 16, wordsPerS: 3.3, viewLeadS: 1.5, tailS: 1.5, maxLandmarks: 3, maxMissions: 3 } as const;

/** Every live value empty, so the narrative drops its live sentence. */
export const NO_LIVE_STATS: LiveStats = { inRange: true, fromSunKm: null, fromEarthKm: null, fromParentKm: null, lightTimeS: null, phase: null, sourceId: null };

const text = (t: string): CaptionPart => ({ kind: 'text', text: t });
const value = (t: string, sourceId: string): CaptionPart => ({ kind: 'value', text: t, sourceId });
const quote = (t: string, sourceId: string): CaptionPart => ({ kind: 'quote', text: t, sourceId });

/** Tidy the generated punctuation and spacing while keeping cited values and quotations intact. */
export function closeSentence(parts: CaptionPart[]): CaptionPart[] {
  const result = parts.map((part, i) =>
    part.kind === 'text' && part.text === '. ' && parts[i - 1]?.text.endsWith('.') ? text(' ') : part,
  );
  while (result.at(-1)?.kind === 'text') {
    const trimmed = result.at(-1)!.text.trimEnd();
    if (trimmed) {
      result[result.length - 1] = text(trimmed);
      break;
    }
    result.pop();
  }
  return result;
}

const scene = (over: Partial<BeatScene> = {}): BeatScene => ({ view: 'whole', featureId: null, layerId: null, missionsOpen: false, missionId: null, ...over });

/**
 * The overview's lead beat. The narrative when its facts allow a sentence; else the body's own description, quoted; else the
 * cited radius. Every catalogue body has a description or a shape, so it always has an overview (a thin moon included).
 */
const overviewLead = (body: Body, details: BodyDetails, parent: Body | undefined): CaptionPart[] => {
  const narrative = buildNarrative(body, NO_LIVE_STATS, { details, parent });
  if (narrative.some((part) => part.kind !== 'text')) return narrative;
  if (body.description) return [quote(body.description.text, body.description.sourceId)];
  const radius = body.shape.equatorialRadiusKm;
  return [text(`${body.name} has an equatorial radius of `), value(`${formatNumber(radius)} km`, body.shape.sourceId)];
};

const overviewBeats = (body: Body, details: BodyDetails, parent: Body | undefined): Beat[] => {
  const beats: Beat[] = [{ id: 'overview', scene: scene(), caption: overviewLead(body, details, parent) }];
  const d = details.discovery;
  if (d?.kind === 'reported') {
    beats.push({ id: 'overview-discovery', scene: scene(), caption: [quote(d.text, d.sourceId)] });
  } else if (d?.kind === 'discovered') {
    beats.push({
      id: 'overview-discovery',
      scene: scene(),
      caption: [text('Discovered by '), value(d.by, d.sourceId), text(' on '), value(d.date, d.sourceId), text(', '), value(d.method, d.sourceId)],
    });
  }
  return beats;
};

/** At most three landmarks; one whose quote was already used is skipped, and the next one is taken. */
const surfaceBeats = (details: BodyDetails): Beat[] => {
  const used = new Set<string>();
  const beats: Beat[] = [];
  for (const l of details.landmarks) {
    if (beats.length >= CHAPTERS.maxLandmarks) break;
    const q = tidyQuote(l.quote.text);
    if (used.has(q)) continue;
    used.add(q);
    beats.push({ id: `surface-${l.id}`, scene: scene({ featureId: l.id }), caption: [text(`${l.name}. `), quote(q, l.quote.sourceId)] });
  }
  return beats;
};

const interiorBeats = (details: BodyDetails): Beat[] => {
  const layers = details.interior?.layers ?? [];
  if (layers.length === 0) return [];
  const last = layers.length - 1;
  const labels = layers.map((layer, i) => layerLabelText(details.bodyId, layer, i === last));
  const outsideIn: CaptionPart[] = [text('From the outside in: ')];
  labels.forEach((label, i) => {
    if (i > 0) outsideIn.push(text('; '));
    const src = layers[i]!.composition?.sourceId ?? label.stateSourceId ?? label.boundSourceId;
    outsideIn.push(src ? value(label.name, src) : text(label.name));
    if (label.bound && label.boundSourceId) outsideIn.push(text(', '), value(label.bound, label.boundSourceId));
  });
  outsideIn.push(text('.'));
  const core = layers[last]!;
  const coreLabel = labels[last]!;
  let coreCaption: CaptionPart[] = [];
  if (core.composition) coreCaption = [value(core.name, core.composition.sourceId), text('. '), quote(core.composition.text, core.composition.sourceId)];
  else if (coreLabel.bound && coreLabel.boundSourceId) {
    const coreSrc = coreLabel.stateSourceId ?? coreLabel.boundSourceId;
    coreCaption = [value(core.name, coreSrc), text(', '), value(coreLabel.bound, coreLabel.boundSourceId)];
  }
  return [
    { id: 'interior-layers', scene: scene({ view: 'exploded' }), caption: outsideIn },
    { id: 'interior-core', scene: scene({ view: 'section', layerId: core.id }), caption: coreCaption },
  ];
};

const DIPOLE_POLE = 'Dipole pole ';

const fieldsBeats = (details: BodyDetails): Beat[] => {
  let field: CaptionPart[] = [];
  const mag = details.magnetosphere;
  if (mag.kind === 'dipole') {
    const rows = fieldsRows(details);
    let picked = rows.filter((r) => (r.label === 'Tilt' || r.label === 'Magnetopause') && r.sourceId);
    if (picked.length === 0) picked = rows.filter((r) => r.label === 'Dipole strength' && r.sourceId);
    field = picked.flatMap((r, i) => {
      // "Tilt: Dipole pole 80.65° N ..." reads as an 80.65° tilt, so the caption names the pole instead.
      const pole = r.label === 'Tilt' && r.value.startsWith(DIPOLE_POLE) ? r.value.slice(DIPOLE_POLE.length) : null;
      return [...(i > 0 ? [text(' · ')] : []), text(`${pole === null ? r.label : 'Dipole pole'}: `), value(pole ?? r.value, r.sourceId!)];
    });
  } else {
    const lead = fieldsSentences(details).lead;
    if (lead) field = mag.kind === 'none' ? [value(lead.text, lead.sourceId)] : [quote(lead.text, lead.sourceId)];
  }
  const aurora = details.fields.aurora;
  return [
    { id: 'fields-field', scene: scene({ view: 'fields' }), caption: field },
    { id: 'fields-aurora', scene: scene({ view: 'fields' }), caption: aurora ? [quote(aurora.text, aurora.sourceId)] : [] },
  ];
};

const TYPES_OF_NOTE: readonly Mission['type'][] = ['orbiter', 'lander', 'rover', 'probe', 'sample-return'];

/** The missions the chapter tells: the first, the first orbiter-or-lander kind, and the latest; at most three, in date order. */
export function keyMissions(missions: readonly Mission[]): Mission[] {
  const sorted = [...missions].sort((a, b) => (a.launchDate < b.launchDate ? -1 : a.launchDate > b.launchDate ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const picked: Mission[] = [];
  const take = (m: Mission | undefined) => {
    if (m && !picked.includes(m)) picked.push(m);
  };
  take(sorted[0]);
  take(sorted.find((m) => !picked.includes(m) && TYPES_OF_NOTE.includes(m.type)));
  take([...sorted].reverse().find((m) => !picked.includes(m)));
  return picked.slice(0, CHAPTERS.maxMissions).sort((a, b) => sorted.indexOf(a) - sorted.indexOf(b));
}

/** The mission type as shown: the data's hyphen becomes a space ("sample-return" reads "sample return"). */
export const missionTypeText = (type: Mission['type']): string => type.replace(/-/g, ' ');

const missionBeats = (details: BodyDetails): Beat[] =>
  keyMissions(details.missions).map((m) => ({
    id: `missions-${m.id}`,
    scene: scene({ missionsOpen: true, missionId: m.id }),
    caption: [value(m.name, m.sourceId), text(` · ${m.agency} · ${missionTypeText(m.type)} · launched `), value(m.launchDate, m.sourceId)],
  }));

/** The chapters of one body, built only from its cited details. A beat with no cited part is dropped, and a chapter with no beats. */
export function buildChapters(catalog: Catalog, body: Body, details: BodyDetails): Chapter[] {
  const parent = body.parentId ? catalog.bodyById.get(body.parentId) : undefined;
  const raw: Record<ChapterId, Beat[]> = {
    overview: overviewBeats(body, details, parent),
    surface: surfaceBeats(details),
    interior: interiorBeats(details),
    fields: fieldsBeats(details),
    missions: missionBeats(details),
  };
  return CHAPTER_IDS.map((id) => ({
    id,
    title: CHAPTER_TITLES[id],
    beats: raw[id].filter((beat) => beat.caption.some((part) => part.kind !== 'text'))
      .map((beat) => ({ ...beat, caption: closeSentence(beat.caption) })),
  })).filter((chapter) => chapter.beats.length > 0);
}

/** The caption as one string, with quotes in curly marks. */
export function captionText(parts: readonly CaptionPart[]): string {
  return parts.map((p) => (p.kind === 'quote' ? `“${p.text}”` : p.text)).join('');
}

/** How long a beat stays: a lead when the view changes, the reading time, and a tail, clamped. */
export function beatDurationS(beat: Beat, viewChanged: boolean): number {
  const words = captionText(beat.caption).split(/\s+/).filter(Boolean).length;
  const s = (viewChanged ? CHAPTERS.viewLeadS : 0) + words / CHAPTERS.wordsPerS + CHAPTERS.tailS;
  return Math.min(CHAPTERS.maxBeatS, Math.max(CHAPTERS.minBeatS, s));
}

/** True for a value or quote part that should carry its [n]: not when the next cited part has the same source. */
export function showsCite(parts: readonly CaptionPart[], i: number): boolean {
  const part = parts[i];
  if (!part || part.kind === 'text') return false;
  const next = parts.slice(i + 1).find((p) => p.kind !== 'text');
  return !(next && 'sourceId' in next && next.sourceId === part.sourceId);
}

export function beatAt(chapters: readonly Chapter[], pos: ChapterPos): Beat | null {
  return chapters.find((c) => c.id === pos.chapterId)?.beats[pos.beatIndex] ?? null;
}

/** A position that exists: an unknown chapter gives the first chapter, a beat out of range gives beat 0. */
export function normalisePos(chapters: readonly Chapter[], pos: ChapterPos | null): ChapterPos | null {
  if (!pos || chapters.length === 0) return null;
  const chapter = chapters.find((c) => c.id === pos.chapterId);
  if (!chapter) return { chapterId: chapters[0]!.id, beatIndex: 0 };
  const inRange = Number.isInteger(pos.beatIndex) && pos.beatIndex >= 0 && pos.beatIndex < chapter.beats.length;
  return { chapterId: chapter.id, beatIndex: inRange ? pos.beatIndex : 0 };
}

/** The next or previous beat, crossing chapters; null past either end. */
export function stepBeat(chapters: readonly Chapter[], pos: ChapterPos, dir: 1 | -1): ChapterPos | null {
  const ci = chapters.findIndex((c) => c.id === pos.chapterId);
  if (ci < 0) return null;
  const next = pos.beatIndex + dir;
  if (next >= 0 && next < chapters[ci]!.beats.length) return { chapterId: pos.chapterId, beatIndex: next };
  const other = chapters[ci + dir];
  if (!other) return null;
  return { chapterId: other.id, beatIndex: dir === 1 ? 0 : other.beats.length - 1 };
}
