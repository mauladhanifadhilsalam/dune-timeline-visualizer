import { describe, expect, it } from 'vitest';
import { WAR_SEEN, WORLDS, strewn } from './jihad';

describe('the ninety worlds', () => {
  const worlds = strewn();

  it('are ninety, as Paul counts them', () => {
    expect(WORLDS).toBe(90);
    expect(worlds).toHaveLength(90);
  });

  it('hang clear of the ground and of one another', () => {
    worlds.forEach((a, i) => {
      expect(a.at.y - a.r).toBeGreaterThan(8);
      for (const b of worlds.slice(i + 1)) expect(a.at.distanceTo(b.at)).toBeGreaterThan(a.r + b.r);
    });
  });

  it('burn one at a time at first, the largest alone, and then faster than they can be counted', () => {
    const [first, second] = worlds;
    expect(Math.max(...worlds.map((w) => w.r))).toBe(first.r);
    expect(second.dies - first.dies).toBeGreaterThan(2);
    const between = (a: number, b: number) => worlds.filter((w) => w.dies >= a && w.dies < b).length;
    const last = Math.max(...worlds.map((w) => w.dies));
    expect(between(last - 3, last + 0.01)).toBeGreaterThan(40);
    // The tour stays until the last of them has burned out.
    expect(WAR_SEEN).toBeGreaterThan(last + 3);
  });
});
