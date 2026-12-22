import { expect, test, type Page } from '@playwright/test';
import { draw, step, useSceneClock, watchErrors, type GoldenPathWindow } from './harness';

test.use({ viewport: { width: 800, height: 520 } });

/** How the stone burner stands, read off the scene. */
function burner(page: Page): Promise<{ flying: boolean; burst: boolean; standing: boolean; pillar: boolean; flash: boolean }> {
  return page.evaluate(() => {
    const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
    const v = props.veterans as { burst: boolean } & Record<'whole' | 'pillar' | 'flash', { visible: boolean }>;
    return { flying: world.isFlying(), burst: v.burst, standing: v.whole.visible, pillar: v.pillar.visible, flash: v.flash.visible };
  });
}

/** Runs the scene until the burner goes off, checking that it waits for the camera. */
async function untilBurst(page: Page): Promise<void> {
  await useSceneClock(page);
  await page.goto('./?e2e#messiah-conspiracy');
  await draw(page, false);
  await step(page, 3);
  await page.evaluate(() => (location.hash = 'stone-burner'));
  for (let i = 0; i < 60; i++) {
    await step(page, 0.2);
    const s = await burner(page);
    expect(s.burst && s.flying).toBe(false);
    if (s.burst) return;
    expect(s.standing).toBe(true);
  }
  throw new Error('the stone burner never went off');
}

test('the stone burner goes off in front of the viewer, and brings the house down', async ({ page }) => {
  const errors = watchErrors(page);
  await untilBurst(page);
  await step(page, 0.2);
  expect(await burner(page)).toMatchObject({ standing: false, pillar: true, flash: true });
  // The flash is over in a second or so; the fire is not.
  await step(page, 1.4);
  expect(await burner(page)).toMatchObject({ standing: false, pillar: true, flash: false });
  // And it draws: its fire is a shader of its own.
  await draw(page, true);
  await step(page, 0.2);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});

test.describe('for whoever asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the stone burner burns without a flash', async ({ page }) => {
    await untilBurst(page);
    for (let i = 0; i < 6; i++) {
      expect((await burner(page)).flash).toBe(false);
      await step(page, 0.2);
    }
    expect((await burner(page)).pillar).toBe(true);
  });
});

test('one of the raiders’ carriers is brought down at Sietch Tabr, and one gets away', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#sietch-tabr-raid');
  await draw(page, false);
  await step(page, 4);
  const heights = () =>
    page.evaluate(() => {
      const { props } = (window as unknown as GoldenPathWindow).__goldenPath;
      return (props.raid as { carriers: { ship: { group: { position: { y: number } } } }[] }).carriers.map((c) => c.ship.group.position.y);
    });
  const landed = await heights();
  expect(landed).toHaveLength(2);
  const crashed = () => page.evaluate(() => ((window as unknown as GoldenPathWindow).__goldenPath.props.raid as { crashed: boolean }).crashed);
  // The first is up and down again while the second still waits for its men.
  await expect.poll(async () => (await step(page, 0.5), await crashed()), { timeout: 120_000 }).toBe(true);
  expect((await heights())[1]).toBeCloseTo(landed[1], 3);
  await expect.poll(async () => (await step(page, 0.5), (await heights())[1] - landed[1]), { timeout: 120_000 }).toBeGreaterThan(30);
  expect(await crashed()).toBe(true);
});
