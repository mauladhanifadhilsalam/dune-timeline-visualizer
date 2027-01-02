import { describe, expect, it } from 'vitest';
import { Pace, type Detail } from './pace';

/** Run `n` frames from where the clock stands, each as long as `ms` says; returns every change of detail. */
function run(pace: Pace, clock: { now: number }, n: number, ms: number | ((d: Detail) => number)): Detail[] {
  const out: Detail[] = [];
  let at: Detail = { resolution: 1, shadows: true };
  for (let i = 0; i < n; i++) {
    clock.now += typeof ms === 'number' ? ms : ms(at);
    const d = pace.frame(clock.now);
    if (d) out.push((at = d));
  }
  return out;
}
const said = (steps: Detail[]) => steps.map((s) => [s.resolution, s.shadows]);

/** A machine that takes `full` milliseconds over a whole picture, a tenth of it for the shadows. */
const machine = (full: number) => (d: Detail) => full * (0.1 + (d.shadows ? 0.1 : 0) + 0.8 * d.resolution ** 2);

describe('pace', () => {
  it('leaves the detail alone while frames keep up, stutters and all', () => {
    const pace = new Pace();
    const clock = { now: 0 };
    for (let k = 0; k < 40; k++) {
      expect(run(pace, clock, 24, 17)).toEqual([]);
      expect(run(pace, clock, 1, 900)).toEqual([]);
    }
    expect(pace.typical).toBe(17);
  });

  it('gives up a little sharpness, and no more, where that is enough', () => {
    expect(said(run(new Pace(), { now: 0 }, 2000, machine(27)))).toEqual([[0.75, true]]);
  });

  it('steps down while frames stay slow, resolution first, and never past the last step', () => {
    expect(said(run(new Pace(), { now: 0 }, 3000, machine(120)))).toEqual([
      [0.75, true],
      [0.75, false],
      [0.5, false],
    ]);
  });

  it('gives it all back, for good, where giving it up gains nothing', () => {
    const pace = new Pace();
    const clock = { now: 0 };
    // A battery saver's thirty frames a second, and a processor that is the slow part.
    expect(said(run(pace, clock, 3000, 33.4)).at(-1)).toEqual([1, true]);
    expect(run(pace, clock, 3000, 33.4)).toEqual([]);
    expect(said(run(new Pace(), { now: 0 }, 3000, 24))).toEqual([[0.75, true], [1, true]]);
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
