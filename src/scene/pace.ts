/** What the scene gives up, a step at a time, on a machine that cannot keep up with it. */
export interface Detail {
  /** Share of the screen's own resolution it is drawn at. */
  resolution: number;
  shadows: boolean;
}

const STEPS: Detail[] = [
  { resolution: 1, shadows: true },
  { resolution: 0.75, shadows: true },
  { resolution: 0.75, shadows: false },
  { resolution: 0.5, shadows: false },
];

/** Slower than this many milliseconds a frame, and the ride along the path no longer looks smooth. */
const SLOW = 36;
/** Frames in a sample: enough that a stutter, or a scene being got ready, is not taken for the rule. */
const SAMPLE = 60;

/**
 * Watches how long frames really take and steps the detail down when they stay slow. It only ever
 * steps down: a picture that sharpens and softens by turns is worse than one that is a little soft.
 */
export class Pace {
  private readonly frames: number[] = [];
  private slow = 0;
  private step = 0;
  private last = NaN;

  /** Count a frame at `now` (milliseconds); returns the new detail when it has just changed. */
  frame(now: number): Detail | null {
    const took = now - this.last;
    this.last = now;
    if (!(took > 0) || this.step === STEPS.length - 1) return null;
    this.frames.push(took);
    if (this.frames.length < SAMPLE) return null;
    const middle = this.frames.sort((a, b) => a - b)[SAMPLE >> 1];
    this.frames.length = 0;
    this.slow = middle > SLOW ? this.slow + 1 : 0;
    // Twice running, and not on the strength of the first sample, which has the shaders to build.
    if (this.slow < 2) return null;
    this.slow = 0;
    return STEPS[++this.step];
  }

  /** The page was away (a hidden tab draws nothing): start counting afresh. */
  rest(): void {
    this.last = NaN;
    this.frames.length = 0;
  }
}
