import type { Body, Imagery, TextureRef } from '../core/catalog/schema';
import type { ExhibitEntry } from '../state/exhibitStore';
import type { BodyStyle } from '../state/viewStore';
import { EARTHSHINE, ECLIPSE_TINT, NEPTUNE_NORTH_NOTE, receivesEarthshine } from '../scene/materials/illustrative';

export interface ImageryLine {
  label: string;
  sourceId: string;
  derivation?: string;
  illustrative: boolean;
}

const LAYERS: Array<[Exclude<keyof Imagery, 'rings'>, string]> = [
  ['color', 'Surface'],
  ['normal', 'Relief'],
  ['night', 'Night lights'],
  ['clouds', 'Clouds'],
  ['specular', 'Water mask'],
  ['radar', 'Radar (Magellan)'],
];

const line = (label: string, ref: TextureRef): ImageryLine => ({
  label,
  sourceId: ref.sourceId,
  ...(ref.derivation ? { derivation: ref.derivation } : {}),
  illustrative: ref.illustrative === true,
});

export function imageryLines(body: Body): ImageryLine[] {
  const imagery = body.imagery;
  if (!imagery) return [];
  const lines = LAYERS.flatMap(([key, label]) => {
    const ref = imagery[key];
    return ref ? [line(label, ref)] : [];
  });
  if (imagery.rings) lines.push(line('Rings', imagery.rings.texture));
  return lines;
}

/** True when the Magellan radar mosaic is what is on screen (the scene uses the same condition). */
export function radarShown(body: Body, venusRadar: boolean, style: BodyStyle = 'realistic'): boolean {
  return style === 'realistic' && body.render.shader === 'venus' && venusRadar && !!body.imagery?.radar;
}

export interface ExhibitLine {
  label: 'Stylized relief' | 'Stylized colours';
  sourceId: string | null;
  derivation: string;
  illustrative: boolean;
}

export function exhibitLines(body: Body): ExhibitLine[] {
  const ref = body.exhibit;
  if (!ref) return [];
  const lines: ExhibitLine[] = [];
  if (ref.elevation) lines.push({ label: 'Stylized relief', ...ref.elevation, illustrative: false });
  lines.push({ label: 'Stylized colours', ...ref.colour, illustrative: ref.colour.sourceId === null });
  return lines;
}

type ExhibitListState = 'lines' | 'loading' | 'none';

export function exhibitListState(body: Body, style: BodyStyle, entry?: ExhibitEntry): ExhibitListState {
  if (!body.exhibit) return 'none';
  if (style === 'realistic' || entry?.status === 'ready') return 'lines';
  return !entry || entry.status === 'loading' ? 'loading' : 'none';
}

export const EXHIBIT_PLACEHOLDER = {
  loading: 'Loading the stylized model. Showing a one-colour placeholder.',
  none: 'Showing a one-colour placeholder.',
} as const;

/** Notes for what is on screen: the radar view replaces the cloud deck and the atmosphere shell. `parent` is the body's parent, if any. */
export function illustrativeNotes(body: Body, { venusRadar = false, parent, style = 'realistic', modelState = 'lines' }: {
  venusRadar?: boolean; parent?: Body; style?: BodyStyle; modelState?: ExhibitListState;
} = {}): string[] {
  if (radarShown(body, venusRadar, style)) return ['Radar view: Magellan radar backscatter of the surface under the clouds — brightness is radar roughness, not visible light.'];
  const notes: string[] = [];
  if (style === 'exhibit') {
    if (body.exhibit?.illustrative && !body.exhibit.colour.sourceId && body.exhibit.noData) {
      notes.push('Exhibit style: an illustrative model.');
    } else {
      notes.push('Exhibit style: a stylized model built from official data. No value is read from it.');
    }
    if (modelState === 'lines' && body.exhibit?.noData) notes.push(body.exhibit.noData);
    if (body.render.shader === 'sun') notes.push(modelState === 'lines' ? 'The solar granules and corona are illustrative.' : 'The solar corona is illustrative.');
  } else {
    if (body.render.shader === 'sun') notes.push('Illustrative surface: granulation, limb darkening and corona are artistic, not imagery.');
    else if (body.render.shader === 'venus') notes.push('Illustrative cloud deck: there is no official true-colour global map of Venus.');
    else if ((body.category === 'moon' || body.orbit.type === 'table') && !body.imagery?.color) notes.push(`No official global map of ${body.name} is available here. The body is drawn in a plain colour.`);
    else if (!body.imagery?.color) notes.push('Illustrative colour — no official surface map.');
    if (body.id === 'neptune' && body.imagery?.color) notes.push(NEPTUNE_NORTH_NOTE);
    if (body.render.bandFlow) notes.push('Cloud-band motion is illustrative.');
    if (body.render.shader === 'earth' && body.imagery?.clouds) notes.push('Cloud drift is illustrative.');
    if (body.render.shader === 'earth' && body.imagery?.night) notes.push('Night-light tint is illustrative.');
  }
  if (body.orbit.type === 'table' && body.orbit.smallBody) {
    notes.push('The model uses a sphere based on the published diameter. Its shape and colour are illustrative.');
    if (body.category === 'comet') notes.push('Only the nucleus is shown. The coma and tail are omitted.');
  }
  if (body.id === 'haumea') notes.push('Haumea is elongated. This model uses a sphere and omits its ring.');
  if (body.render.atmosphere && body.render.atmosphere !== 'earth' && (style === 'realistic' || body.render.shader !== 'venus')) {
    notes.push('Atmosphere tint is illustrative.');
  }
  if (style === 'realistic' && receivesEarthshine(body)) notes.push(EARTHSHINE.note);
  if (parent?.render.atmosphere === 'earth') notes.push(ECLIPSE_TINT.note);
  return notes;
}
