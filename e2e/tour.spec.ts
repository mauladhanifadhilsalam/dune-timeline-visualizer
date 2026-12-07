import { expect, test } from '@playwright/test';
import { step, useSceneClock, type GoldenPathWindow } from './harness';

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
