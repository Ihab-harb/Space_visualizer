import type { Render } from '../../src/core/catalog/schema';
import type { SatelliteSheetId } from '../sources/registry';

export interface MoonSpec {
  id: string;
  name: string;
  parentId: 'mars' | 'jupiter' | 'saturn' | 'neptune';
  naifId: number;
  /** NAIF id of the system barycentre the parent's table represents (4 Mars, 5 Jupiter, 6 Saturn, 8 Neptune). */
  systemNaifId: 4 | 5 | 6 | 8;
  /** The NSSDCA page that holds the moon's row, and the row's name on it. The pipeline maps a moon to its row through this table, not a branch. */
  sheet: SatelliteSheetId;
  sheetRow: string;
  /** Fallback display colour, illustrative only; official imagery replaces it where a moon has a map. */
  color: string;
  render: Render;
}

const ROCKY: Render = { shader: 'rocky', atmosphere: null, lommelSeeliger: 1, normalStrength: 0, bandFlow: false };

/** The eleven major moons of the catalogue, in spec §3 order. */
export const MOON_SPECS: readonly MoonSpec[] = [
  { id: 'phobos', name: 'Phobos', parentId: 'mars', naifId: 401, systemNaifId: 4, sheet: 'mars', sheetRow: 'Phobos', color: '#8c8379', render: ROCKY },
  { id: 'deimos', name: 'Deimos', parentId: 'mars', naifId: 402, systemNaifId: 4, sheet: 'mars', sheetRow: 'Deimos', color: '#a09688', render: ROCKY },
  { id: 'io', name: 'Io', parentId: 'jupiter', naifId: 501, systemNaifId: 5, sheet: 'jupiter', sheetRow: 'Io', color: '#d8c35a', render: ROCKY },
  { id: 'europa', name: 'Europa', parentId: 'jupiter', naifId: 502, systemNaifId: 5, sheet: 'jupiter', sheetRow: 'Europa', color: '#cdbfa8', render: ROCKY },
  { id: 'ganymede', name: 'Ganymede', parentId: 'jupiter', naifId: 503, systemNaifId: 5, sheet: 'jupiter', sheetRow: 'Ganymede', color: '#8f877b', render: ROCKY },
  { id: 'callisto', name: 'Callisto', parentId: 'jupiter', naifId: 504, systemNaifId: 5, sheet: 'jupiter', sheetRow: 'Callisto', color: '#6b625a', render: ROCKY },
  { id: 'mimas', name: 'Mimas', parentId: 'saturn', naifId: 601, systemNaifId: 6, sheet: 'saturn', sheetRow: 'Mimas', color: '#b4b1ad', render: ROCKY },
  { id: 'enceladus', name: 'Enceladus', parentId: 'saturn', naifId: 602, systemNaifId: 6, sheet: 'saturn', sheetRow: 'Enceladus', color: '#eeeeee', render: ROCKY },
  { id: 'titan', name: 'Titan', parentId: 'saturn', naifId: 606, systemNaifId: 6, sheet: 'saturn', sheetRow: 'Titan', color: '#c9a45c', render: ROCKY },
  { id: 'iapetus', name: 'Iapetus', parentId: 'saturn', naifId: 608, systemNaifId: 6, sheet: 'saturn', sheetRow: 'Iapetus', color: '#9b948b', render: ROCKY },
  { id: 'triton', name: 'Triton', parentId: 'neptune', naifId: 801, systemNaifId: 8, sheet: 'neptune', sheetRow: 'Triton', color: '#cfc4be', render: ROCKY },
];

/** Moons whose Exhibit model is not built yet (M3.2 Task 9 empties this). Validation and the shipped-model test skip a pending body that has none. */
export const EXHIBIT_PENDING: ReadonlySet<string> = new Set(MOON_SPECS.map((m) => m.id));
