import { describe, expect, it } from 'vitest';
import { createGpuTimer } from './gpuTimer';

const TIME_ELAPSED_EXT = 0x88bf;
const GPU_DISJOINT_EXT = 0x8fbb;
const QUERY_RESULT = 0x8866;
const QUERY_RESULT_AVAILABLE = 0x8867;

/** A fake WebGL2 context: the test marks results ready with `finish`. */
function fakeGl(opts: { extension?: boolean } = {}) {
  const ready = new Map<object, number>();
  const live = new Set<object>();
  const state = { disjoint: false, open: null as object | null };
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
    getQueryParameter: (q: object, p: number) => (p === QUERY_RESULT_AVAILABLE ? ready.has(q) : ready.get(q)),
    getParameter: (p: number) => (p === GPU_DISJOINT_EXT ? state.disjoint : null),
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

  it('frees every query on dispose', () => {
    const f = fakeGl();
    const t = createGpuTimer(f.gl)!;
    t.begin('x');
    t.end();
    t.dispose();
    expect(f.live.size).toBe(0);
  });
});
