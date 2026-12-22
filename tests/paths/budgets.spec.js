// Limits from docs/HANDOFF.md that a redesign may not make worse.
// Only the ones a test can measure fairly are here. Speed on real phones and laptops still has to be checked by hand.
const { test, expect, openApp, settle } = require('./app');

const drawCalls = async page => { await settle(page); return page.evaluate(() => window.__t.scene.stats().calls); };

// A draw call is one "draw this shape" order to the graphics card. Fewer orders means a smoother picture on weak devices.
test('the 3D view stays under 300 draw calls', async ({ page }) => {
  await openApp(page);
  expect(await drawCalls(page), 'stack, at rest').toBeLessThan(300);

  await page.evaluate(() => window.__t.scene.open(1));
  expect(await drawCalls(page), 'stack, spread open').toBeLessThan(300);

  // The most there is to draw: a class with a long chain behind it, and every line switched on.
  const pickMath = async () => {
    await page.keyboard.press('/');
    await page.keyboard.type('MATH 1551');
    await page.keyboard.press('Enter');
    await expect(page.locator('#side')).toContainText('Differential Calculus');
  };
  await page.locator('#lines').selectOption('all');
  await pickMath();
  expect(await drawCalls(page), 'stack, a class picked, all lines').toBeLessThan(300);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Flat', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flat', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await pickMath();
  expect(await drawCalls(page), 'flat, a class picked, all lines').toBeLessThan(300);
});

test('the page stops drawing when nothing moves', async ({ page }) => {
  // Count how often the page asks the browser for a new frame. A page at rest should ask for none, which saves battery.
  await page.addInitScript(() => {
    window.framesAsked = 0;
    const real = window.requestAnimationFrame;
    window.requestAnimationFrame = fn => { window.framesAsked++; return real.call(window, fn); };
  });
  const frames = () => page.evaluate(() => window.framesAsked);
  // Wait until two seconds pass with no new frame. The opening animation takes about ten seconds to fully wind down.
  const goQuiet = async label => {
    let last = await frames(), quietSince = Date.now();
    await expect.poll(async () => { const now = await frames(); if (now !== last) { last = now; quietSince = Date.now(); } return Date.now() - quietSince; },
      { message: `still drawing ${label}`, timeout: 30_000, intervals: [500] }).toBeGreaterThan(2000);
    return last;
  };

  await page.goto('/');
  await page.waitForFunction(() => window.__t);
  const atRest = await goQuiet('after opening');
  expect(atRest, 'it did draw the opening').toBeGreaterThan(0);

  // Moving the cursor over the 3D view wakes it up, and then it goes quiet again. The welcome card sits in the middle, so stay left of it.
  await page.mouse.move(180, 300);
  await page.mouse.move(300, 380, { steps: 6 });
  await expect.poll(frames, { message: 'moving the cursor draws again' }).toBeGreaterThan(atRest);
  await goQuiet('after the cursor stopped');
});
