import { describe, expect, it } from 'vitest';
import { Pace, type Detail } from './pace';

/** Run `n` frames of `ms` each from where the clock stands; returns every change of detail. */
function run(pace: Pace, clock: { now: number }, n: number, ms: number): Detail[] {
  const out: Detail[] = [];
  for (let i = 0; i < n; i++) {
    clock.now += ms;
    const d = pace.frame(clock.now);
    if (d) out.push(d);
  }
  return out;
}

describe('pace', () => {
  it('leaves the detail alone while frames keep up, stutters and all', () => {
    const pace = new Pace();
    const clock = { now: 0 };
    for (let k = 0; k < 40; k++) {
      expect(run(pace, clock, 24, 17)).toEqual([]);
      expect(run(pace, clock, 1, 900)).toEqual([]);
    }
  });

  it('steps down while they stay slow, resolution first, and never past the last step', () => {
    const pace = new Pace();
    const steps = run(pace, { now: 0 }, 2000, 90);
    expect(steps.map((s) => [s.resolution, s.shadows])).toEqual([
      [0.75, true],
      [0.75, false],
      [0.5, false],
    ]);
  });

  it('stops where frames keep up again, and does not step back up', () => {
    const pace = new Pace();
    const clock = { now: 0 };
    expect(run(pace, clock, 130, 60)).toHaveLength(1);
    expect(run(pace, clock, 2000, 16)).toEqual([]);
  });

  it('does not count the time a hidden page was away', () => {
    const pace = new Pace();
    const clock = { now: 0 };
    for (let k = 0; k < 400; k++) {
      expect(run(pace, clock, 5, 17)).toEqual([]);
      clock.now += 60_000;
      pace.rest();
    }
  });
});
