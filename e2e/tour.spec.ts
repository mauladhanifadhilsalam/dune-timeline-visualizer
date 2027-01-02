import { expect, test } from '@playwright/test';
import { draw, step, stepUntil, useSceneClock, type GoldenPathWindow } from './harness';

test.use({ viewport: { width: 960, height: 600 } });

test('the guided tour stays at a landing until it has played out, and says why', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#gom-jabbar');
  await step(page, 4);
  const held = await page.evaluate(() => {
    const { props } = (window as unknown as GoldenPathWindow).__goldenPath;
    return ['atreides-arrive', 'fall-of-arrakeen'].map((id) => props.tourHold(id)?.seconds ?? 0);
  });
  // Three frigates a few seconds apart, ten seconds each to come down: far longer than a usual stop.
  for (const s of held) expect(s).toBeGreaterThan(15);

  // From the gom jabbar the tour's next stop is the Atreides arriving on Arrakis.
  await page.keyboard.press(' ');
  const title = page.locator('.panel-title');
  const landing = 'House Atreides takes Arrakis';
  await expect(title).toHaveText(landing);
  await step(page, 3);
  const hint = page.locator('#hint');
  await expect(hint).toHaveClass(/\bon\b/);
  await expect(hint).toContainText('until the Atreides frigates are down');

  // The ring round the Tour button fills as the stay runs out.
  const progress = () => page.evaluate(() => Number(document.querySelector<HTMLElement>('#btn-tour')!.style.getPropertyValue('--tour-progress')));
  const early = await progress();
  await step(page, 6);
  const later = await progress();
  expect(later).toBeGreaterThan(early);
  expect(later).toBeLessThan(1);

  // Still there well past an ordinary stop's six and a half seconds…
  await expect(title).toHaveText(landing);
  // …and on once the landing is done, to the Duke's rescue of a harvester crew, which holds the
  // tour too, until the worm has the machine.
  await step(page, held[0]);
  await expect(title).toHaveText('The Duke saves a harvester crew');
  await expect(hint).toContainText('until the worm has taken the harvester');
  // Stopping the tour takes the hint away.
  await page.keyboard.press(' ');
  await step(page, 1);
  await expect(hint).not.toHaveClass(/\bon\b/);
});

test('choosing an event yourself ends the tour', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#gom-jabbar');
  await step(page, 4);
  const tour = page.locator('#btn-tour');
  const title = page.locator('.panel-title');
  await page.keyboard.press(' ');
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  // Still on the way to the tour's next stop, the card's own "Later" is pressed.
  await step(page, 0.8);
  await page.locator('.nav-next').click();
  await expect(tour).toHaveAttribute('aria-pressed', 'false');
  const chosen = await title.textContent();
  // The tour neither carries on from there nor leaves its hint behind.
  await step(page, 30);
  await expect(title).toHaveText(chosen!);
  await expect(page.locator('#hint')).not.toHaveClass(/\bon\b/);
});

test('the tour says when it has run out of stops', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#no-ship-escape');
  await step(page, 4);
  const tour = page.locator('#btn-tour');
  await page.keyboard.press(' ');
  await expect(page.locator('.panel-title')).toHaveText('Daniel and Marty');
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  // The ride there, then long enough to read its card: some fourteen seconds for 45 words.
  await step(page, 11);
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  await step(page, 7);
  await expect(tour).toHaveAttribute('aria-pressed', 'false');
  const hint = page.locator('#hint');
  await expect(hint).toHaveClass(/\bon\b/);
  await expect(hint).toHaveText('The tour ends here.');
});

test('on the tour the right arrow moves on to the next stop, the left arrow ends it', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#first-worm-ride');
  await step(page, 4);
  const tour = page.locator('#btn-tour');
  const title = page.locator('.panel-title');
  await page.keyboard.press(' ');
  await expect(title).toHaveText('Paul drinks the Water of Life');
  // Before the camera has even arrived, on to the stop after: the raid on Sietch Tabr.
  await step(page, 0.6);
  await page.keyboard.press('ArrowRight');
  await expect(title).toHaveText("Raid on Sietch Tabr; Paul's son is killed");
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  // At rest there, again, well before its stay is up.
  await step(page, 6);
  await page.keyboard.press('ArrowRight');
  await expect(title).toHaveText('Battle of Arrakeen');
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(tour).toHaveAttribute('aria-pressed', 'false');
  await expect(title).toHaveText("Raid on Sietch Tabr; Paul's son is killed");
});

test('looking round does not stop the tour, on the ride or at a stop', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#jamis-duel');
  await draw(page, false);
  await step(page, 4);
  const tour = page.locator('#btn-tour');
  const title = page.locator('.panel-title');
  const look = () =>
    page.evaluate(() => {
      const { world } = (window as unknown as GoldenPathWindow).__goldenPath;
      const [e, a] = [world.camera.position, world.controls.target];
      const stay = Number(document.querySelector<HTMLElement>('#btn-tour')!.style.getPropertyValue('--tour-progress'));
      return { flying: world.isFlying(), aim: [a.x, a.z], bearing: Math.atan2(e.x - a.x, e.z - a.z), stay };
    });
  const drag = async (by: number) => {
    await page.mouse.move(300, 420);
    await page.mouse.down();
    for (let i = 1; i <= 4; i++) {
      await page.mouse.move(300 + (by * i) / 4, 420);
      await step(page, 0.1);
    }
  };
  await page.keyboard.press(' ');
  const first = await title.textContent();
  await step(page, 0.8);

  // On the way there: the ride goes on, and the view has been turned from it.
  const setOff = await look();
  await drag(160);
  await page.mouse.up();
  // (The camera eases into a drag.)
  await step(page, 0.5);
  const riding = await look();
  expect(riding.flying).toBe(true);
  expect(Math.hypot(riding.aim[0] - setOff.aim[0], riding.aim[1] - setOff.aim[1])).toBeGreaterThan(3);
  expect(Math.abs(riding.bearing - setOff.bearing)).toBeGreaterThan(0.3);
  await stepUntil(page, async () => !(await look()).flying, 12);
  await step(page, 1);
  const there = await look();
  expect(there.stay).toBeGreaterThan(0);
  expect(there.stay).toBeLessThan(0.5);

  // At the stop: the stay goes on running out, and the tour then goes on by itself…
  await drag(-160);
  await page.mouse.up();
  await step(page, 0.5);
  const turned = await look();
  expect(Math.abs(turned.bearing - there.bearing)).toBeGreaterThan(0.3);
  expect(turned.stay).toBeGreaterThan(there.stay);
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  await expect(title).toHaveText(first!);
  // …though not out of the hands of someone still looking round.
  await drag(120);
  await stepUntil(page, async () => (await look()).stay === 1);
  await step(page, 2);
  await expect(title).toHaveText(first!);
  await page.mouse.up();
  await step(page, 0.3);
  await expect(title).not.toHaveText(first!);
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
});

test('the tour goes into a new novel by way of what it asks', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#paul-emperor');
  await draw(page, false);
  await step(page, 4);
  const tour = page.locator('#btn-tour');
  const title = page.locator('.panel-title');
  const door = page.locator('#threshold');
  // The last of Dune; the tour's next stop is the first of Dune Messiah.
  await page.keyboard.press(' ');
  await expect(door).toBeVisible();
  await expect(door).toContainText('What is left of a man who already knows how it ends?');
  await expect(door).toContainText('Frank Herbert');
  // The card waits behind it, and the tour stays long enough to read it, counting down.
  await expect(page.locator('#panel')).toBeHidden();
  await step(page, 8);
  await expect(door).toBeVisible();
  // Stopping the tour there leaves things as they were.
  await page.keyboard.press(' ');
  await expect(door).toBeHidden();
  await expect(tour).toHaveAttribute('aria-pressed', 'false');
  await expect(title).toHaveText('Paul takes the Lion Throne');
  // Left alone, it opens by itself.
  await page.keyboard.press(' ');
  await expect(door).toBeVisible();
  await step(page, 32);
  await expect(door).toBeHidden();
  await expect(title).toHaveText("Muad'Dib's Jihad");
  await expect(tour).toHaveAttribute('aria-pressed', 'true');
  // Within the novel there is no other.
  await page.keyboard.press('ArrowRight');
  await expect(door).toBeHidden();
  await expect(title).toHaveText("The conspiracy against Muad'Dib");
});

test('a card says what its moment means, and leads along the thread and to what its novel asks', async ({ page }) => {
  await useSceneClock(page);
  await page.goto('./?e2e#stone-burner');
  await draw(page, false);
  await step(page, 3);
  const door = page.locator('#threshold');
  await expect(page.locator('.panel-idea')).toContainText('a reading · 2 of 4');
  await page.locator('.panel-idea .link-btn').click();
  await expect(page.locator('.panel-title')).toHaveText('The Peace of Leto');
  await page.locator('.chip-novel').click();
  await expect(door).toContainText('What would you give up to be safe?');
  await door.getByRole('button', { name: 'Back' }).click();
  await expect(door).toBeHidden();
  await expect(page.locator('.panel-title')).toHaveText('The Peace of Leto');
});
