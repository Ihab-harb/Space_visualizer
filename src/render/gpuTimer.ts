export interface GpuSample {
  label: string;
  /** The frame counter when the query was begun (see `nextFrame`). */
  frame: number;
  ms: number;
}

export interface GpuTimer {
  /** Starts timing `label`. False (and nothing timed) while a query is open or every pooled query is unread. */
  begin(label: string): boolean;
  end(): void;
  /** Ends a query still open and drops its result (a frame that threw before its end). Safe when none is open. */
  abandon(): void;
  /** Call once per frame, after that frame's queries have ended. */
  nextFrame(): void;
  /** The finished results, oldest first; their queries go back to the pool. A disjoint event drops them all. */
  collect(): GpuSample[];
  dispose(): void;
}

interface Pending {
  query: WebGLQuery;
  label: string;
  frame: number;
}

/**
 * GPU time per label from `EXT_disjoint_timer_query_webgl2`, or null where the browser does not offer it.
 * Queries cannot nest, so only one is open at a time. Results arrive a few frames after the work.
 */
export function createGpuTimer(gl: WebGL2RenderingContext, poolSize = 16): GpuTimer | null {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
  } | null;
  if (!ext) return null;

  const free: WebGLQuery[] = [];
  let created = 0;
  let open: Pending | null = null;
  let pending: Pending[] = [];
  let frame = 0;

  const take = (): WebGLQuery | null => {
    const reused = free.pop();
    if (reused) return reused;
    if (created >= poolSize) return null;
    const q = gl.createQuery();
    if (!q) return null;
    created++;
    return q;
  };

  return {
    begin(label) {
      if (open) return false;
      const query = take();
      if (!query) return false;
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      open = { query, label, frame };
      return true;
    },
    end() {
      if (!open) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      pending.push(open);
      open = null;
    },
    abandon() {
      if (!open) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      free.push(open.query);
      open = null;
    },
    nextFrame() {
      frame++;
    },
    collect() {
      // Nothing pending: nothing to read, and no reason to touch the disjoint flag.
      if (pending.length === 0) return [];
      const out: GpuSample[] = [];
      const waiting: Pending[] = [];
      let disjointChecked = false;
      for (const p of pending) {
        if (!gl.getQueryParameter(p.query, gl.QUERY_RESULT_AVAILABLE)) {
          waiting.push(p);
          continue;
        }
        // The extension's pattern: availability first, then the disjoint flag, then the result. The flag is read once per
        // call, after the first finished query (reading it clears it, and it covers every query finished before it).
        if (!disjointChecked) {
          disjointChecked = true;
          if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
            for (const q of pending) free.push(q.query);
            pending = [];
            return [];
          }
        }
        out.push({ label: p.label, frame: p.frame, ms: (gl.getQueryParameter(p.query, gl.QUERY_RESULT) as number) / 1e6 });
        free.push(p.query);
      }
      pending = waiting;
      return out;
    },
    dispose() {
      if (open) gl.endQuery(ext.TIME_ELAPSED_EXT);
      for (const p of [...pending, ...(open ? [open] : [])]) gl.deleteQuery(p.query);
      for (const q of free) gl.deleteQuery(q);
      pending = [];
      open = null;
      free.length = 0;
    },
  };
}

/**
 * A timer that survives a WebGL context loss. R3F keeps the same `gl` across a restore, so the timer's queries die with the
 * context and must be made again: dispose on `webglcontextlost`, create on `webglcontextrestored` (then `onRestore`, so the
 * caller can reset its frame counters).
 */
export function manageGpuTimer(canvas: EventTarget, gl: WebGL2RenderingContext, poolSize: number, onRestore: () => void) {
  let timer = createGpuTimer(gl, poolSize);
  const lost = () => {
    timer?.dispose();
    timer = null;
  };
  const restored = () => {
    timer?.dispose();
    timer = createGpuTimer(gl, poolSize);
    onRestore();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return {
    get current(): GpuTimer | null {
      return timer;
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      lost();
    },
  };
}
