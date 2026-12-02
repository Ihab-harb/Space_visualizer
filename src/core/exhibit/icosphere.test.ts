import { describe, expect, it } from 'vitest';
import { surfaceDirection } from '../frames/surfacePoint';
import { cross, dot, sub, type Vec3 } from '../math/vec3';
import { exhibitSphere, faceAt, faceCentroidLonLat, icosphere, vertexLonLat, vertexNeighbours } from './icosphere';

describe('Exhibit icosphere', () => {
  it('numbers base vertices and faces in the four specified rings', () => {
    const s = icosphere(0);
    expect(s.positions.length).toBe(12 * 3);
    expect(s.faces.length).toBe(20 * 3);
    expect([...s.positions.slice(0, 3)]).toEqual([0, 0, 1]);
    expect([...s.positions.slice(-3)]).toEqual([0, 0, -1]);
    const lat = Math.atan(0.5) * 180 / Math.PI;
    expect(vertexLonLat(s, 1).latDeg).toBeCloseTo(lat, 10);
    expect(vertexLonLat(s, 1).lonDeg).toBeCloseTo(0, 10);
    expect(vertexLonLat(s, 6).latDeg).toBeCloseTo(-lat, 10);
    expect(vertexLonLat(s, 6).lonDeg).toBeCloseTo(36, 10);
    expect([0, 5, 10, 15].map(f => [...s.faces.slice(3*f, 3*f+3)])).toEqual([[0,1,2], [1,6,2], [6,7,2], [11,7,6]]);
  });

  it('forms a closed outward-facing unit surface with stable vertex and face IDs', () => {
    const s = exhibitSphere();
    expect(exhibitSphere()).toBe(s);
    expect(s.positions.length).toBe(10242 * 3);
    expect(s.faces.length).toBe(20480 * 3);
    const point = (v: number): Vec3 => [s.positions[3*v]!, s.positions[3*v+1]!, s.positions[3*v+2]!];
    let error = 0, minWinding = Infinity, checksum = 0x811c9dc5;
    const hashWord = (n: number) => {
      for (let byte = 0; byte < 4; byte++) {
        checksum = Math.imul(checksum ^ ((n >>> (8 * byte)) & 255), 0x01000193);
      }
    };
    for (const c of s.positions) hashWord(Math.round(c * 1e9));
    for (const i of s.faces) hashWord(i);
    expect(checksum >>> 0).toBe(0xbd8c4f05);
    for (let v=0; v<s.positions.length/3; v++) error = Math.max(error, Math.abs(Math.hypot(...point(v))-1));
    const edges = new Map<number, number>();
    for (let i=0; i<s.faces.length; i+=3) {
      const a=s.faces[i]!, b=s.faces[i+1]!, c=s.faces[i+2]!;
      minWinding = Math.min(minWinding, dot(cross(sub(point(b),point(a)),sub(point(c),point(a))),point(a)));
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        const edge = Math.min(u,v)*10242+Math.max(u,v);
        edges.set(edge,(edges.get(edge)??0)+1);
      }
    }
    expect(error).toBeLessThan(1e-12);
    expect(minWinding).toBeGreaterThan(0);
    expect(edges.size).toBe(30720);
    expect(new Set(edges.values())).toEqual(new Set([2]));
    const neighbours=vertexNeighbours(s);
    expect(neighbours.every((list,v)=>list.length===(v<12?5:6) && list.every(n=>neighbours[n]!.includes(v)))).toBe(true);
  });

  it('locates every face centre and vertex, including the poles and longitude seam', () => {
    const s=exhibitSphere();
    let centreError=0, vertexError=0, directionError=0;
    for(let f=0; f<s.faces.length/3; f++) {
      const {latDeg,lonDeg}=faceCentroidLonLat(s,f);
      const hit=faceAt(s,latDeg,lonDeg);
      if(hit.face!==f) throw Error('Incorrect centre for face '+f);
      for(const w of hit.bary) centreError=Math.max(centreError,Math.abs(w-1/3));
    }
    for(let v=0; v<s.positions.length/3; v++) {
      const {latDeg,lonDeg}=vertexLonLat(s,v);
      const hit=faceAt(s,latDeg,lonDeg);
      const corner=s.faces.subarray(3*hit.face,3*hit.face+3).indexOf(v);
      if(corner<0) throw Error('Incorrect face at vertex '+v);
      vertexError=Math.max(vertexError,Math.abs(hit.bary[corner]!-1));
      const xyz=surfaceDirection(latDeg,lonDeg);
      for(let k=0;k<3;k++) directionError=Math.max(directionError,Math.abs(xyz[k]!-s.positions[3*v+k]!));
    }
    expect(centreError).toBeLessThan(1e-6);
    expect(vertexError).toBeLessThan(1e-9);
    expect(directionError).toBeLessThan(1e-9);
  });
});
