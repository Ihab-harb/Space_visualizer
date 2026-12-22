import { filterCatalog, parseFilters, type BodyFilters } from '../core/catalog/bodyFilters';
import { parseSmallFilter, type SmallFilter } from '../core/catalog/smallBodyFilter';
import { hasGround } from '../camera/navigation';
import { layerIds, useLayers, type LayerId } from './layers';
import type { Catalog } from '../core/catalog/catalog';
import { TIERS, type Tier } from '../core/catalog/schema';
import type { PopulationId } from '../core/populations/schema';
import { parseDateInput } from '../core/time/format';
import { utcToTdb } from '../core/time/timescales';
import { parseQualityMode, type QualityMode } from '../render/quality';
import { CHAPTER_IDS, type ChapterId } from '../ui/chapters/chapterModel';
import { useChapterStore } from './chapterStore';
import { viewForStyle } from './exhibitStage';
import { useExploreStore, type ExploreView } from './exploreStore';
import { openLinkedObject, parsePopulations, usePopulations } from './populationStore';
import { useRenderStore } from './renderStore';
import { useSelectionStore } from './selectionStore';
import { parseSpacecraft, useSpacecraft } from './spacecraftStore';
import { JD_MAX, JD_MIN, RATE_STEPS, useTimeStore } from './timeStore';
import { useViewStore, type BodyStyle, type ViewId } from './viewStore';

export interface UrlOverrides {
  camera?: ViewId;
  latitude?: number;
  longitude?: number;
  hiddenLayers?: LayerId[];
  populations?: PopulationId[];
  /** `craft=all`, or a comma list of ids. */
  craft?: string;
  /** SPK-ID of one population object. */
  object?: number;
  smallFilter?: SmallFilter;
  filters?: BodyFilters;
  style?: BodyStyle;
  jdTdb?: number;
  paused?: boolean;
  rateIndex?: number;
  target?: string;
  distanceKm?: number;
  azDeg?: number;
  azFromSunDeg?: number;
  elDeg?: number;
  tier?: Tier;
  quality?: QualityMode;
  effects?: boolean;
  venusRadar?: boolean;
  explore?: boolean;
  exploreView?: ExploreView;
  featureId?: string;
  chapterId?: ChapterId;
}

export function parseBodyStyle(value: string | null): BodyStyle | undefined {
  return value === 'realistic' || value === 'exhibit' ? value : undefined;
}

export function parseUrlOverrides(search: string): UrlOverrides {
  const p = new URLSearchParams(search);
  const o: UrlOverrides = {};
  const filters = parseFilters(p);
  if (Object.keys(filters).length) o.filters = filters;
  const camera = p.get('cam');
  if (camera === 'orbit' || camera === 'follow' || camera === 'top' || camera === 'ground' || camera === 'fly') o.camera = camera;
  if (p.has('small')) o.smallFilter = parseSmallFilter(p.get('small'));
  if (p.has('hide')) {
    const requested = new Set(p.get('hide')!.split(','));
    o.hiddenLayers = layerIds.filter(id => requested.has(id));
  }
  if (p.has('pop')) o.populations = parsePopulations(p.get('pop'));
  if (p.has('craft')) o.craft = p.get('craft')!;
  if (/^[1-9]\d{6,8}$/.test(p.get('obj') ?? '')) o.object = Number(p.get('obj'));
  const style = parseBodyStyle(p.get('style'));
  if (style) o.style = style;
  const num = (key: string) => {
    const raw = p.get(key);
    if (raw === null || raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  const latitude = num('lat'), longitude = num('lon');
  if (latitude !== undefined && Math.abs(latitude) <= 90) o.latitude = latitude;
  if (longitude !== undefined) o.longitude = longitude;
  const jd = num('jd');
  if (jd !== undefined && jd >= JD_MIN && jd <= JD_MAX) o.jdTdb = jd;
  const date = p.get('date');
  if (date) {
    const parsed = parseDateInput(date);
    if (parsed.ok) o.jdTdb = utcToTdb(parsed.jdUtc);
  }
  if (p.get('pause') === '1') o.paused = true;
  const rate = num('rate');
  if (rate !== undefined && Number.isInteger(rate) && rate >= 0 && rate < RATE_STEPS.length) o.rateIndex = rate;
  const target = p.get('target');
  if (target) o.target = target;
  const dist = num('dist');
  if (dist !== undefined && dist > 0) o.distanceKm = dist;
  const az = num('az');
  if (az !== undefined) o.azDeg = az;
  const azSun = num('azSun');
  if (azSun !== undefined) o.azFromSunDeg = azSun;
  const el = num('el');
  if (el !== undefined) o.elDeg = el;
  const tier = p.get('tier');
  if (tier && (TIERS as readonly string[]).includes(tier)) o.tier = tier as Tier;
  const quality = parseQualityMode(p.get('quality'));
  if (quality) o.quality = quality;
  const fx = p.get('fx');
  if (fx === '0' || fx === '1') o.effects = fx === '1';
  if (p.get('radar') === '1') o.venusRadar = true;
  if (p.get('explore') === '1') o.explore = true;
  const view = p.get('view');
  if (view === 'whole' || view === 'surface') o.exploreView = 'whole';
  else if (view === 'exploded' || view === 'section' || view === 'fields' || view === 'studio') o.exploreView = view;
  const feature = p.get('feature');
  if (feature && /^[a-z0-9-]+$/.test(feature)) o.featureId = feature;
  const chapter = p.get('chapter');
  if (chapter && (CHAPTER_IDS as readonly string[]).includes(chapter)) o.chapterId = chapter as ChapterId;
  return o;
}

export function applyUrlOverrides(o: UrlOverrides, catalog: Catalog): void {
  const filter = o.smallFilter ?? 'all';
  const filters = { ...o.filters };
  if (filters.parent && !catalog.bodyById.has(filters.parent)) delete filters.parent;
  useLayers.getState().setFilters(filters, filter);
  const visible = filterCatalog(catalog, filters, filter, o.jdTdb ?? useTimeStore.getState().jdTdb);
  if (o.target && !visible.bodyById.has(o.target)) {
    o = { ...o, target: undefined, camera: o.camera === 'follow' || o.camera === 'ground' ? 'orbit' : o.camera };
  }
  if (o.latitude !== undefined || o.longitude !== undefined) useViewStore.getState().setSite(o.latitude ?? 0, o.longitude ?? 0);
  if (o.camera && (o.camera !== 'ground' || hasGround(catalog.bodyById.get(o.target ?? '')))) useViewStore.getState().setView(o.camera);
  if (o.hiddenLayers) useLayers.getState().setHidden(o.hiddenLayers);
  if (o.craft !== undefined) useSpacecraft.getState().setShown(parseSpacecraft(o.craft, catalog));
  if (o.populations) usePopulations.getState().setShown(o.populations);
  // A link to a body wins over one to an object. A link that sets the camera keeps it.
  if (o.object !== undefined && !o.target) void openLinkedObject(o.object, o.camera === undefined);
  if (o.style) useViewStore.getState().setStyle(o.style);
  const time = useTimeStore.getState();
  if (o.jdTdb !== undefined) time.setJdTdb(o.jdTdb);
  if (o.paused) time.setPlaying(false);
  if (o.rateIndex !== undefined) time.setRateIndex(o.rateIndex);
  if (o.tier) useViewStore.getState().setTextureTierOverride(o.tier);
  if (o.quality) useRenderStore.getState().setMode(o.quality);
  if (o.venusRadar) useViewStore.getState().setVenusRadar(true);
  if (o.effects !== undefined) useRenderStore.getState().setEffects(o.effects);
  if (o.target && catalog.bodyById.has(o.target)) {
    useSelectionStore.getState().select(o.target);
    useViewStore.getState().requestCameraOverride({
      targetId: o.target,
      ...(o.distanceKm !== undefined ? { distanceKm: o.distanceKm } : {}),
      ...(o.azDeg !== undefined ? { azDeg: o.azDeg } : {}),
      ...(o.azFromSunDeg !== undefined ? { azFromSunDeg: o.azFromSunDeg } : {}),
      ...(o.elDeg !== undefined ? { elDeg: o.elDeg } : {}),
    });
    // A chapter link implies explore=1 and wins over view.
    if (o.explore || o.chapterId) {
      const explore = useExploreStore.getState();
      if (!explore.enter(o.target)) return;
      if (o.exploreView && !o.chapterId) explore.setView(viewForStyle(o.exploreView, useViewStore.getState().style));
      if (o.featureId) explore.selectFeature(o.featureId);
      // The chapter store ends a session unless Explore is already on this body, so open it last.
      if (o.chapterId) useChapterStore.getState().open(o.target, o.chapterId);
    }
  }
}
