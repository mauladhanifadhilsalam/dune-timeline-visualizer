/** What the scene gives up, a step at a time, on a machine that cannot keep up with it. */
export interface Detail {
  /** Share of the screen's own resolution it is drawn at. */
  resolution: number;
  shadows: boolean;
}

/**
 * Each step, and how slow (milliseconds a frame) things must be for it to be worth taking: below
 * about 45 frames a second a ride along the path stops looking smooth, and a slightly softer
 * picture is the better bargain; the shadows and half the sharpness are only given up for more.
 */
const STEPS: (Detail & { over: number })[] = [
  { resolution: 1, shadows: true, over: 0 },
  { resolution: 0.75, shadows: true, over: 21 },
  { resolution: 0.75, shadows: false, over: 28 },
  { resolution: 0.5, shadows: false, over: 30 },
];

/** Frames in a sample: enough that a stutter, or a scene being got ready, is not taken for the rule. */
const SAMPLE = 60;
/** Frames must take less than this share of the time they took at first, or nothing was gained. */
const WORTH = 0.9;

/**
 * Watches how long frames really take and steps the detail down when they stay slow. It does not
 * step back up when they are quick again: a picture that sharpens and softens by turns is worse than
 * one that is a little soft. But where giving things up gains nothing (a laptop saving its battery
 * draws thirty frames a second whatever is in them) it gives them all back, once and for all.
 */
export class Pace {
  private readonly frames: number[] = [];
  private slow = 0;
  private step = 0;
  private last = NaN;
  /** Milliseconds a frame before anything was given up. */
  private first = 0;
  private judged = true;
  private over = false;
  /** Milliseconds a frame lately takes; 0 until enough have been counted. */
  typical = 0;

  /** Count a frame at `now` (milliseconds); returns the new detail when it has just changed. */
  frame(now: number): Detail | null {
    const took = now - this.last;
    this.last = now;
    if (!(took > 0)) return null;
    this.frames.push(took);
    if (this.frames.length < SAMPLE) return null;
    const middle = this.frames.sort((a, b) => a - b)[SAMPLE >> 1];
    this.frames.length = 0;
    this.typical = middle;
    if (this.over) return null;

    const next = STEPS[this.step + 1];
    if (next && middle > next.over) {
      // Twice running, and not on the strength of the first sample, which has a scene to get ready.
      if (++this.slow < 2) return null;
      this.slow = 0;
      if (this.step === 0) this.first = middle;
      this.judged = false;
      return STEPS[++this.step];
    }
    this.slow = 0;
    if (this.judged) return null;
    this.judged = true;
    if (middle < this.first * WORTH) return null;
    this.over = true;
    this.step = 0;
    return STEPS[0];
  }

  /** The page was away (a hidden tab draws nothing): start counting afresh. */
  rest(): void {
    this.last = NaN;
    this.frames.length = 0;
  }
}
