import type { BodyDetails } from '../../core/details/schema';
import { formatNumber } from '../format';

/** The drawer's sentence for a body whose field no source states. */
export const unstatedFieldText = (name: string) => `No official source used here says whether ${name} has a magnetic field.`;

/** The fixed line under the Fields card: what is data and what is drawn for illustration. */
export const FIELDS_NOTE = "The field's shape, the particles and the aurora are drawn for illustration. Only the numbers above are data.";

/** The two on-screen labels for the drawn parts that are not data. */
export const FIELD_LINES_LABEL = 'Field lines · illustrative shape';
export const AURORA_LABEL = 'Aurora · illustrative';

/** One card row. `sourceId` is absent only where the row says a value is not stated or its place is illustrative. */
export interface FieldsRow {
  label: string;
  value: string;
  sourceId?: string;
}

/** A cited sentence shown on the card. */
export interface FieldsSentence {
  text: string;
  sourceId: string;
}

const range = (a: number, b: number | null) => (b === null || b === a ? formatNumber(a) : `${formatNumber(a)}–${formatNumber(b)}`);
const latText = (lat: number) => `${Math.abs(lat)}° ${lat < 0 ? 'S' : 'N'}`;
const westText = (lonE: number) => (lonE > 180 ? `${Number((360 - lonE).toFixed(2))}° W` : `${lonE}° E`);
const capital = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

/** Uranus and Neptune: their tilt longitudes are fixed at the Voyager 2 flybys; today's direction is not known (ruling 3, Task 2 research). */
const FLYBY_DIRECTION = new Set(['uranus', 'neptune']);

/** True for a body with a global dipole field. */
export const hasDipole = (details: BodyDetails) => details.magnetosphere.kind === 'dipole';

/** True for a body with an official sentence that it has aurora. */
export const hasAurora = (details: BodyDetails) => details.fields.aurora !== null;

/** The magnetopause as the source quotes it: "6–10 Earth radii" or "3–7 million km". */
function magnetopauseText(details: BodyDetails): string | null {
  const m = details.fields.magnetopause;
  if (!m) return null;
  if (m.unit === 'radii') return `${range(m.from, m.to)} ${capital(details.bodyId)} radii`;
  const million = m.from >= 1e6 && (m.to === null || m.to >= 1e6);
  return million ? `${range(m.from / 1e6, m.to === null ? null : m.to / 1e6)} million km` : `${range(m.from, m.to)} km`;
}

/** The card's rows, in order. A row with no data is left out; two rows say plainly that a value is not stated or only illustrative. */
export function fieldsRows(details: BodyDetails): FieldsRow[] {
  const mag = details.magnetosphere;
  if (mag.kind !== 'dipole') return [];
  const rows: FieldsRow[] = [{ label: 'Dipole strength', value: `${formatNumber(mag.strengthGaussR3.value)} G·R³`, sourceId: mag.strengthGaussR3.sourceId }];
  if (mag.dipolePole) {
    rows.push({ label: 'Tilt', value: `Dipole pole ${latText(mag.dipolePole.latDeg)}, ${westText(mag.dipolePole.lonDegE)}`, sourceId: mag.dipolePole.sourceId });
  } else if (mag.tiltDeg) {
    let value = mag.tiltDeg.value === 0 ? '0° · aligned with the spin axis' : `${mag.tiltDeg.value}°`;
    if (mag.tiltDeg.value !== 0 && mag.tiltLongitudeDeg) value += ` toward ${mag.tiltLongitudeDeg.value}°`;
    if (mag.tiltDeg.value !== 0 && FLYBY_DIRECTION.has(details.bodyId)) value += ' · direction as at the Voyager 2 flyby';
    rows.push({ label: 'Tilt', value, sourceId: mag.tiltDeg.sourceId });
  }
  if (mag.offsetRadii) rows.push({ label: 'Offset', value: `${mag.offsetRadii.value} R · not drawn`, sourceId: mag.offsetRadii.sourceId });
  if (mag.surfaceFieldGauss) rows.push({ label: 'Surface field', value: `${range(mag.surfaceFieldGauss.min, mag.surfaceFieldGauss.max)} G`, sourceId: mag.surfaceFieldGauss.sourceId });
  const quoted = magnetopauseText(details);
  rows.push(quoted ? { label: 'Magnetopause', value: quoted, sourceId: details.fields.magnetopause!.sourceId } : { label: 'Magnetopause', value: 'not stated' });
  const lat = details.fields.auroraLatitude;
  if (lat) rows.push({ label: 'Aurora latitude', value: `${range(lat.from, lat.to)}°`, sourceId: lat.sourceId });
  else if (hasAurora(details)) rows.push({ label: 'Aurora latitude', value: 'position illustrative' });
  return rows;
}

/** The sentences around the rows: what the body's field is (none or other), the aurora, and the note below. */
export function fieldsSentences(details: BodyDetails): { lead: FieldsSentence | null; aurora: FieldsSentence | null; note: FieldsSentence | null } {
  const mag = details.magnetosphere;
  const lead: FieldsSentence | null = mag.kind === 'none' ? { text: 'No global magnetic field', sourceId: mag.sourceId } : mag.kind === 'other' ? mag.note : null;
  return { lead, aurora: details.fields.aurora, note: details.fields.note };
}
