import { describe, expect, it } from 'vitest';
import { slideAside } from './framing';

/** A phone, 390 by 844, with the event's light in the middle of it. */
const phone = (...scenes: { xs: number[]; weight: number }[]) => slideAside(scenes, 195, 390, 844);
const scene = (from: number, to: number, weight = 1) => ({ xs: Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8), weight });

describe('the slide of the picture on a narrow frame', () => {
  it('brings in a scene cut off by the edge, on either side', () => {
    for (const s of [scene(-120, 100), scene(290, 510)]) {
      const dx = phone(s);
      for (const x of s.xs) {
        expect(x + dx).toBeGreaterThan(20);
        expect(x + dx).toBeLessThan(370);
      }
    }
  });

  it('stays put for a scene already in view, for none at all, and on a wide frame', () => {
    expect(phone(scene(60, 330))).toBe(0);
    expect(phone()).toBe(0);
    expect(phone({ xs: [], weight: 1 })).toBe(0);
    expect(slideAside([scene(-120, 100)], 440, 880, 760)).toBe(0);
  });

  it('never loses the light to win a scene', () => {
    for (const s of [scene(-900, -500), scene(900, 1400)]) {
      const light = 195 + phone(s);
      expect(light).toBeGreaterThanOrEqual(40);
      expect(light).toBeLessThanOrEqual(350);
    }
  });

  it('goes to the scene that matters more when it cannot have both', () => {
    const [left, right] = [scene(-200, 0), scene(390, 590)];
    expect(phone({ ...left, weight: 3 }, right)).toBeGreaterThan(0);
    expect(phone(left, { ...right, weight: 3 })).toBeLessThan(0);
  });
});
