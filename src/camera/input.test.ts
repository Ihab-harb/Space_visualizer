// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createPointerInput } from './input';

describe('createPointerInput', () => {
  it('keeps Studio motion paused while a pointer is held between moves and releases it on cancellation', () => {
    const canvas = document.createElement('canvas');
    const input = createPointerInput();
    const detach = input.attach(canvas);
    expect(input.pointerDown()).toBe(false);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7 }));
    expect(input.consume().rotateX).toBe(0);
    expect(input.pointerDown()).toBe(true);
    canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 7 }));
    expect(input.pointerDown()).toBe(false);
    detach();
  });
  it('zooms when the wheel is used over a label on top of the canvas', () => {
    const scene = document.createElement('div');
    const canvas = document.createElement('canvas');
    const label = document.createElement('button');
    scene.append(canvas, label);
    document.body.append(scene);
    const input = createPointerInput();
    const detach = input.attach(canvas, scene);
    label.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    expect(input.consume().zoom).toBe(100);
    detach();
    label.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
    expect(input.consume().zoom).toBe(0);
  });
});
