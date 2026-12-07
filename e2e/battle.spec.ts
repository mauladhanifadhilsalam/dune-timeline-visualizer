import { expect, test, type Page } from '@playwright/test';
import { step, useSceneClock, type GoldenPathWindow } from './harness';

test.use({ viewport: { width: 960, height: 600 } });

/** The Battle of Arrakeen's state, read off the scene. */
function battle(page: Page): Promise<{ flying: boolean; started: boolean; blasted: boolean }> {
  return page.evaluate(() => {
    const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
    const b = props.breach as { started: boolean; blasted: boolean };
    return { flying: world.isFlying(), started: b.started, blasted: b.blasted };
  });
}

test('the Battle of Arrakeen waits for the camera before the atomics go off', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#water-of-life');
  await step(page, 6);
  // To the raid on Sietch Tabr, which takes the camera off the path and out to the sietch…
  await page.evaluate(() => (location.hash = 'sietch-tabr-raid'));
  await step(page, 6);
  const raid = await page.evaluate(() => {
    const { world, props, layer } = (window as unknown as GoldenPathWindow).__goldenPath;
    const scene = props.turnTarget('sietch-tabr-raid')!.at;
    const eye = world.camera.position;
    const aim = world.controls.target;
    return {
      flying: world.isFlying(),
      aimOff: Math.hypot(aim.x - scene.x, aim.z - scene.z),
      eyeOff: Math.hypot(eye.x - scene.x, eye.z - scene.z),
      focus: layer.focusT,
      own: layer.eventT('sietch-tabr-raid')!,
      other: layer.eventT('jamis-duel')!,
    };
  });
  expect(raid.flying).toBe(false);
  // It looks at the sietch's mouth from near enough to see the fire in it…
  expect(raid.aimOff).toBeLessThan(5);
  expect(raid.eyeOff).toBeGreaterThan(80);
  expect(raid.eyeOff).toBeLessThan(260);
  // …while the timeline stays on the raid, not on the moment whose stretch of path the sietch
  // happens to stand beside (the duel with Jamis, years before).
  expect(raid.focus).toBeCloseTo(raid.own, 4);
  expect(Math.abs(raid.own - raid.other)).toBeGreaterThan(0.02);
  await expect(page.locator('#scrubber')).toContainText('10,193');
  // …and back for the battle: nothing may start while the camera is still on its way back.
  await page.evaluate(() => (location.hash = 'battle-of-arrakeen'));
  await step(page, 0.5);
  let s = await battle(page);
  expect(s.flying).toBe(true);
  expect(s.started).toBe(false);
  for (let i = 0; i < 40 && s.flying; i++) {
    await step(page, 0.2);
    s = await battle(page);
    expect(s.started && s.flying).toBe(false);
  }
  expect(s.flying).toBe(false);
  await step(page, 0.3);
  expect((await battle(page)).started).toBe(true);
  // The charge set to go off a few seconds after the camera comes to rest.
  await expect.poll(async () => (await step(page, 1), (await battle(page)).blasted), { timeout: 60_000 }).toBe(true);
  // A guided tour stays long enough for the worms to reach the camp.
  const hold = await page.evaluate(() => (window as unknown as GoldenPathWindow).__goldenPath.props.tourHold('battle-of-arrakeen'));
  expect(hold?.seconds).toBeGreaterThan(20);
});
