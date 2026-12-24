import type { Page } from '@playwright/test';

/**
 * A fake clock the scene runs on: the app animates from `performance.now()`, so each step is one
 * frame of exactly that many seconds however slow the software renderer is, and every run sees
 * the same frames. Call before the page loads.
 */
export async function useSceneClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

/** Run the scene forward, a tenth of a second per frame. */
export async function step(page: Page, seconds: number): Promise<void> {
  for (let i = 0; i < Math.round(seconds * 10); i++) await page.clock.fastForward(100);
}

/**
 * Run the scene forward until something is so, looking every half second of it, and fail if it
 * takes longer than any scene does. (`expect.poll` would wait as long again between looks.)
 */
export async function stepUntil(page: Page, ready: () => Promise<boolean>, most = 90): Promise<void> {
  for (let t = 0; t < most; t += 0.5) {
    await step(page, 0.5);
    if (await ready()) return;
  }
  throw new Error(`it had not come about after ${most} seconds of the scene: ${ready}`);
}

/**
 * Stops the drawing, or starts it again: the scene runs on just the same. Software rendering takes
 * most of a second a frame, so a test that only waits for something to happen need not pay for it.
 */
export async function draw(page: Page, on: boolean): Promise<void> {
  await page.evaluate((on) => {
    const world = (window as unknown as GoldenPathWindow).__goldenPath.world as { render(): void };
    // Its own method is on the class: an empty one on the object hides it, and deleting that brings it back.
    if (on) delete (world as Partial<typeof world>).render;
    else world.render = () => {};
  }, on);
}

/** Collects uncaught errors and console errors or warnings, so a test can insist there were none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
  });
  return errors;
}

interface Xyz {
  x: number;
  y: number;
  z: number;
}

/** What `?e2e` exposes, typed as loosely as the tests use it. */
export interface GoldenPathWindow {
  __goldenPath: {
    world: {
      render(): void;
      isFlying(): boolean;
      camera: { position: Xyz };
      controls: { target: Xyz };
      renderer: { domElement: HTMLCanvasElement };
    };
    layer: {
      focusT: number;
      eventT(id: string): number | null;
      labels: { el: HTMLElement; obj: { position: { clone(): { project(c: unknown): Xyz } }; center: { x: number } } }[];
    };
    props: {
      sceneSamples(id: string): { kind: string; points: { clone(): { project(c: unknown): { x: number; y: number; z: number } } }[] }[];
      tourHold(id: string): { what: string; seconds: number } | null;
      turnTarget(id: string): { at: Xyz } | null;
      [k: string]: unknown;
    };
    res: { events: { id: string; importance: number }[] };
  };
}
