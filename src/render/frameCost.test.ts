import { describe, expect, it } from 'vitest';
import { createFrameCostLog, MAX_GPU_MS, STALE_GPU_FRAMES, type FrameCost } from './frameCost';

const cost = (over: Partial<FrameCost> = {}): FrameCost => ({ gpuMs: null, cpuMs: 5, programsAdded: 0, texturesAdded: 0, ...over });

describe('createFrameCostLog', () => {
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
