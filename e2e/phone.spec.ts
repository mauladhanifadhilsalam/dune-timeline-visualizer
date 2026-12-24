import { expect, test } from '@playwright/test';
import { draw, step, useSceneClock, type GoldenPathWindow } from './harness';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('on a phone the card is a short sheet that folds down to a bar', async ({ page }) => {
  await page.goto('./#jamis-duel');
  const panel = page.locator('#panel');
  await expect(panel).toBeVisible();
  await expect(page.locator('.panel-title')).toContainText('Jamis');

  // A sheet over the bottom of the screen, about a quarter of it, so the scene stays in view.
  const open = (await panel.boundingBox())!;
  expect(open.height).toBeLessThanOrEqual(844 * 0.32);
  expect(open.y + open.height).toBeGreaterThan(844 - 40);
  // The timeline bar steps aside while a card is open.
  await expect(page.locator('#scrubber')).toHaveCSS('visibility', 'hidden');

  // The handle folds it down to a bar with the event's name, and back up.
  await page.tap('.sheet-handle');
  await expect(panel).toHaveClass(/is-collapsed/);
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeLessThan(100);
  await expect(page.locator('.sheet-peek')).toContainText('Jamis');
  await page.tap('.sheet-handle');
  await expect(panel).not.toHaveClass(/is-collapsed/);
  await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(150);
});

test('on a phone the picture slides over for a scene that stands to one side of its light', async ({ page }) => {
  test.setTimeout(240_000);
  await useSceneClock(page);
  await page.goto('./?e2e#paul-born');
  await draw(page, false);
  // Left of the light, right of it, and one that is in view as it is.
  for (const id of ['murbella-unites', 'daniel-and-marty', 'residency-dinner', 'heretics-ghola', 'jamis-duel']) {
    await page.evaluate((id) => (location.hash = id), id);
    await step(page, 6);
    // The labels are put in place when a frame is drawn.
    await draw(page, true);
    await step(page, 0.3);
    await draw(page, false);
    const { seen, label, size } = await page.evaluate((id) => {
      const { world, props } = (window as unknown as GoldenPathWindow).__goldenPath;
      const xs = props.sceneSamples(id).flatMap((s) => s.points.map((p) => p.clone().project(world.camera).x));
      const box = document.querySelector('.lbl-event.is-selected.on')?.getBoundingClientRect();
      return { seen: xs.filter((x) => Math.abs(x) <= 1).length / xs.length, label: box && [box.left, box.right], size: innerWidth };
    }, id);
    expect(seen, `${id}: how much of its scene is in the frame`).toBeGreaterThanOrEqual(0.6);
    expect(label, `${id}: its label`).toBeTruthy();
    expect(label![0], `${id}: its label's left`).toBeGreaterThanOrEqual(0);
    expect(label![1], `${id}: its label's right`).toBeLessThanOrEqual(size);
  }
});
