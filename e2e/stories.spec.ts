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

test('the end of Paul’s reign is played out in front of the viewer, scene by scene', async ({ page }) => {
  const errors = watchErrors(page);
  await useSceneClock(page);
  await page.goto('./?e2e#messiah-conspiracy');
  await draw(page, false);
  await step(page, 3);
  type At = { group: { position: { x: number }; visible: boolean } };
  const read = () =>
    page.evaluate(() => {
      const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
      const court = props.court as { hayt: At; clock: number };
      const chamber = props.chamber as { cradle: { r: number }[]; paul: At };
      const wakes = props.wakes as { hayt: { arm: { rotation: { x: number } } }; clock: number };
      return {
        flying: world.isFlying(),
        ghola: court.hayt.group.position.x,
        given: court.clock,
        lights: chamber.cradle.map((c) => c.r > 0.5),
        inside: chamber.paul.group.visible,
        knife: -wakes.hayt.arm.rotation.x,
        woken: wakes.clock,
      };
    });
  const go = (id: string) => page.evaluate((id) => (location.hash = id), id);
  const until = (what: (s: Awaited<ReturnType<typeof read>>) => boolean) =>
    expect.poll(async () => (await step(page, 0.5), what(await read())), { timeout: 120_000 }).toBe(true);

  // The ghola stays behind the tank until the camera is there, and then walks up the hall.
  await go('court-of-muaddib');
  await until((s) => !s.flying);
  expect((await read()).ghola).toBeGreaterThan(20);
  await until((s) => s.ghola < -9);
  await expect(page.locator('.panel-quote')).toContainText('There exists a limit to the force');

  // One light, as he had foreseen; and then a second.
  await go('twins-born');
  await until((s) => s.lights[0]);
  expect((await read()).lights[1]).toBe(false);
  await until((s) => s.lights[1]);
  expect((await read()).inside).toBe(true);
  await expect(page.locator('.panel-quote')).toHaveCount(0);

  // Then he is outside, both children are there, and the knife goes up and comes down empty.
  await go('hayt-remembers');
  await until((s) => s.knife > 2);
  expect(await read()).toMatchObject({ inside: false, lights: [true, true] });
  await until((s) => s.woken > 11 && s.knife < 0.1);

  // It draws: the Guild's tank is a shader of its own.
  await go('court-of-muaddib');
  await step(page, 3);
  await draw(page, true);
  await step(page, 0.2);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});

test('the Keep is Paul’s while he reigns, and Alia’s after him', async ({ page }) => {
  await useSceneClock(page);
  // Wide enough for the Keep to stand clear of the search box: names are left out where they would clash.
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('./?e2e#paul-walks-desert');
  // Names are placed as the scene is drawn, so the last few frames of each visit are.
  const arrive = async () => {
    await draw(page, false);
    await step(page, 5);
    await draw(page, true);
    await step(page, 0.3);
  };
  await arrive();
  const keep = page.locator('.lbl-landmark.on', { hasText: 'The Keep' });
  await expect(keep).toHaveCount(1);
  await expect(keep).toContainText("Muad'Dib's seat");
  await page.evaluate(() => (location.hash = 'alia-regency'));
  await arrive();
  await expect(keep).toHaveCount(1);
  await expect(keep).toContainText("Alia's regency");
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

test('after Leto II the river fails, and then the people leave, one ship of them unseen', async ({ page }) => {
  const errors = watchErrors(page);
  await useSceneClock(page);
  await page.goto('./?e2e#famine-times');
  await draw(page, false);
  await step(page, 5);
  const shown = () =>
    page.evaluate(() => {
      const { props } = (window as unknown as GoldenPathWindow).__goldenPath;
      type Piece = { group: { visible: boolean } };
      const s = props.scattering as Piece & { hidden: { group: { position: { y: number } }; solid: { visible: boolean }[] } };
      return {
        river: (props.river as Piece).group.visible,
        famine: (props.famine as Piece).group.visible,
        leaving: s.group.visible,
        noShip: s.hidden.solid[0].visible,
        height: s.hidden.group.position.y,
      };
    });
  // The famine stands on the bank of the river he died in, so that has to be there still.
  expect(await shown()).toMatchObject({ river: true, famine: true, leaving: false });
  await draw(page, true);
  await step(page, 0.2);
  await draw(page, false);

  await page.evaluate(() => (location.hash = 'scattering'));
  await step(page, 5);
  expect(await shown()).toMatchObject({ river: false, famine: false, leaving: true });
  await expect.poll(async () => (await step(page, 0.5), (await shown()).noShip), { timeout: 120_000 }).toBe(false);
  // It went while it was in the air. The next time it is seen, it is back on the ground.
  expect((await shown()).height).toBeGreaterThan(10);
  await expect.poll(async () => (await step(page, 0.5), (await shown()).noShip), { timeout: 120_000 }).toBe(true);
  await draw(page, true);
  await step(page, 0.2);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});
