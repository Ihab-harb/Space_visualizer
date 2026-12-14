import { useViewStore } from '../state/viewStore';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial } from 'three';
import type { Catalog } from '../core/catalog/catalog';
import type { Body, SatelliteOrbit } from '../core/catalog/schema';
import { orbitPolylineInto } from '../core/ephemeris/conic';
import { ellipseAt } from '../core/ephemeris/ellipseSegments';
import { satelliteOrbitPathKm } from '../core/ephemeris/system';
import { isEllipseSegments } from '../core/ephemeris/tables';
import { sub } from '../core/math/vec3';
import { useFrameState } from './FrameStateContext';

const POINTS = 180;
/** Re-sample the path when the date has moved this far (days). */
const RESAMPLE_DAYS = 0.25;

/**
 * Draw the current segment's ellipse or a sampled path relative to the parent's centre.
 */
export function SatelliteOrbitLine({ body, catalog }: { body: Body & { orbit: SatelliteOrbit }; catalog: Catalog }) {
  const frame = useFrameState();
  const top = useViewStore(s => s.view === 'top');
  const positions = useMemo(() => new Float32Array(POINTS * 3), []);
  const path = useMemo(() => new Float64Array(POINTS * 3), []);
  const sampledAt = useRef(Number.NaN);
  const line = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const l = new Line(geometry, new LineBasicMaterial({ color: body.display.color, transparent: true, opacity: 0.45 }));
    l.name = `moon-orbit-${body.id}`;
    l.frustumCulled = false;
    return l;
  }, [positions, body.id, body.display.color]);
  useEffect(() => () => {
    line.geometry.dispose();
    (line.material as LineBasicMaterial).dispose();
  }, [line]);

  useFrame(() => {
    line.material.opacity = top ? 0.8 : 0.45;
    const parentPos = body.parentId ? frame.bodyPositionsKm.get(body.parentId) : undefined;
    line.visible = !!parentPos && !frame.bodyHidden.has(body.id) && !frame.bodyUnknown.has(body.id) && frame.explore === null;
    if (!parentPos || !line.visible) return;
    const { validFromJdTdb, validToJdTdb } = body.orbit.table;
    const file = catalog.ephemerisTables.get(body.id);
    if (file && isEllipseSegments(file) && frame.jdTdb >= validFromJdTdb && frame.jdTdb <= validToJdTdb) {
      const at = ellipseAt(file, frame.jdTdb);
      if (at) {
        orbitPolylineInto(at.conic, at.eccentricAnomalyRad, POINTS - 1, positions, sub(frame.cameraPositionKm, parentPos));
        line.geometry.attributes.position!.needsUpdate = true;
        return;
      }
    }
    if (!(Math.abs(frame.jdTdb - sampledAt.current) <= RESAMPLE_DAYS)) {
      const period = body.facts.orbitalPeriodDays?.value;
      const sampled = satelliteOrbitPathKm(body.orbit, catalog.ephemerisTables, body.id, frame.jdTdb, POINTS,
        typeof period === 'number' && period > 0 ? period : undefined);
      if (sampled.length === 0) {
        line.visible = false;
        sampledAt.current = Number.NaN;
        return;
      }
      for (let i = 0; i < POINTS; i++) {
        path[i * 3] = sampled[i]![0];
        path[i * 3 + 1] = sampled[i]![1];
        path[i * 3 + 2] = sampled[i]![2];
      }
      sampledAt.current = frame.jdTdb;
    }
    const c = frame.cameraPositionKm;
    for (let i = 0; i < POINTS; i++) {
      positions[i * 3] = parentPos[0] + path[i * 3]! - c[0];
      positions[i * 3 + 1] = parentPos[1] + path[i * 3 + 1]! - c[1];
      positions[i * 3 + 2] = parentPos[2] + path[i * 3 + 2]! - c[2];
    }
    line.geometry.attributes.position!.needsUpdate = true;
  });

  return <primitive object={line} />;
}
