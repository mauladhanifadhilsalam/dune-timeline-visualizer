import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1000, height: 600 } });

interface Watched {
  __linked: string[];
}

/**
 * The page stands still while a shader is built that is needed there and then, for a good part of a
 * second each on Windows, so a ride must find those of the scenes it passes built already.
 */
test('a ride through new scenes has no shaders of theirs left to build', async ({ page }) => {
  await page.addInitScript(() => {
    const linked: string[] = ((window as unknown as Watched).__linked = []);
    const gl = WebGL2RenderingContext.prototype;
    const kind = new WeakMap<WebGLShader, string>();
    const of = new WeakMap<WebGLProgram, string>();
    const { shaderSource, attachShader, linkProgram } = gl;
    gl.shaderSource = function (shader, text) {
      kind.set(shader, /#define SHADER_TYPE (\w+)/.exec(text)?.[1] ?? '');
      shaderSource.call(this, shader, text);
    };
    gl.attachShader = function (program, shader) {
      of.set(program, kind.get(shader) ?? '');
      attachShader.call(this, program, shader);
    };
    gl.linkProgram = function (program) {
      linked.push(of.get(program) ?? '');
      linkProgram.call(this, program);
    };
  });
  // Surfaces that the light falls on: by far the longest to build, and nearly all a scene is made of.
  const surfaces = () => page.evaluate(() => (window as unknown as Watched).__linked.filter((k) => k === 'MeshStandardMaterial').length);

  await page.goto('./#water-of-life');
  await expect(page.locator('.stage.is-drawn')).toBeAttached({ timeout: 60_000 });
  const ready = await surfaces();

  for (const [id, name] of [['court-of-muaddib', 'The court of Muad'], ['rakis-destroyed', 'Rakis']]) {
    await page.evaluate((id) => (location.hash = id), id);
    await expect(page.locator('.panel-title')).toContainText(name);
    // Its name stands over its light once the camera is there to see it.
    await expect(page.locator('.lbl-event.is-selected.on')).toBeVisible({ timeout: 90_000 });
    await page.waitForTimeout(2000);
  }
  expect(await surfaces(), 'built on the way').toBe(ready);
});
