import { describe, expect, it } from 'vitest';
import { createGpuTimer, manageGpuTimer } from './gpuTimer';

const TIME_ELAPSED_EXT = 0x88bf;
const GPU_DISJOINT_EXT = 0x8fbb;
const QUERY_RESULT = 0x8866;
const QUERY_RESULT_AVAILABLE = 0x8867;

/** A fake WebGL2 context: the test marks results ready with `finish`. */
function fakeGl(opts: { extension?: boolean } = {}) {
  const ready = new Map<object, number>();
  const live = new Set<object>();
  const state = { disjoint: false, open: null as object | null, disjointOnAvailable: false, disjointReads: 0 };
  const gl = {
    QUERY_RESULT,
    QUERY_RESULT_AVAILABLE,
    getExtension: (name: string) =>
      name === 'EXT_disjoint_timer_query_webgl2' && opts.extension !== false ? { TIME_ELAPSED_EXT, GPU_DISJOINT_EXT } : null,
    createQuery: () => {
      const q = {};
      live.add(q);
      return q;
    },
    beginQuery: (_t: number, q: object) => {
      state.open = q;
    },
    endQuery: () => {
      state.open = null;
    },
    getQueryParameter: (q: object, p: number) => {
      if (p !== QUERY_RESULT_AVAILABLE) return ready.get(q);
      const isReady = ready.has(q);
      if (isReady && state.disjointOnAvailable) state.disjoint = true;
      return isReady;
    },
    getParameter: (p: number) => {
      if (p !== GPU_DISJOINT_EXT) return null;
      state.disjointReads++;
      return state.disjoint;
    },
    deleteQuery: (q: object) => {
      live.delete(q);
    },
  };
  return {
    gl: gl as unknown as WebGL2RenderingContext,
    state,
    live,
    finishAll: (ns: number) => live.forEach((q) => ready.set(q, ns)),
  };
}

describe('createGpuTimer', () => {
  it('returns null without the timer extension', () => {
    expect(createGpuTimer(fakeGl({ extension: false }).gl)).toBeNull();
  });

  it('reports a finished query once, with its label, frame and milliseconds', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl)!;
    expect(t.begin('frame')).toBe(true);
    t.end();
    t.nextFrame();
    expect(t.collect()).toEqual([]); // not ready yet
    f.finishAll(12.5e6);
    expect(t.collect()).toEqual([{ label: 'frame', frame: 0, ms: 12.5 }]);
    expect(t.collect()).toEqual([]);
  });

  it('refuses a second begin while one is open', () => {
    const t = createGpuTimer(fakeGl().gl)!;
    expect(t.begin('a')).toBe(true);
    expect(t.begin('b')).toBe(false);
  });

  it('refuses a begin when the pool is used up by unread queries', () => {
    const t = createGpuTimer(fakeGl().gl, 2)!;
    for (let i = 0; i < 2; i++) {
      expect(t.begin('x')).toBe(true);
      t.end();
    }
    expect(t.begin('x')).toBe(false);
  });

  it('drops every pending result on a disjoint event and frees the queries', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl, 2)!;
    for (let i = 0; i < 2; i++) {
      t.begin('x');
      t.end();
    }
    f.finishAll(1e6);
    f.state.disjoint = true;
    expect(t.collect()).toEqual([]);
    f.state.disjoint = false;
    expect(t.begin('x')).toBe(true);
    t.end();
    f.finishAll(2e6);
    expect(t.collect().map((s) => s.ms)).toEqual([2]);
  });

  it('drops a result when the disjoint flag turns true between availability and the read', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl, 2)!;
    for (let i = 0; i < 2; i++) {
      t.begin('x');
      t.end();
    }
    f.finishAll(1e6);
    f.state.disjointOnAvailable = true;
    expect(t.collect()).toEqual([]);
    f.state.disjointOnAvailable = false;
    f.state.disjoint = false;
    expect(t.begin('x')).toBe(true); // the pool is whole again
  });

  it('does not read the disjoint flag while nothing is pending or nothing is ready', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl)!;
    t.collect();
    t.begin('x');
    t.end();
    t.collect();
    expect(f.state.disjointReads).toBe(0);
  });

  it('frees every query on dispose', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl)!;
    t.begin('x');
    t.end();
    t.begin('still open');
    t.dispose();
    expect(f.state.open).toBeNull();
    expect(f.live.size).toBe(0);
  });

  it('keeps the original frame numbers across multiple pending samples', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl)!;
    for (let frame = 0; frame < 3; frame++) {
      expect(t.begin('frame')).toBe(true);
      t.end();
      t.nextFrame();
    }
    f.finishAll(1e6);
    expect(t.collect().map((sample) => sample.frame)).toEqual([0, 1, 2]);
  });

  it('abandons an open query: it is ended, its result is dropped and the pool is whole', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl, 1)!;
    expect(t.begin('frame')).toBe(true);
    t.abandon();
    expect(f.state.open).toBeNull();
    t.abandon(); // safe when none is open
    f.finishAll(5e6);
    expect(t.collect()).toEqual([]);
    expect(t.begin('frame')).toBe(true); // the one pooled query is back
  });
});

describe('manageGpuTimer', () => {
  it('disposes the timer on context loss and makes a whole one on restore', () => {
    const f = fakeGl();
    const canvas = new EventTarget();
    let resets = 0;
    const m = manageGpuTimer(canvas, f.gl, 2, () => resets++);
    const first = m.current!;
    first.begin('frame');
    first.end();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(m.current).toBeNull();
    expect(f.live.size).toBe(0);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(resets).toBe(1);
    const second = m.current!;
    expect(second).not.toBe(first);
    expect(second.begin('a')).toBe(true);
    second.end();
    expect(second.begin('b')).toBe(true); // pool of two is whole
    m.dispose();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(resets).toBe(1);
    expect(m.current).toBeNull();
  });
});
