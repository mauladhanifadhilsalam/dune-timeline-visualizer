import { expect, test, type Page } from '@playwright/test';
import { draw, step, stepUntil, useSceneClock, watchErrors, type GoldenPathWindow } from './harness';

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

test('the Jihad leaves once, and ninety worlds burn behind it', async ({ page }) => {
  const errors = watchErrors(page);
  await useSceneClock(page);
  await page.goto('./?e2e#paul-emperor');
  await draw(page, false);
  await step(page, 3);
  const war = () =>
    page.evaluate(() => {
      const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
      const w = props.war as { playing: boolean; over: boolean; clock: number; fleet: { ships: { group: { visible: boolean } }[] } };
      return { flying: world.isFlying(), playing: w.playing, over: w.over, clock: w.clock, ships: w.fleet.ships.filter((s) => s.group.visible).length };
    });
  // It waits for the camera, its ships still on the ground.
  expect(await war()).toMatchObject({ playing: false, clock: 0, ships: 5 });
  await page.evaluate(() => (location.hash = 'muaddib-jihad'));
  await stepUntil(page, async () => (await war()).playing, 8);
  expect((await war()).flying).toBe(false);
  const { what, seconds } = await page.evaluate(() => (window as unknown as GoldenPathWindow).__goldenPath.props.tourHold('muaddib-jihad')!);
  expect(what).toContain('ninety worlds');
  // It draws, worlds alive and worlds burning: they are a shader of their own.
  await step(page, 14);
  await draw(page, true);
  await step(page, 0.2);
  await draw(page, false);
  expect((await war()).over).toBe(false);
  // By the time the tour goes on, all of them are out, and no ship has come back.
  await step(page, seconds - 14);
  expect(await war()).toMatchObject({ over: true, ships: 0 });
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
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
      const chamber = props.chamber as { group: { visible: boolean }; cradle: { r: number }[] };
      const wakes = props.wakes as { group: { visible: boolean }; hayt: { arm: { rotation: { x: number } } }; turn: { clock: number } };
      return {
        flying: world.isFlying(),
        ghola: court.hayt.group.position.x,
        given: court.clock,
        lights: chamber.cradle.map((c) => c.r > 0.5),
        inside: chamber.group.visible,
        outside: wakes.group.visible,
        knife: -wakes.hayt.arm.rotation.x,
        woken: wakes.turn.clock,
      };
    });
  const go = (id: string) => page.evaluate((id) => (location.hash = id), id);
  const until = (what: (s: Awaited<ReturnType<typeof read>>) => boolean) => stepUntil(page, async () => what(await read()));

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
  expect(await read()).toMatchObject({ inside: true, outside: false });
  await expect(page.locator('.panel-quote')).toHaveCount(0);

  // Then he is outside, on a rock of its own, and the knife goes up and comes down empty.
  await go('hayt-remembers');
  await until((s) => s.knife > 2);
  expect(await read()).toMatchObject({ inside: false, outside: true });
  await until((s) => s.woken > 11 && s.knife < 0.1);

  // It draws: the Guild's tank is a shader of its own.
  await go('court-of-muaddib');
  await step(page, 3);
  await draw(page, true);
  await step(page, 0.2);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});

test('Children of Dune is played out event by event, each waiting for the camera', async ({ page }) => {
  const errors = watchErrors(page);
  await useSceneClock(page);
  await page.goto('./?e2e#preacher-arrives');
  await draw(page, false);
  await step(page, 3);
  type Seen = { group: { position: { x: number; y: number }; rotation: { x: number }; visible: boolean } };
  const read = () =>
    page.evaluate(() => {
      const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
      const of = <T>(name: string) => props[name] as T & { group: { visible: boolean }; turn: { t: number } };
      const beasts = of<{ tigers: { body: { rotation: { x: number } } }[] }>('tigers');
      const skin = of<{ hide: Seen; boy: Seen }>('skin');
      const martyr = of<{ preacher: Seen }>('martyr');
      const aerie = of<{ alia: Seen; shadow: { mesh: { visible: boolean } } }>('aerie');
      const accession = of<{ path: { visible: boolean; scale: { x: number } } }>('accession');
      return {
        flying: world.isFlying(),
        down: beasts.tigers.filter((t) => t.body.rotation.x > 1.3).length,
        covered: skin.hide.group.visible,
        ran: skin.boy.group.position.x,
        fallen: martyr.preacher.group.rotation.x < -1.4,
        atWindow: aerie.alia.group.visible,
        shadow: aerie.shadow.mesh.visible,
        light: accession.path.visible ? accession.path.scale.x : 0,
        shown: Object.entries({ beasts, skin, martyr, aerie, accession }).filter(([, s]) => s.group.visible).map(([k]) => k),
      };
    });
  const go = (id: string) => page.evaluate((id) => (location.hash = id), id);
  const until = (what: (s: Awaited<ReturnType<typeof read>>) => boolean) => stepUntil(page, async () => what(await read()));

  // Neither tiger has come for them while the camera is on its way.
  await go('laza-tigers');
  await until((s) => !s.flying);
  expect(await read()).toMatchObject({ down: 0, shown: ['beasts'] });
  await until((s) => s.down === 2);

  await go('sandtrout-skin');
  await until((s) => !s.flying);
  expect((await read()).covered).toBe(false);
  await until((s) => s.covered && s.ran > 40);

  await go('preacher-killed');
  await until((s) => !s.flying);
  expect(await read()).toMatchObject({ fallen: false, shown: ['martyr'] });
  await until((s) => s.fallen);

  // She has gone from the window, and nobody saw her go; and then the shadow has nobody to belong to.
  await go('alia-dies');
  await until((s) => !s.flying);
  expect(await read()).toMatchObject({ atWindow: true, shadow: true });
  await until((s) => !s.atWindow);
  await until((s) => !s.shadow);

  await go('leto-ascends');
  await until((s) => !s.flying);
  expect(await read()).toMatchObject({ light: 0, shown: ['accession'] });
  await until((s) => s.light > 65);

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
  await stepUntil(page, crashed);
  expect((await heights())[1]).toBeCloseTo(landed[1], 3);
  await stepUntil(page, async () => (await heights())[1] - landed[1] > 30);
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
  await stepUntil(page, async () => !(await shown()).noShip);
  // It went while it was in the air. The next time it is seen, it is back on the ground.
  expect((await shown()).height).toBeGreaterThan(10);
  await stepUntil(page, async () => (await shown()).noShip);
  await draw(page, true);
  await step(page, 0.2);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});

test('the Lost Ones: other worlds underfoot, a desert let in, and a ship that gets away', async ({ page }) => {
  const errors = watchErrors(page);
  await useSceneClock(page);
  await page.goto('./?e2e#heretics-ghola');
  await draw(page, false);
  await step(page, 5);
  const shown = () =>
    page.evaluate(() => {
      const { layer, props } = (window as unknown as GoldenPathWindow).__goldenPath;
      type Scene = { group: { visible: boolean } };
      type Ship = Scene & { ship: { solid: { visible: boolean }[] }; berth: { position: { y: number } } };
      const scenes = ['gammu', 'matres', 'teg', 'lastWorm', 'newDesert', 'orders', 'escape', 'garden'];
      const ship = props.escape as Ship;
      return {
        scenes: scenes.filter((s) => (props[s] as Scene).group.visible),
        green: (props.grounds as { at(t: number): { green: number } }).at(layer.focusT).green,
        reach: (props.newDesert as { reach: number }).reach,
        ship: ship.ship.solid[0].visible,
        height: ship.berth.position.y,
      };
    });
  const go = async (id: string, seconds: number) => {
    await page.evaluate((id) => (location.hash = id), id);
    await step(page, seconds);
    // One frame of it drawn, for the shaders each scene brings with it.
    await draw(page, true);
    await step(page, 0.1);
    await draw(page, false);
    return shown();
  };
  const gammu = await go('heretics-ghola', 0.5);
  expect(gammu.scenes).toContain('gammu');
  expect(gammu.green).toBeGreaterThan(0.5);
  const rakis = await go('rakis-destroyed', 6);
  expect(rakis.scenes).toContain('lastWorm');
  expect(rakis.green).toBe(0);

  const orchards = await go('chapterhouse-desert', 4);
  expect(orchards.scenes).toContain('newDesert');
  await step(page, 10);
  expect((await shown()).reach).toBeGreaterThan(orchards.reach + 5);

  const field = await go('no-ship-escape', 6);
  expect(field).toMatchObject({ ship: true });
  expect(field.scenes).toContain('escape');
  // It goes from sight in the air: how high it was when it was last seen.
  let last = field;
  for (let i = 0; i < 60 && last.ship; i++) {
    await step(page, 0.5);
    const now = await shown();
    if (!now.ship) break;
    last = now;
  }
  expect((await shown()).ship).toBe(false);
  expect(last.height).toBeGreaterThan(10);

  // The last page: nothing of the other worlds in sight from it, and nothing of it from them.
  expect(field.scenes).not.toContain('garden');
  const garden = await go('daniel-and-marty', 6);
  expect(garden.scenes).toEqual(['garden']);
  expect(errors.filter((e) => /shader|program|pageerror|TypeError/i.test(e))).toEqual([]);
});
