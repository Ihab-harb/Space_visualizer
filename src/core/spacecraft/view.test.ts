import { describe, expect, it } from 'vitest';
import { DEG } from '../math/angles';
import { dot, normalize, scale, sub, type Vec3 } from '../math/vec3';
import { closeView } from './view';

const craft: Vec3 = [7e8, 1e8, 0];
const toward = ({ azDeg, elDeg }: { azDeg: number; elDeg: number }): Vec3 =>
  [Math.cos(elDeg * DEG) * Math.cos(azDeg * DEG), Math.cos(elDeg * DEG) * Math.sin(azDeg * DEG), Math.sin(elDeg * DEG)];
const toSun = normalize(scale(craft, -1));

describe('the side a close-up is seen from', () => {
  it('is sunlit, with the light from the side', () => {
    const angle = Math.acos(dot(toward(closeView(craft, toSun, 'earth')), toSun)) / DEG;
    expect(angle).toBeGreaterThan(25);
    expect(angle).toBeLessThan(65);
  });
  it('looks past the edge of a Sun shield, from above', () => {
    const view = closeView(craft, toSun, 'sun');
    expect(Math.abs(dot(toward(view), toSun))).toBeLessThan(0.3);
    expect(view.elDeg).toBeGreaterThan(20);
  });
  it('has a near body behind the craft when that side is lit', () => {
    const body: Vec3 = [craft[0] + 3e5, craft[1] + 1e5, 0];
    expect(dot(toward(closeView(craft, toSun, 'earth', body)), normalize(sub(body, craft)))).toBeLessThan(-0.7);
  });
  it('does not go to the dark side for a body that stands before the Sun', () => {
    const body: Vec3 = [craft[0] - 3e5, craft[1] - 4e4, 0];
    expect(dot(toward(closeView(craft, toSun, 'earth', body)), toSun)).toBeGreaterThan(-0.5);
  });
});
