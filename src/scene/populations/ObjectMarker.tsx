import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { BufferAttribute, BufferGeometry, Line, LineBasicMaterial, type Group } from 'three';
import { parseDetails, shortName } from '../../core/populations/details';
import { objectOrbitAu, ORBIT_POINTS } from '../../core/populations/pick';
import { groupOf, POPULATIONS } from '../../core/populations/schema';
import { AU_KM } from '../../core/units';
import { useStage } from '../../state/exhibitStage';
import { orbitLinesShown, useLayers } from '../../state/layers';
import { inShownDates, usePopulations, type PopulationData } from '../../state/populationStore';
import { useSelectionStore } from '../../state/selectionStore';
import { useViewStore } from '../../state/viewStore';
import { useFrameState } from '../FrameStateContext';
import { useLabelLayer } from '../LabelLayerContext';

/** The picked object's ring, name and orbit. */
export function ObjectMarker({ data }: { data: PopulationData }) {
  const object = useSelectionStore(s => s.objectId);
  return object === null ? null : <Marker key={object} data={data} object={object} />;
}

function Marker({ data: { index, orbits }, object }: { data: PopulationData; object: number }) {
  const frame = useFrameState();
  const layer = useLabelLayer() as RefObject<HTMLElement>;
  const stage = useStage();
  const ground = useViewStore(s => s.view === 'ground');
  const showLine = useLayers(s => orbitLinesShown(s.hidden, 'orbit').orbits);
  const line = usePopulations(s => s.names?.lines[object]);
  const name = line === undefined ? null : shortName(parseDetails(line).fullName);
  const { color } = POPULATIONS[groupOf(index, object).id];

  const orbit = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(ORBIT_POINTS * 3), 3));
    const l = new Line(geometry, new LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
    l.name = 'object-orbit';
    l.frustumCulled = false;
    l.raycast = () => undefined;
    return l;
  }, [color]);
  useEffect(() => () => { orbit.geometry.dispose(); orbit.material.dispose(); }, [orbit]);
  /** The orbit in AU, worked out again only when the date moves. */
  const path = useRef<{ jdTdb: number; au: Float64Array }>({ jdTdb: NaN, au: new Float64Array() });

  const place = useRef<Group>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  useFrame(() => {
    // The same conditions as the dots themselves.
    const shown = !ground && stage === null && frame.explore === null && inShownDates(index, frame.jdTdb);
    if (ring.current) ring.current.hidden = !shown;
    if (label.current) label.current.hidden = !shown || name === null;
    orbit.visible = shown && showLine;
    if (!shown || !place.current) return;
    const [cx, cy, cz] = frame.cameraPositionKm;
    if (path.current.jdTdb !== frame.jdTdb) path.current = { jdTdb: frame.jdTdb, au: objectOrbitAu(index, orbits, object, frame.jdTdb) };
    const { au } = path.current;
    // The line starts at the object.
    place.current.position.set(au[0]! * AU_KM - cx, au[1]! * AU_KM - cy, au[2]! * AU_KM - cz);
    if (!showLine) return;
    // Rebuilt relative to the camera, as the planets' lines are, so the line stays steady up close.
    const points = orbit.geometry.attributes.position!;
    const out = points.array;
    for (let k = 0; k < au.length; k += 3) {
      out[k] = au[k]! * AU_KM - cx;
      out[k + 1] = au[k + 1]! * AU_KM - cy;
      out[k + 2] = au[k + 2]! * AU_KM - cz;
    }
    points.needsUpdate = true;
  }, -0.5); // After the camera (-1) and before drei places the labels (0).

  return <>
    <primitive object={orbit} />
    <group ref={place}>
      <Html center zIndexRange={[20, 0]} portal={layer}>
        <div ref={ring} className="object-ring" style={{ ['--object-color' as string]: color }} />
      </Html>
      <Html center zIndexRange={[20, 0]} portal={layer}>
        <div ref={label} className="body-label is-selected is-object" data-label-id="object">
          <span className="body-label__dot" style={{ background: color, color }} />
          <span className="body-label__name">{name}</span>
        </div>
      </Html>
    </group>
  </>;
}
