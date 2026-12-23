import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Line, LineBasicMaterial, LineDashedMaterial } from 'three';
import type { Catalog } from '../../core/catalog/catalog';
import type { TrajectoryArc } from '../../core/catalog/schema';
import { distance, length, type Vec3 } from '../../core/math/vec3';
import { arcState, nearCentre } from '../../core/spacecraft/path';
import { craftPlace, lastBelow, loopWindow, planetLine, sunLine, type FlightLine, type PlaceAt } from '../../core/spacecraft/flightLine';
import type { Craft } from '../../state/spacecraftStore';
import { useViewStore } from '../../state/viewStore';
import { useFrameState } from '../FrameStateContext';
import { pixelsPerRadian } from '../scaleMode';

/** From closer to the planet than this share of its distance from the Sun, the path shown is the one round the planet. */
const PLANET_VIEW_SHARE = 0.1;
/** Extra points either side of the marker, each half as far away in time, so that the line runs through it at any zoom. */
const NEAR_POINTS = 14;
const DASH_PX = 7;

interface Drawn { line: FlightLine; place: PlaceAt; from: number; to: number; centreKm: Vec3 }

/** The path of one spacecraft: bright behind it, faint ahead, dashed where it is a prediction. */
export function FlightPath({ body, catalog }: { body: Craft; catalog: Catalog }) {
  const frame = useFrameState();
  const { orbit } = body;
  const top = useViewStore(s => s.view === 'top');

  const paths = useMemo(() => {
    const place = craftPlace(orbit, catalog);
    const loops = new Map<TrajectoryArc, ReturnType<typeof planetLine>>();
    return {
      sun: { line: sunLine(orbit, place), place },
      // Built on the first look at that planet.
      planet: (arc: TrajectoryArc) => {
        let line = loops.get(arc);
        if (!line) loops.set(arc, line = planetLine(orbit, arc));
        return line;
      },
    };
    // The bodies' models do not change; another spacecraft's path arriving must not rebuild this one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orbit, catalog.ephemerisTables]);

  const drawing = useMemo(() => {
    const group = new Group();
    group.name = `flight-${body.id}`;
    const color = body.display.color;
    const make = (dashed: boolean) => {
      const line = new Line(new BufferGeometry(), dashed ? new LineDashedMaterial({ color, transparent: true }) : new LineBasicMaterial({ color, transparent: true }));
      line.frustumCulled = false;
      group.add(line);
      return line;
    };
    return { group, past: make(false), ahead: make(false), pastPredicted: make(true), aheadPredicted: make(true), positions: new Float32Array(0), lengths: new Float32Array(0) };
  }, [body.id, body.display.color]);
  const lines = useMemo(() => [drawing.past, drawing.ahead, drawing.pastPredicted, drawing.aheadPredicted], [drawing]);
  useEffect(() => () => { for (const line of lines) { line.geometry.dispose(); line.material.dispose(); } }, [lines]);

  /** Room for `count` points, shared by the four lines. */
  const reserve = (count: number) => {
    if (drawing.positions.length >= count * 3) return;
    const size = Math.ceil(count * 1.25);
    drawing.positions = new Float32Array(size * 3);
    drawing.lengths = new Float32Array(size);
    const position = new BufferAttribute(drawing.positions, 3).setUsage(DynamicDrawUsage);
    const lineDistance = new BufferAttribute(drawing.lengths, 1).setUsage(DynamicDrawUsage);
    for (const line of lines) {
      // A geometry keeps its old buffers on the graphics card until it is disposed.
      line.geometry.dispose();
      line.geometry.setAttribute('position', position);
      line.geometry.setAttribute('lineDistance', lineDistance);
    }
  };

  const choose = (): Drawn | null => {
    const jd = frame.jdTdb;
    const { validFromJdTdb: start } = orbit.table;
    // Nothing before the launch. After the end the path stays, without a marker.
    if (frame.explore !== null || jd < start) return null;
    const near = nearCentre(orbit, jd);
    const centreKm = near && jd <= orbit.table.validToJdTdb ? frame.bodyPositionsKm.get(near.centreId) : undefined;
    if (near && centreKm && distance(centreKm, frame.cameraPositionKm) < PLANET_VIEW_SHARE * length(centreKm)) {
      const line = paths.planet(near);
      return { line, place: at => arcState(orbit.path!, near, at)?.positionKm ?? null, centreKm, ...loopWindow(line, jd) };
    }
    const { line, place } = paths.sun;
    return line && { line, place, from: 0, to: line.jdsTdb.length - 1, centreKm: [0, 0, 0] };
  };

  useFrame(() => {
    const drawn = choose();
    drawing.group.visible = drawn !== null;
    if (!drawn) return;
    const { line, place, from, to, centreKm } = drawn;
    const jd = frame.jdTdb, camera = frame.cameraPositionKm;
    reserve(to - from + 2 + 2 * NEAR_POINTS);
    const { positions, lengths } = drawing;
    const ox = centreKm[0] - camera[0], oy = centreKm[1] - camera[1], oz = centreKm[2] - camera[2];
    let n = 0;
    const put = (x: number, y: number, z: number, km: number) => {
      positions[n * 3] = x + ox; positions[n * 3 + 1] = y + oy; positions[n * 3 + 2] = z + oz;
      lengths[n++] = km;
    };
    const vertex = (i: number) => put(line.positionsKm[i * 3]!, line.positionsKm[i * 3 + 1]!, line.positionsKm[i * 3 + 2]!, line.lengthsKm[i]!);
    const last = Math.min(to, lastBelow(line.jdsTdb, jd));
    const inside = last >= from && last < to;
    const predicted = orbit.predictedFromJdTdb ?? Infinity;
    let firstPredicted = -1;
    const stored = (i: number) => { if (firstPredicted < 0 && line.jdsTdb[i]! >= predicted) firstPredicted = n; vertex(i); };
    for (let i = from; i <= last; i++) stored(i);
    let marker = n - 1;
    if (inside) {
      const t0 = line.jdsTdb[last]!, t1 = line.jdsTdb[last + 1]!;
      const origin: Vec3 = [line.positionsKm[last * 3]!, line.positionsKm[last * 3 + 1]!, line.positionsKm[last * 3 + 2]!];
      const extra = (at: number) => { const p = place(at); if (p) put(p[0], p[1], p[2], line.lengthsKm[last]! + distance(origin, p)); };
      for (let k = 1; k <= NEAR_POINTS; k++) extra(jd - (jd - t0) / 2 ** k);
      extra(jd);
      marker = n - 1;
      for (let k = NEAR_POINTS; k >= 1; k--) extra(jd + (t1 - jd) / 2 ** k);
    }
    for (let i = Math.max(from, last + 1); i <= to; i++) stored(i);
    const split = firstPredicted < 0 ? n - 1 : Math.max(0, firstPredicted - 1);
    const range = (target: Line, a: number, b: number) => { target.visible = b > a; target.geometry.setDrawRange(a, b - a + 1); };
    range(drawing.past, 0, Math.min(marker, split));
    range(drawing.pastPredicted, split, marker);
    range(drawing.ahead, marker, split);
    range(drawing.aheadPredicted, Math.max(marker, split), n - 1);
    const { position, lineDistance } = drawing.past.geometry.attributes as { position: BufferAttribute; lineDistance: BufferAttribute };
    for (const [attribute, size] of [[position, 3], [lineDistance, 1]] as const) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * size);
      attribute.needsUpdate = true;
    }
    // Dashes keep about the same size on screen. Doubling steps stop them sliding during a zoom.
    const craftKm = frame.bodyPositionsKm.get(body.id) ?? centreKm;
    const kmPerPx = Math.max(distance(craftKm, camera), 1) / pixelsPerRadian(frame.viewportHeightPx, frame.fovRad);
    const dash = 2 ** Math.round(Math.log2(DASH_PX * kmPerPx));
    for (const dashed of [drawing.pastPredicted, drawing.aheadPredicted]) {
      const material = dashed.material as LineDashedMaterial;
      material.dashSize = dash;
      material.gapSize = dash * 0.8;
    }
    const bright = top ? 1 : 0.9, faint = top ? 0.55 : 0.35;
    drawing.past.material.opacity = drawing.pastPredicted.material.opacity = bright;
    drawing.ahead.material.opacity = drawing.aheadPredicted.material.opacity = faint;
  });

  return <primitive object={drawing.group} />;
}
