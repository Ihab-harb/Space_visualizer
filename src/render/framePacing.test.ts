import { describe, expect, it, vi } from 'vitest';
import { createFramePacer, installPacing, pacingWanted, takeAutoFrameMs } from './framePacing';
import { createAutoQuality } from './autoQuality';

describe('frame pacing', () => {
  it('runs only when the timer is known to be missing', () => {
    expect(pacingWanted('unknown')).toBe(false);
    expect(pacingWanted('present')).toBe(false);
    expect(pacingWanted('missing')).toBe(true);
  });

  it('checks and releases signalled fences without waiting on the GPU', () => {
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3, UNSIGNALED: 4,
      fenceSync: vi.fn(() => ({ ready: false })),
      getSyncParameter: vi.fn((f: { ready: boolean }) => f.ready ? 3 : 4),
      deleteSync: vi.fn(), flush: vi.fn(), clientWaitSync: vi.fn(),
    };
    const pacer = createFramePacer(gl as unknown as WebGL2RenderingContext, { maxInFlight: 2 });
    expect(pacer.shouldRender()).toBe(true);
    for (let i = 0; i < 3; i++) pacer.afterRender();
    expect(gl.flush).toHaveBeenCalledTimes(3);
    expect(pacer.shouldRender()).toBe(false);
    const first = gl.fenceSync.mock.results[0]!.value;
    first.ready = true;
    expect(pacer.shouldRender()).toBe(true);
    expect(gl.deleteSync).toHaveBeenCalledWith(first);
    pacer.dispose();
    pacer.dispose();
    expect(gl.deleteSync).toHaveBeenCalledTimes(3);
    expect(gl.clientWaitSync).not.toHaveBeenCalled();
  });

  it('wraps the render call, preserving its receiver and time step, and restores it', () => {
    const calls: string[] = [];
    const render = vi.fn(function (this: { name: string }, delta?: number) { calls.push(`${this.name} ${delta}`); });
    const composer = { name: 'composer', render };
    const pacer = { shouldRender: vi.fn(() => false), afterRender: () => { calls.push('fenced'); }, dispose: vi.fn() };
    const restore = installPacing(composer, pacer, new EventTarget());
    composer.render(0.1);
    expect(calls).toEqual([]);
    pacer.shouldRender.mockReturnValue(true);
    composer.render(0.2);
    expect(calls).toEqual(['composer 0.2', 'fenced']);
    restore();
    expect(composer.render).toBe(render);
  });

  it('feeds Auto one interval per submitted frame and resumes RAF sampling after cleanup', () => {
    const canvas = new EventTarget();
    const composer = { render() {} };
    let at = 0;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => at);
    const controller = createAutoQuality('high');
    // A 60 Hz RAF submitting one actual frame in four.
    let tick = 0;
    const pacer = { shouldRender: () => tick % 4 === 0, afterRender() {}, dispose() {} };
    expect(takeAutoFrameMs(canvas, 16)).toBe(16);
    const restore = installPacing(composer, pacer, canvas);
    try {
      for (; tick < 300; tick++) {
        at = tick * 16;
        composer.render();
        const ms = takeAutoFrameMs(canvas, 16);
        if (tick === 0 || tick % 4 !== 0) expect(ms).toBeNull();
        else {
          expect(ms).toBe(64);
          controller.sample(ms!, at);
        }
        expect(takeAutoFrameMs(canvas, 16)).toBeNull();
      }
      expect(controller.level).toBe('medium');
      canvas.dispatchEvent(new Event('webglcontextlost'));
      at += 5000;
      composer.render();
      expect(takeAutoFrameMs(canvas, 16)).toBeNull();
    } finally {
      restore();
      now.mockRestore();
    }
    expect(takeAutoFrameMs(canvas, 16)).toBe(16);
  });
});
