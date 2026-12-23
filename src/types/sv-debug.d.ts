interface Window {
  /** Dev-only: whether the current effects stack owns a streak effect. */
  __svStreaks?: () => boolean;
  /** Dev-only: names of the effects in each composer pass, in render order (e2e assembly checks). */
  __svPasses?: () => string[][];
  /** Dev-only: the current EffectComposer instance, so e2e tests can tell a rebuild from a kept composer. */
  __svComposer?: () => object | null;
  /** Dev-only: live WebGL resource counts for leak tests. */
  __svRenderInfo?: () => { textures: number; geometries: number; programs: number };
  /** Dev-only: the Explore interior on show (view, progress, focus, offsets...), so tests can wait for a transition to end. */
  __svExplore?: () => { bodyId: string; view: string; progress: number; focus: number; offsets: number[]; planeOffset: number } | null;
  /** Dev-only: where the camera controllers are, so tests can check the pivot and zoom rather than the pressed button. */
  __svCamera?: () => { view: string; targetId: string; distanceKm: number };
  /** Dev-only: the frame-cost summary (GPU, CPU, programs and textures per frame). `perPass` turns per-pass GPU timing on or off (it replaces the frame query); `reset` clears the log after reading. `latestGpuMs` is the GPU time Auto reads now. */
  __svFrameCost?: (opts?: { perPass?: boolean; reset?: boolean }) => import('../render/frameCost').FrameCostSummary & { latestGpuMs: number | null };
}
