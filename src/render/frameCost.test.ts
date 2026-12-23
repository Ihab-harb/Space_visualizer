import { describe, expect, it } from 'vitest';
import { createFrameCostLog, MAX_GPU_MS, STALE_GPU_FRAMES, type FrameCost } from './frameCost';

const cost = (over: Partial<FrameCost> = {}): FrameCost => ({ gpuMs: null, cpuMs: 5, programsAdded: 0, texturesAdded: 0, ...over });

describe('createFrameCostLog', () => {
  it('reuses slots and drops GPU queries for frames that have already left', () => {
    const log = createFrameCostLog(4);
    for (let f = 0; f < 10; f++) log.push(f, cost());
    log.setGpu(5, 100);
    expect(log.summary().gpu).toBeNull();
    log.setGpu(9, 7);
    expect(log.summary().cpu.frames).toBe(4);
    expect(log.latestGpuMs()).toBe(7);
    log.clear();
    log.setGpu(9, 13);
    log.push(10, cost());
    expect(log.summary().gpu).toBeNull();
  });

  it('keeps a fixed window without shifting the entries for every frame', () => {
    const log = createFrameCostLog(1200);
    const sample = cost();
    const shift = Array.prototype.shift;
    let shifts = 0;
    try {
      Array.prototype.shift = function () {
        shifts++;
        return shift.call(this);
      };
      for (let f = 0; f < 10_000; f++) log.push(f, sample);
    } finally {
      Array.prototype.shift = shift;
    }
    expect(shifts).toBe(0);
    expect(log.summary().cpu.frames).toBe(1200);
  });

  it('associates late GPU samples correctly when frame numbers skip', () => {
    const log = createFrameCostLog(3);
    for (const frame of [2, 8, 10, 11]) log.push(frame, cost());
    log.setGpu(2, 500);
    log.setGpu(8, 350);
    expect(log.summary().longFrames.map((entry) => entry.frame)).toEqual([8]);
    expect(log.latestGpuMs()).toBe(350);
  });
  it('takes a late GPU time and reports the source as the timer', () => {
    const log = createFrameCostLog();
    for (let f = 0; f < 3; f++) log.push(f, cost());
    log.setGpu(1, 40);
    const s = log.summary();
    expect(s.source).toBe('gpu-timer');
    expect(s.gpu?.medianMs).toBe(40);
    expect(s.cpu.frames).toBe(3);
  });

  it('falls back to the CPU when no GPU time arrived', () => {
    const log = createFrameCostLog();
    log.push(0, cost());
    const s = log.summary();
    expect(s.source).toBe('cpu');
    expect(s.gpu).toBeNull();
  });

  it('lists a long frame with its compiles and uploads', () => {
    const log = createFrameCostLog();
    log.push(0, cost());
    log.push(1, cost({ cpuMs: 300, programsAdded: 2, texturesAdded: 1 }));
    log.push(2, cost());
    log.setGpu(2, 260);
    expect(log.summary().longFrames).toEqual([
      { frame: 1, cpuMs: 300, gpuMs: null, programsAdded: 2, texturesAdded: 1 },
      { frame: 2, cpuMs: 5, gpuMs: 260, programsAdded: 0, texturesAdded: 0 },
    ]);
  });

  it('knows the newest GPU time', () => {
    const log = createFrameCostLog();
    expect(log.latestGpuMs()).toBeNull();
    log.push(0, cost());
    log.push(1, cost());
    log.setGpu(0, 10);
    log.setGpu(1, 20);
    expect(log.latestGpuMs()).toBe(20);
    log.setGpu(0, 11);
    expect(log.latestGpuMs()).toBe(20);
  });

  it('keeps the last `capacity` frames', () => {
    const log = createFrameCostLog(3);
    for (let f = 0; f < 5; f++) log.push(f, cost({ cpuMs: f }));
    const s = log.summary();
    expect(s.cpu.frames).toBe(3);
    expect(s.cpu.maxMs).toBe(4);
    log.setGpu(0, 99); // already dropped: ignored
    expect(log.summary().gpu).toBeNull();
  });

  it('medians the per-pass times and clears', () => {
    const log = createFrameCostLog();
    for (const ms of [1, 2, 9]) log.addPass('0:RenderPass', ms);
    expect(log.summary().perPassMs).toEqual({ '0:RenderPass': 2 });
    log.clear();
    expect(log.summary().perPassMs).toEqual({});
    expect(log.summary().cpu.frames).toBe(0);
  });

  it('returns no latest GPU time once the timer has stalled', () => {
    const log = createFrameCostLog();
    log.push(0, cost());
    log.setGpu(0, 12);
    for (let f = 1; f <= STALE_GPU_FRAMES; f++) log.push(f, cost());
    expect(log.latestGpuMs()).toBe(12);
    log.push(STALE_GPU_FRAMES + 1, cost());
    expect(log.latestGpuMs()).toBeNull();
  });

  it('ignores a bogus GPU time', () => {
    const log = createFrameCostLog();
    log.push(0, cost());
    log.push(1, cost());
    log.setGpu(0, MAX_GPU_MS + 1);
    log.setGpu(1, 8);
    log.addPass('0:RenderPass', 960_768);
    const s = log.summary();
    expect(s.gpu?.frames).toBe(1);
    expect(s.gpu?.maxMs).toBe(8);
    expect(s.perPassMs).toEqual({});
    expect(s.longFrames).toEqual([]);
    expect(log.latestGpuMs()).toBe(8);
  });
});
