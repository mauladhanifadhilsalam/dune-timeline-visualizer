/**
 * A scene's own clock. It waits at its opening until the camera has come to rest at its event, so
 * that nothing is missed on the way there, and then runs: over and over, or once, and stays as it ended.
 */
export class Turn {
  private clock = 0;
  private begun = false;

  constructor(
    /** Seconds until it begins again, or until it is over. */
    readonly long: number,
    private readonly once = false,
  ) {}

  /** Seconds into it. `shown`: whether the scene is there at all; when it is not, it goes back to its opening. */
  at(dt: number, shown: boolean, arrived: boolean): number {
    if (!shown) {
      this.clock = 0;
      this.begun = false;
      return 0;
    }
    if (arrived) this.begun = true;
    if (this.begun) this.clock += dt;
    return this.once ? Math.min(this.clock, this.long) : this.clock % this.long;
  }
}
