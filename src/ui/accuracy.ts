import type { Catalog } from '../core/catalog/catalog';
import type { Body, HorizonsCheck } from '../core/catalog/schema';
import { jdToCalendar } from '../core/time/julian';
import { formatNumber } from './format';

const TABLE_LABELS: Record<string, string> = {
  '1800-2050': '1800–2050',
  '3000BC-3000AD': '3000 BC–AD 3000',
};

export interface AccuracyLine {
  text: string;
  /** Sources of the figures in this line (empty for explanatory notes). */
  sourceIds: string[];
}

/** Angular errors of a degree or more read better in degrees; smaller ones in arcseconds. */
function formatAngle(arcsec: number): string {
  return arcsec >= 3600 ? `${formatNumber(Number((arcsec / 3600).toPrecision(3)))}°` : `${formatNumber(arcsec)}″`;
}

function centreCorrection(body: Body, catalog: Catalog, check?: HorizonsCheck): AccuracyLine | undefined {
  const moons = catalog.bodies.filter((b) => b.parentId === body.id && b.orbit.type === 'satellite' && b.orbit.barycentre);
  const ratios = moons.flatMap((m) => (m.orbit.type === 'satellite' && m.orbit.barycentre ? [m.orbit.barycentre.massRatio] : []));
  if (moons.length > 0) {
    const names = moons.map((m) => (m.name === 'Moon' ? 'the Moon' : m.name));
    const share = names.length === 1
      ? `${names[0]}'s share`
      : `the shares of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
    const measured = check
      ? ` Measured against JPL Horizons at ${check.sampleCount} dates: up to ${formatNumber(check.maxDistanceErrorKm)} km in distance and ${formatAngle(check.maxAngularErrorArcsec)} in direction.`
      : '';
    const sourceIds = [...ratios.map((r) => r.sourceId), ...(check ? [check.sourceId] : [])].filter((id, i, a) => a.indexOf(id) === i);
    return {
      text: `${body.name} is drawn at its own centre: the barycentre position minus ${share} (μ = ${ratios.map((r) => String(r.value)).join(', ')}).${measured}`,
      sourceIds,
    };
  }
}

export function accuracyLines(body: Body, catalog: Catalog): AccuracyLine[] {
  const orbit = body.orbit;
  if (orbit.type === 'fixed') return [{ text: orbit.note, sourceIds: [] }];
  if (orbit.type === 'satellite' || orbit.type === 'table') {
    const t = orbit.table;
    const span = body.id === 'moon' ? '1800–2050' : `${jdToCalendar(t.validFromJdTdb).year}–${jdToCalendar(t.validToJdTdb).year}`;
    const sourceIds = [...new Set([t.sourceId, t.horizonsCheck.sourceId])];
    if (orbit.type === 'table') {
      const barycentre = orbit.represents === 'system-barycentre';
      const subject = barycentre ? `the ${body.name} system barycentre` : body.name;
      const check = t.horizonsCheck;
      const model = orbit.smallBody
        ? 'It corrects a two-body orbit using differences fitted to JPL Horizons positions.'
        : 'It fits JPL Horizons positions with Chebyshev polynomials.';
      const text = `The table for ${subject} covers ${span}. ${model} Across ${formatNumber(check.sampleCount)} checks, the fit differed by up to ${formatNumber(check.maxDistanceErrorKm)} km and ${formatAngle(check.maxAngularErrorArcsec)} as seen from the Sun.`;
      const lines: AccuracyLine[] = [{ text, sourceIds }];
      const s = orbit.solution;
      if (s) {
        const small = orbit.smallBody;
        if (small) {
          lines.unshift({
            text: `${small.fullName} · JPL class ${small.orbitClass}. The orbital elements describe the orbit at JD ${small.epochJdTdb} TDB. Use this visualisation only for orientation, never for predicting close approaches.`,
            sourceIds: [s.sourceId],
          });
        }
        lines.push({
          text: `JPL solution #${s.solutionId} has orbit condition code ${s.conditionCode}. Observations span ${formatNumber(s.arcDays)} days, from ${s.firstObservation} to ${s.lastObservation}. The fit above measures agreement with Horizons. The physical orbit has its own uncertainty.`,
          sourceIds: [s.sourceId],
        });
      }
      if (barycentre) {
        const correction = centreCorrection(body, catalog, orbit.centreCheck);
        if (correction) lines.push(correction);
      }
      lines.push({
        text: `The orbit line shows the ellipse that matches the position and velocity of ${subject} on the selected date.`,
        sourceIds: [...new Set([t.sourceId, orbit.osculatingGm.sourceId])],
      });
      return lines;
    }
    const centre = body.parentId && catalog.bodyById.get(body.parentId)?.name || 'Sun';
    const kind = orbit.table.kind;
    const fit = {
      'ellipse-segments': 'fitted as precessing ellipses',
      'orbital-harmonics': 'fitted with orbital harmonics',
      chebyshev: 'compressed to Chebyshev polynomials',
    }[kind];
    const lines: AccuracyLine[] = [
      {
        text: `${span}: JPL Horizons, ${fit}. Measured against Horizons at ${t.horizonsCheck.sampleCount} times: up to ${formatNumber(t.horizonsCheck.maxDistanceErrorKm)} km and ${formatAngle(t.horizonsCheck.maxAngularErrorArcsec)} as seen from ${centre}'s centre.`,
        sourceIds,
      },
    ];
    const m = orbit.meanElements;
    if (!m) return lines;
    const check = m.horizonsCheck;
    lines.push(
      check
        ? {
            text: `Other dates: JPL mean elements. Measured against Horizons at ${check.sampleCount} dates: up to ${formatAngle(check.maxAngularErrorArcsec)} and ${formatNumber(check.maxDistanceErrorKm)} km off.`,
            sourceIds: [m.sourceId, check.sourceId],
          }
        : { text: 'Other dates: JPL mean elements.', sourceIds: [m.sourceId] },
    );
    lines.push({ text: m.note, sourceIds: [m.sourceId] });
    return lines;
  }
  const lines: AccuracyLine[] = orbit.tables.map((t) => {
    const nominal = `${TABLE_LABELS[t.id] ?? t.id}: JPL nominal error ${formatNumber(t.nominalError.longitudeArcsec)}″ in longitude, ${formatNumber(t.nominalError.latitudeArcsec)}″ in latitude, ${formatNumber(t.nominalError.distanceKm)} km in distance.`;
    if (!t.horizonsCheck) return { text: nominal, sourceIds: [orbit.sourceId] };
    const check = ` Measured against JPL Horizons at ${t.horizonsCheck.sampleCount} dates: up to ${formatNumber(t.horizonsCheck.maxAngularErrorArcsec)}″ in direction and ${formatNumber(t.horizonsCheck.maxDistanceErrorKm)} km in distance.`;
    return { text: nominal + check, sourceIds: [orbit.sourceId, t.horizonsCheck.sourceId] };
  });
  if (orbit.represents !== 'planet') {
    const correction = centreCorrection(body, catalog, orbit.centreCheck);
    if (correction) lines.push(correction);
    const path = orbit.represents === 'earth-moon-barycenter' ? `${body.name}–Moon barycentre` : `${body.name} system barycentre`;
    lines.push({ text: `The orbit line shows the ${path}'s path.`, sourceIds: [] });
  }
  return lines;
}
