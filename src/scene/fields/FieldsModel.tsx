import { useLayers } from '../../state/layers';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Matrix4, Quaternion, type Group } from 'three';
import type { Body } from '../../core/catalog/schema';
import { magneticAxis } from '../../core/fields/dipole';
import { drawnShells } from '../../core/fields/magnetopause';
import { apply, transpose } from '../../core/math/mat3';
import { normalize, sub } from '../../core/math/vec3';
import { PRESETS } from '../../render/quality';
import { readyDetails, useBodyDetails } from '../../state/detailsStore';
import { useExploreStore } from '../../state/exploreStore';
import { useRenderStore } from '../../state/renderStore';
import { useFrameState } from '../FrameStateContext';
import { writeMatrix4 } from '../threeMath';
import { AuroraOvals } from './AuroraOvals';
import { FieldLines } from './FieldLines';
import { FieldParticles } from './FieldParticles';
import { buildParticleTracks, fieldShellLines, lineSegmentBuffers } from './fieldsGeometry';
import { auroraBand, auroraLook } from './fieldsLook';
import { createFieldsUniforms } from './fieldsUniforms';
import { Magnetopause } from './Magnetopause';
import { prefersReducedMotion } from '../../state/reducedMotion';

/** As InteriorModel: after the Explore frame (-0.6) and BodyMesh (-0.5); the parts that read the Sun direction run after. */
const FIELDS_PRIORITY = -0.4;


/**
 * The explored body's magnetic field on the Fields view (M2b.4b spec §5): field lines, particles, the magnetopause and the
 * aurora, drawn inside BodyMesh's group, turned with the body and scaled by its render radius. Shown only while the view
 * is Fields, faded in with its progress; hidden at once when the view or the session changes. Nothing is drawn for a
 * body without a drawable dipole axis.
 */
export function FieldsModel({ body, bodies }: { body: Body; bodies: readonly Body[] }) {
  const frame = useFrameState();
  const details = readyDetails(useBodyDetails(body.id));
  const axis = useMemo(() => (details ? magneticAxis(body.id, details.magnetosphere) : null), [body.id, details]);
  const nose = details?.fields.magnetopause?.noseRadii ?? null;
  const band = useMemo(() => (axis && details ? auroraBand(details.fields) : null), [axis, details]);
  const flattening = body.shape.polarRadiusKm / body.shape.equatorialRadiusKm;
  const level = useRenderStore((s) => s.level);
  const perTrack = PRESETS[level].fieldParticles;
  const sunId = useMemo(() => bodies.find((b) => b.category === 'star')?.id, [bodies]);
  const shared = useMemo(createFieldsUniforms, []);
  // Built once per body and quality level. The Sun turns with the body's spin, so the tail stretch and the magnetopause cut
  // are applied in the shaders from uSunDirObj every frame: nothing is rebuilt while time plays.
  const lines = useMemo(() => (axis ? fieldShellLines(axis, nose, level, flattening) : null), [axis, nose, level, flattening]);
  const fieldLines = useLayers(s => !s.hidden.has('fields'));
  const segments = useMemo(() => (lines && lines.length > 0 ? lineSegmentBuffers(lines) : null), [lines]);
  const tracks = useMemo(() => (lines && lines.length > 0 && perTrack > 0 ? buildParticleTracks(lines) : null), [lines, perTrack]);
  const extent = useMemo(() => {
    const shells = drawnShells(nose);
    return shells[shells.length - 1] ?? 1;
  }, [nose]);

  const root = useRef<Group>(null);
  const scratch = useMemo(() => ({ m: new Matrix4(), q: new Quaternion() }), []);

  useFrame((state) => {
    const group = root.current;
    if (!group) return;
    const ex = frame.explore;
    const st = useExploreStore.getState();
    // The scene's view lags the store's while a view closes: leaving Fields hides everything at once.
    const shown = !!ex && ex.bodyId === body.id && ex.view === 'fields' && ex.progress > 0 && st.active && st.bodyId === body.id && st.view === 'fields';
    const pos = frame.bodyPositionsKm.get(body.id);
    const R = frame.bodyRenderRadiusKm.get(body.id);
    group.visible = shown && !!pos && !!R;
    if (!group.visible || !ex || !pos || !R) return;
    const orientation = frame.bodyOrientation.get(body.id);
    if (orientation) group.quaternion.copy(scratch.q.setFromRotationMatrix(writeMatrix4(orientation, scratch.m)));
    else group.quaternion.identity();
    group.scale.setScalar(R);
    const toObj = orientation ? transpose(orientation) : null;
    const sunPos = sunId ? frame.bodyPositionsKm.get(sunId) : undefined;
    const toSun = sunPos ? normalize(sub(sunPos, pos)) : normalize(sub(frame.cameraPositionKm, pos));
    const sunDir = toObj ? apply(toObj, toSun) : toSun;
    shared.uSunDirObj.value.set(...sunDir);
    shared.uNose.value = nose ?? 0;
    shared.uOpacity.value = ex.progress;
    shared.uTime.value = prefersReducedMotion() ? 0 : state.clock.elapsedTime;
    shared.uPixelRatio.value = state.gl.getPixelRatio();
  }, FIELDS_PRIORITY);

  if (!axis) return null;
  return (
    <group ref={root} visible={false}>
      {band && <AuroraOvals axis={axis} band={band} flattening={flattening} look={auroraLook(body.id)} shared={shared} />}
      {nose !== null && <Magnetopause noseRadii={nose} shared={shared} />}
      {fieldLines && segments && <FieldLines segments={segments} extent={extent} colour={body.display.color} shared={shared} />}
      {fieldLines && tracks && <FieldParticles tracks={tracks} perTrack={perTrack} shared={shared} />}
    </group>
  );
}
