import { describe, expect, it } from 'vitest';
import { computeFrame, DEFAULT_ANIMATION } from '../src/map/animation';

describe('route animation', () => {
  const stops = [0, 0.0671, 0.2585, 0.3024, 0.4998, 0.8388, 1];
  it('uses draw progress rather than cycle phase to select the active stop', () => {
    const frame = computeFrame(6000, DEFAULT_ANIMATION, stops);
    expect(frame.progress).toBeCloseTo(0.5 / 0.72);
    expect(frame.activeStop).toBe(4);
    expect(frame.pinRadii[4]).toBe(6);
    expect(frame.pinRadii[5]).toBe(0);
  });
  it('shows the complete route during its hold and fades at the end', () => {
    const held = computeFrame(10000, DEFAULT_ANIMATION, stops);
    expect(held.progress).toBe(1);
    expect(held.fade).toBe(1);
    const fading = computeFrame(11880, DEFAULT_ANIMATION, stops);
    expect(fading.fade).toBeCloseTo(1 / 3);
    expect(fading.pinRadii[0]).toBeCloseTo(2);
  });
  it('pops a reached pin then settles at the source radius', () => {
    const at = computeFrame(180, DEFAULT_ANIMATION, [0]);
    expect(at.pinRadii[0]).toBeCloseTo(9);
    expect(computeFrame(360, DEFAULT_ANIMATION, [0]).pinRadii[0]).toBe(6);
  });
  it('makes reduced motion a complete static state without a traveller or highlight', () => {
    const frame = computeFrame(11880, DEFAULT_ANIMATION, stops, true);
    expect(frame).toEqual({
      progress: 1,
      fade: 1,
      activeStop: -1,
      pinRadii: stops.map(() => 6),
      bobY: 0,
      travellerVisible: false,
    });
  });
  it('resets predictably at the next cycle and supports an empty route', () => {
    expect(computeFrame(12000, DEFAULT_ANIMATION, stops).progress).toBe(0);
    const frame = computeFrame(3000, DEFAULT_ANIMATION, []);
    expect(frame.activeStop).toBe(-1);
    expect(frame.pinRadii).toEqual([]);
    expect(frame.travellerVisible).toBe(false);
  });
});
