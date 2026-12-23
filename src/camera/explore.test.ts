import { describe, expect, it } from 'vitest';
import { add, cross, dot, length, normalize, sub, type Vec3 } from '../core/math/vec3';
import { lookRotation } from './rig';
import { offsetDirection, orbitPose } from './orbitController';
import { advanceTurn, approachInset, stagedDriftRad, studioEntryView, studioOrbitView, studioTurnRad, STUDIO_CAMERA, CHAPTER_DRIFT_RAD_PER_S, chapterDriftRad, closedExhibitFitScale, EXPLORE_CAMERA, EXPLORE_FIT_HALF_HEIGHT, exploreBottomInset, exploreEntryAzimuth, exploreFitScale, exploreFrameRadii, exploreInput, fieldsAzimuth, fieldsFitScale, fieldsFrame, fieldsInsetOffset, fieldsMaxOrbitRadii, fieldsTurnKept, fieldsZoomFit, FIELDS_FRAME_CAP_RADII, FIELDS_FRAME_MARGIN, FEATURE_MAX_ELEVATION_RAD, FEATURE_TURN_SECONDS, featureTurnPlan, featureView, orbitUp, reframeDistanceKm, turnStep, type FeatureTurn } from './explore';
import { readFileSync } from 'node:fs';
import type { BodyDetails } from '../core/details/schema';
import { useExploreStore } from '../state/exploreStore';

describe('orbitUp', () => {
  it('is the screen-up of the orbit view: unit, across the view direction, and equal to the camera up column', () => {
    for (const [az, el] of [[0, 0], [1, 0.4], [-2, -0.7], [3, 1.2]] as const) {
      const up = orbitUp(az, el);
      expect(length(up)).toBeCloseTo(1);
      expect(dot(up, offsetDirection(az, el))).toBeCloseTo(0);
      const pose = orbitPose({ targetId: 'x', distanceKm: 10, azimuthRad: az, elevationRad: el, panOffsetKm: [0, 0, 0] }, [0, 0, 0]);
      const m = lookRotation(pose.positionKm, pose.lookAtKm, pose.up);
      const cameraUp = [m[1], m[4], m[7]] as const;
      expect(dot(up, cameraUp)).toBeCloseTo(1);
      expect(length(cross(normalize(sub(pose.lookAtKm, pose.positionKm)), up))).toBeCloseTo(1);
    }
  });
});

describe('exploreFrameRadii', () => {
  const fov = (50 * Math.PI) / 180;
  it('keeps 3.4 radii on landscape and square-ish screens', () => {
    expect(exploreFrameRadii(fov, 1280 / 720)).toBe(EXPLORE_CAMERA.frameRadii);
    expect(exploreFrameRadii(fov, 800 / 1000)).toBe(EXPLORE_CAMERA.frameRadii);
  });
  it('moves back on a portrait phone so the whole body width fits, within the distance limit', () => {
    const d = exploreFrameRadii(fov, 390 / 844);
    const halfWidthRadii = Math.tan(fov / 2) * (390 / 844) * d;
    expect(halfWidthRadii).toBeGreaterThanOrEqual(1.15);
    expect(d).toBeLessThanOrEqual(EXPLORE_CAMERA.maxRadii);
  });
  it('falls back to 3.4 radii for a bad aspect', () => {
    expect(exploreFrameRadii(fov, 0)).toBe(EXPLORE_CAMERA.frameRadii);
    expect(exploreFrameRadii(fov, Number.NaN)).toBe(EXPLORE_CAMERA.frameRadii);
  });
});

describe('exploreFitScale', () => {
  it('fits the model in the height left above the chapter bar', () => {
    const fov = Math.PI / 4;
    const aspect = 16 / 9;
    expect(exploreFitScale(1.5, fov, aspect, 0.25)).toBeCloseTo((1.5 / 1.05) / 0.75, 12);
    expect(exploreFitScale(0.9, fov, aspect, 0.25)).toBeCloseTo((0.9 / 1.05) / 0.75, 12);
    expect(exploreFitScale(0.9, fov, aspect, 0)).toBe(1);
    expect(exploreFitScale(1, fov, aspect, NaN)).toBe(1);
  });
  const fov = (50 * Math.PI) / 180;
  const desktop = 1280 / 720;
  it('keeps the entry framing while the model is no taller than the body (Whole, Half-section)', () => {
    expect(exploreFitScale(1, fov, desktop)).toBe(1);
    expect(exploreFitScale(EXPLORE_FIT_HALF_HEIGHT, fov, desktop)).toBe(1);
  });
  it('steps back in proportion for a taller Exploded stack, so it fits as well as the body does', () => {
    const s = exploreFitScale(1.5, fov, desktop);
    expect(s).toBeCloseTo(1.5 / EXPLORE_FIT_HALF_HEIGHT, 10);
    // The visible half-height at the stepped-back distance, in model half-heights, matches the fitting model's.
    const visible = (scale: number) => Math.tan(fov / 2) * EXPLORE_CAMERA.frameRadii * scale;
    expect(visible(s) / 1.5).toBeCloseTo(visible(1) / EXPLORE_FIT_HALF_HEIGHT, 10);
  });
  it('a portrait phone, already framed from further back, steps back less or not at all', () => {
    expect(exploreFitScale(1.5, fov, 390 / 844)).toBeLessThan(exploreFitScale(1.5, fov, desktop));
    expect(exploreFitScale(1.5, fov, 390 / 844)).toBe(1);
  });
  it('is 1 for a missing or bad height', () => {
    expect(exploreFitScale(0, fov, desktop)).toBe(1);
    expect(exploreFitScale(Number.NaN, fov, desktop)).toBe(1);
  });
});

describe('exploreInput (orbit and zoom only)', () => {
  it('drops pan and keeps rotation and zoom', () => {
    expect(exploreInput({ rotateX: 3, rotateY: -2, panX: 40, panY: -12, zoom: 5 })).toEqual({ rotateX: 3, rotateY: -2, panX: 0, panY: 0, zoom: 5 });
  });
});

describe('reframeDistanceKm (the screen turned while exploring)', () => {
  const fov = (45 * Math.PI) / 180;
  const R = 6378;
  const wide = 844 / 390;
  const tall = 390 / 844;
  it('a turn to portrait moves the camera back to the portrait framing, so the whole body fits', () => {
    const landscape = R * exploreFrameRadii(fov, wide);
    const portrait = R * exploreFrameRadii(fov, tall);
    expect(portrait).toBeGreaterThan(landscape);
    expect(reframeDistanceKm(landscape, R, fov, wide, tall)).toBeCloseTo(portrait, 6);
    // Even from a zoomed-in camera: the new shape needs the room.
    expect(reframeDistanceKm(R * 1.5, R, fov, wide, tall)).toBeCloseTo(portrait, 6);
  });
  it('keeps a user who has zoomed out further', () => {
    expect(reframeDistanceKm(R * 8, R, fov, wide, tall)).toBe(R * 8);
  });
  it('does not pull the camera in on a turn back to landscape, nor undo a zoom when the new shape needs no more room', () => {
    const portrait = R * exploreFrameRadii(fov, tall);
    expect(reframeDistanceKm(portrait, R, fov, tall, wide)).toBe(portrait);
    expect(reframeDistanceKm(R * 1.5, R, fov, 16 / 9, 4 / 3)).toBe(R * 1.5);
  });
});

describe('sunlit entry', () => {
  it('enters on the sunlit side, 35 degrees off the Sun', () => {
    expect(exploreEntryAzimuth('mars', 'sun', [1, 0, 0], [0, 0, 0], 0)).toBeCloseTo(Math.PI + (35 * Math.PI) / 180);
  });
  it('keeps the entry direction for the Sun itself', () => {
    expect(exploreEntryAzimuth('sun', 'sun', [0, 0, 0], [0, 0, 0], 1.2)).toBe(1.2);
  });
  it('keeps the entry direction when there is no Sun', () => {
    expect(exploreEntryAzimuth('mars', null, [1, 0, 0], [0, 0, 0], 0.7)).toBe(0.7);
  });
});

describe('featureView and turnStep', () => {
  const a = { azimuthRad: 0.2, elevationRad: 0.1 };
  const b = { azimuthRad: 1.4, elevationRad: -0.3 };
  it('puts the camera over the feature', () => {
    expect(featureView([0, 1, 0])).toEqual({ azimuthRad: Math.PI / 2, elevationRad: 0 });
  });
  it('views a polar feature from 70 degrees, with a finite azimuth', () => {
    const v = featureView([0, 0, 1]);
    expect(v.elevationRad).toBeCloseTo(FEATURE_MAX_ELEVATION_RAD);
    expect(Number.isFinite(v.azimuthRad)).toBe(true);
    expect(featureView([0, 0, -1]).elevationRad).toBeCloseTo(-FEATURE_MAX_ELEVATION_RAD);
  });
  it('turns the short way round', () => {
    expect(turnStep({ azimuthRad: 3.0, elevationRad: 0 }, { azimuthRad: -3.0, elevationRad: 0 }, 0.5).azimuthRad).toBeCloseTo(Math.PI, 1);
  });
  it('starts on the origin and ends exactly on the target', () => {
    expect(turnStep(a, b, 0)).toEqual(a);
    expect(turnStep(a, b, 1)).toEqual(b);
  });
});

describe('featureTurnPlan', () => {
  it('cancels the Fields turn on leaving Fields and preserves a surface feature turn', () => {
    expect(fieldsTurnKept('whole', -1)).toBe(false);
    expect(fieldsTurnKept('exploded', -1)).toBe(false);
    expect(fieldsTurnKept('fields', -1)).toBe(true);
    expect(fieldsTurnKept('whole', 3)).toBe(true);
  });
  it('requests a turn for a new selection on Surface, and keeps one already made', () => {
    expect(featureTurnPlan('whole', 'tycho', 2, 1)).toBe('request');
    expect(featureTurnPlan('whole', 'tycho', 2, 2)).toBe('keep');
    expect(featureTurnPlan('whole', null, 2, 1)).toBe('keep');
  });
  it('cancels on any interior view', () => {
    expect(featureTurnPlan('exploded', 'tycho', 2, 1)).toBe('cancel');
    expect(featureTurnPlan('section', null, 0, 0)).toBe('cancel');
  });
  it('keeps a turn running on Fields (the turn to the side-on view)', () => {
    expect(featureTurnPlan('fields', null, 0, 0)).toBe('keep');
  });
  it('ends a turn in progress when the tab changes, and starts none on returning to Surface with nothing selected', () => {
    const store = useExploreStore.getState();
    store.enter('moon');
    useExploreStore.getState().selectFeature('tycho');
    let s = useExploreStore.getState();
    let turn: FeatureTurn | null = { from: { azimuthRad: 0, elevationRad: 0 }, to: { azimuthRad: 1, elevationRad: 0.2 }, startedAt: 0, seq: s.featureSeq };
    expect(featureTurnPlan(s.view, s.selectedFeatureId, s.featureSeq, s.featureSeq)).toBe('keep');
    useExploreStore.getState().setTab('interior');
    s = useExploreStore.getState();
    if (featureTurnPlan(s.view, s.selectedFeatureId, s.featureSeq, s.featureSeq) === 'cancel') turn = null;
    expect(turn).toBeNull();
    useExploreStore.getState().setTab('surface');
    s = useExploreStore.getState();
    expect(s.selectedFeatureId).toBeNull();
    expect(featureTurnPlan(s.view, s.selectedFeatureId, s.featureSeq, s.featureSeq - 1)).toBe('keep');
    useExploreStore.getState().leave();
  });
});

describe('advanceTurn', () => {
  const from = { azimuthRad: 0, elevationRad: 0 };
  const to = { azimuthRad: 1, elevationRad: 0.5 };
  const turn = { from, to, startedAt: 10, seq: 3 };
  it('moves part of the way mid-turn and keeps the turn', () => {
    const r = advanceTurn(turn, 10 + FEATURE_TURN_SECONDS / 2, false, false);
    expect(r.turn).toBe(turn);
    expect(r.view!.azimuthRad).toBeGreaterThan(0);
    expect(r.view!.azimuthRad).toBeLessThan(1);
  });
  it('ends at the target once the time is up', () => {
    const r = advanceTurn(turn, 10 + FEATURE_TURN_SECONDS, false, false);
    expect(r.turn).toBeNull();
    expect(r.view).toEqual(to);
  });
  it('is cancelled by input, with no view change', () => {
    expect(advanceTurn(turn, 10.2, true, false)).toEqual({ turn: null, view: null });
  });
  it('jumps to the target under reduced motion', () => {
    expect(advanceTurn(turn, 10, false, true)).toEqual({ turn: null, view: to });
  });
  it('does nothing without a turn', () => {
    expect(advanceTurn(null, 10, false, false)).toEqual({ turn: null, view: null });
  });
});

describe('fieldsFrame', () => {
  const real = (id: string): BodyDetails => JSON.parse(readFileSync(`public/data/solar-system/details/${id}.json`, 'utf8')) as BodyDetails;
  it('frames Earth by its nose distance (10 radii) plus the margin; nothing is cut off', () => {
    expect(fieldsFrame(real('earth')).frame).toBeCloseTo(10 * FIELDS_FRAME_MARGIN);
    expect(fieldsFrame(real('earth')).full).toBeCloseTo(10 * FIELDS_FRAME_MARGIN);
    expect(FIELDS_FRAME_MARGIN).toBe(1.15);
  });
  it('frames Jupiter at the cap, so the globe and its inner shells show; full still reaches the nose', () => {
    const jupiter = real('jupiter');
    const nose = jupiter.fields.magnetopause!.noseRadii!;
    expect(nose).toBeGreaterThan(FIELDS_FRAME_CAP_RADII);
    expect(fieldsFrame(jupiter).frame).toBeCloseTo(FIELDS_FRAME_CAP_RADII * FIELDS_FRAME_MARGIN);
    expect(fieldsFrame(jupiter).full).toBeCloseTo(nose * FIELDS_FRAME_MARGIN);
  });
  it('uses the outermost drawn shell when there is no magnetopause (Saturn, Uranus: 3)', () => {
    expect(fieldsFrame(real('saturn'))).toEqual({ frame: 3 * FIELDS_FRAME_MARGIN, full: 3 * FIELDS_FRAME_MARGIN });
    expect(fieldsFrame(real('uranus')).frame).toBeCloseTo(3 * FIELDS_FRAME_MARGIN);
  });
  it('is 1 for a body with no dipole, with no details, and with a dipole whose axis is not drawn', () => {
    expect(fieldsFrame(real('venus'))).toEqual({ frame: 1, full: 1 });
    expect(fieldsFrame(null)).toEqual({ frame: 1, full: 1 });
    const uranus = real('uranus');
    const noAxis = { ...uranus, magnetosphere: { ...uranus.magnetosphere, tiltLongitudeDeg: null } } as BodyDetails;
    expect(fieldsFrame(noAxis)).toEqual({ frame: 1, full: 1 });
  });
});

describe('exploreBottomInset', () => {
  it('retains the chapter framing as Fields opens and closes', () => {
    for (const progress of [0, 0.5, 1, 0.5, 0]) {
      expect(exploreBottomInset(0.25, 0, progress)).toBe(0.25);
    }
  });

  it('brings in only the Fields sheet with its opening progress', () => {
    expect(exploreBottomInset(0, 0.6, 0.5)).toBe(0.3);
    expect(exploreBottomInset(0.25, 0.6, 0)).toBe(0.25);
    expect(exploreBottomInset(0.25, 0.6, 0.5)).toBe(0.3);
    expect(exploreBottomInset(0.25, 0.6, 1)).toBe(0.6);
  });
});

describe('fieldsFitScale (both axes, and the phone sheet)', () => {
  const fov = (50 * Math.PI) / 180;
  const t = Math.tan(fov / 2);
  const desktop = 1280 / 720;
  const phone = 390 / 844;
  const distance = (frame: number, aspect: number, inset: number) => fieldsFitScale(frame, fov, aspect, inset) * exploreFrameRadii(fov, aspect);
  it('on a landscape screen fits the frame to the height', () => {
    expect(t * distance(11.5, desktop, 0)).toBeCloseTo(11.5, 10);
  });
  it('on a portrait phone fits the frame to the width', () => {
    expect(t * phone * distance(11.5, phone, 0)).toBeCloseTo(11.5, 10);
  });
  it('fits the frame into the free area above the sheet: its width or its height, whichever is smaller', () => {
    // A sheet over half the screen leaves a free area taller than the phone is wide: the width still binds.
    expect(distance(11.5, phone, 0.5)).toBeCloseTo(distance(11.5, phone, 0), 10);
    // A sheet over 70 % leaves a short free area: its height binds.
    expect(t * 0.3 * distance(11.5, phone, 0.7)).toBeCloseTo(11.5, 10);
    expect(t * phone * distance(11.5, phone, 0.7)).toBeGreaterThan(11.5);
  });
  it('never moves in closer than the entry framing', () => {
    expect(fieldsFitScale(1, fov, desktop, 0)).toBe(1);
    expect(fieldsFitScale(1, fov, phone, 0)).toBe(1);
  });
  it('is 1 for bad input, and treats a bad inset as none', () => {
    expect(fieldsFitScale(Number.NaN, fov, desktop, 0)).toBe(1);
    expect(fieldsFitScale(0, fov, desktop, 0)).toBe(1);
    expect(fieldsFitScale(11.5, fov, 0, 0)).toBe(1);
    expect(fieldsFitScale(11.5, fov, desktop, 1)).toBe(1);
    expect(fieldsFitScale(11.5, fov, desktop, Number.NaN)).toBeCloseTo(fieldsFitScale(11.5, fov, desktop, 0));
  });
});

describe('fieldsZoomFit (the zoom range on Fields)', () => {
  const fit = 7.3;
  const entry = 3.4;
  it('is the full fit at the entry distance and beyond it', () => {
    expect(fieldsZoomFit(fit, entry, entry)).toBeCloseTo(fit);
    expect(fieldsZoomFit(fit, 20, entry)).toBeCloseTo(fit);
  });
  it('is 1 at the closest zoom, so the camera reaches 1.2 radii', () => {
    expect(fieldsZoomFit(fit, 1.2, entry)).toBe(1);
  });
  it('is continuous, and the distance grows steadily with the orbit', () => {
    let prev = 0;
    for (let orbit = 1.2; orbit <= 30; orbit += 0.01) {
      const d = orbit * fieldsZoomFit(fit, orbit, entry);
      expect(d).toBeGreaterThan(prev);
      if (prev > 0) expect(d - prev).toBeLessThan(0.01 * fit * 3);
      prev = d;
    }
  });
  it('is 1 without a fit, and safe for an entry at the floor', () => {
    expect(fieldsZoomFit(1, 2, entry)).toBe(1);
    expect(fieldsZoomFit(fit, 2, 1.2)).toBe(fit);
  });
});

describe('fieldsMaxOrbitRadii', () => {
  it('lets the zoom-out reach the whole magnetosphere where the frame is capped', () => {
    expect(fieldsMaxOrbitRadii({ frame: 11.5, full: 11.5 })).toBe(EXPLORE_CAMERA.maxRadii);
    expect(fieldsMaxOrbitRadii({ frame: 13.8, full: 112.7 })).toBeCloseTo((EXPLORE_CAMERA.maxRadii * 112.7) / 13.8);
  });
});

describe('fieldsAzimuth (the Sun to the side)', () => {
  it('looks across the Sun line, on the side nearer the current view', () => {
    // From a body at +x the Sun lies at azimuth pi; the sides are pi/2 and -pi/2.
    expect(fieldsAzimuth([1, 0, 0], [0, 0, 0], 0.3)).toBeCloseTo(Math.PI / 2);
    expect(Math.cos(fieldsAzimuth([1, 0, 0], [0, 0, 0], -1) + Math.PI / 2)).toBeCloseTo(1);
  });
  it('is at right angles to the Sun direction', () => {
    const sunAz = Math.atan2(4, -3);
    for (const cur of [-3, -1, 0, 1, 2.5]) expect(Math.cos(fieldsAzimuth([3, -4, 1], [0, 0, 0], cur) - sunAz)).toBeCloseTo(0);
  });
  it('picks the nearer side across the wrap at pi', () => {
    // The Sun at azimuth 0: from 3.0 rad, pi/2 is 1.43 away and -pi/2 is 1.71 away.
    expect(fieldsAzimuth([0, 0, 0], [1, 0, 0], 3.0)).toBeCloseTo(Math.PI / 2);
    expect(Math.cos(fieldsAzimuth([0, 0, 0], [1, 0, 0], -3.0) + Math.PI / 2)).toBeCloseTo(1);
  });
});

describe('fieldsInsetOffset (the body in the free area above the phone sheet)', () => {
  const fov = (50 * Math.PI) / 180;
  it('moves the camera and its look-at so the body sits at the middle of the free area, looking the same way', () => {
    for (const [az, el] of [[0.3, 0.2], [-2, -0.5], [1, 1.1]] as const) {
      const pose = orbitPose({ targetId: 'x', distanceKm: 50, azimuthRad: az, elevationRad: el, panOffsetKm: [0, 0, 0] }, [0, 0, 0]);
      const inset = 0.45;
      const off = fieldsInsetOffset(pose.positionKm, pose.lookAtKm, pose.up, inset, fov);
      const pos = add(pose.positionKm, off);
      const look = add(pose.lookAtKm, off);
      const m = lookRotation(pos, look, pose.up);
      // Camera-space height and depth of the body centre (the origin); NDC y = height / (depth * tan(fov / 2)).
      const rel = sub([0, 0, 0], pos);
      const camUp: Vec3 = [m[1]!, m[4]!, m[7]!];
      const camFwd = normalize(sub(look, pos));
      expect(dot(rel, camUp) / (dot(rel, camFwd) * Math.tan(fov / 2))).toBeCloseTo(inset, 6);
      expect(dot(camFwd, normalize(sub(pose.lookAtKm, pose.positionKm)))).toBeCloseTo(1);
    }
  });
  it('is zero without an inset', () => {
    const pose = orbitPose({ targetId: 'x', distanceKm: 50, azimuthRad: 0.3, elevationRad: 0.2, panOffsetKm: [0, 0, 0] }, [0, 0, 0]);
    expect(length(fieldsInsetOffset(pose.positionKm, pose.lookAtKm, pose.up, 0, fov))).toBe(0);
  });
});

describe('approachInset', () => {
  it('eases toward the sheet height, and cuts under reduced motion', () => {
    const a = approachInset(0, 0.5, 1 / 60, false);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(0.5);
    let v = 0;
    for (let i = 0; i < 120; i++) v = approachInset(v, 0.5, 1 / 60, false);
    expect(v).toBeCloseTo(0.5, 3);
    expect(approachInset(0, 0.5, 1 / 60, true)).toBe(0.5);
    expect(approachInset(0.2, 0.5, Number.NaN, false)).toBe(0.2);
  });
});

describe('chapterDriftRad', () => {
  const on = { playing: true, turning: false, input: false, reducedMotion: false };
  it('is 1.5 degrees a second while a chapter plays', () => {
    expect(CHAPTER_DRIFT_RAD_PER_S).toBeCloseTo((1.5 * Math.PI) / 180, 12);
    expect(chapterDriftRad(0.016, on)).toBeCloseTo((1.5 * Math.PI) / 180 * 0.016, 12);
  });
  it('is 0 when paused, turning, on input or under reduced motion', () => {
    expect(chapterDriftRad(0.016, { ...on, playing: false })).toBe(0);
    expect(chapterDriftRad(0.016, { ...on, turning: true })).toBe(0);
    expect(chapterDriftRad(0.016, { ...on, input: true })).toBe(0);
    expect(chapterDriftRad(0.016, { ...on, reducedMotion: true })).toBe(0);
  });
  it('clamps the delta to 0.1 s and floors it at 0', () => {
    expect(chapterDriftRad(2, on)).toBeCloseTo(CHAPTER_DRIFT_RAD_PER_S * 0.1, 12);
    expect(chapterDriftRad(-1, on)).toBe(0);
  });
  it('does not drift on a non-finite delta', () => {
    expect(chapterDriftRad(NaN, on)).toBe(0);
    expect(chapterDriftRad(Infinity, on)).toBe(0);
  });
});

describe('Studio camera', () => {
  const idle = { studio: true, turning: false, input: false, reducedMotion: false };

  it('turns at six degrees per second and caps the delta after a suspended frame', () => {
    const rate = 6 * Math.PI / 180;
    expect(studioTurnRad(0.016, idle)).toBeCloseTo(rate * 0.016, 12);
    expect(studioTurnRad(2, idle)).toBeCloseTo(rate * 0.1, 12);
    for (const delta of [-1, NaN, Infinity]) expect(studioTurnRad(delta, idle)).toBe(0);
  });

  it('stops on input, during another move, outside Studio or for reduced motion', () => {
    for (const change of [{ input: true }, { turning: true }, { studio: false }, { reducedMotion: true }]) {
      expect(studioTurnRad(0.016, { ...idle, ...change })).toBe(0);
    }
  });

  it('stays eighteen degrees above the captured floor even through a full revolution from a tilted entry', () => {
    const from = { azimuthRad: 0.7, elevationRad: 0.43 };
    const up = orbitUp(from.azimuthRad, from.elevationRad);
    let pose = studioEntryView(from, up);
    const entry = offsetDirection(pose.azimuthRad, pose.elevationRad);
    for (let i = 0; i < 36; i++) {
      pose = studioOrbitView(pose, up, Math.PI / 18);
      expect(dot(up, offsetDirection(pose.azimuthRad, pose.elevationRad))).toBeCloseTo(Math.sin(18 * Math.PI / 180), 12);
    }
    expect(dot(entry, offsetDirection(pose.azimuthRad, pose.elevationRad))).toBeCloseTo(1, 12);
  });

  it('can enter Studio from directly above or below its floor', () => {
    const up: Vec3 = [1, 0, 0];
    for (const azimuthRad of [0, Math.PI]) {
      const pose = studioEntryView({ azimuthRad, elevationRad: 0 }, up);
      expect(dot(up, offsetDirection(pose.azimuthRad, pose.elevationRad))).toBeCloseTo(Math.sin(18 * Math.PI / 180), 12);
    }
  });

  it('fits the glass and the full outer ring in the available phone or desktop viewport', () => {
    const fov = 50 * Math.PI / 180;
    for (const aspect of [390 / 844, 1280 / 720]) {
      for (const inset of [0, 0.25]) {
        for (const radius of [1.12, 139826 / 60268]) {
          const distance = exploreFrameRadii(fov, aspect) * closedExhibitFitScale(radius, fov, aspect, inset);
          // Distances from the translated target to the top and side perspective planes.
          const topClearance = distance * Math.sin(fov / 2) * (1 - inset);
          const sideClearance = distance * Math.sin(Math.atan(aspect * Math.tan(fov / 2)));
          expect(Math.min(topClearance, sideClearance) + 1e-12).toBeGreaterThanOrEqual(radius);
        }
      }
    }
    expect(closedExhibitFitScale(1.12, fov, 1280 / 720, 0)).toBe(1);
  });

  it('uses the faster of the chapter and Studio drifts', () => {
    expect(stagedDriftRad(0.2, 0.3)).toBe(0.3);
    expect(stagedDriftRad(0.2, 0)).toBe(0.2);
  });

  it('frames a three-quarter view immediately under reduced motion', () => {
    const from = { azimuthRad: 0.2, elevationRad: 0.5 };
    const to = studioEntryView(from);
    expect(to.azimuthRad).toBeCloseTo(0.2 + 35 * Math.PI / 180, 12);
    expect(to.elevationRad).toBeCloseTo(18 * Math.PI / 180, 12);
    expect(STUDIO_CAMERA.distanceFactor).toBe(1.15);
    const result = advanceTurn({ from, to, startedAt: 10, seq: 0 }, 10, false, true);
    expect(result.turn).toBeNull();
    expect(result.view?.azimuthRad).toBeCloseTo(to.azimuthRad, 12);
    expect(result.view?.elevationRad).toBeCloseTo(to.elevationRad, 12);
  });
});
