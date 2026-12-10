import { useViewStore } from '../state/viewStore';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial } from 'three';
import type { Body, PlanetApproxOrbit } from '../core/catalog/schema';
import { orbitPolylineInto } from '../core/ephemeris/conic';
import { solveKeplerElliptic } from '../core/ephemeris/kepler';
import { elementsAt, selectTable } from '../core/ephemeris/planetApprox';
import { useFrameState } from './FrameStateContext';

const SEGMENTS = 360;

/** Rebuilt every frame relative to the camera, so the line stays precise next to the planet. */
export function OrbitLine({ body }: { body: Body & { orbit: PlanetApproxOrbit } }) {
  const frame = useFrameState();
  const top = useViewStore(s => s.view === 'top');
  const positions = useMemo(() => new Float32Array((SEGMENTS + 1) * 3), []);
  const line = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const l = new Line(geometry, new LineBasicMaterial({ color: body.display.color, transparent: true, opacity: 0.45 }));
    l.frustumCulled = false;
    return l;
  }, [positions, body.display.color]);

  useEffect(() => () => { line.geometry.dispose(); line.material.dispose(); }, [line]);

  useFrame(() => {
    line.material.opacity = top ? 0.8 : 0.45;
    // Explore hides orbit lines (spec §3.2).
    line.visible = frame.explore === null;
    if (!line.visible) return;
    const { table } = selectTable(body.orbit.tables, frame.jdTdb);
    const el = elementsAt(table, frame.jdTdb);
    orbitPolylineInto(el, solveKeplerElliptic(el.meanAnomalyRad, el.e), SEGMENTS, positions, frame.cameraPositionKm);
    line.geometry.attributes.position!.needsUpdate = true;
  });

  return <primitive object={line} />;
}
