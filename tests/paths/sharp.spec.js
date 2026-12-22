// Words in the 3D view have to be sharp. The owner asked for sharper text and nothing else, so these tests guard two things.
//
// 1. The view is drawn with every pixel the screen has. Only while the camera is turned, slid or zoomed, and only on a computer
//    that cannot keep that smooth, it draws fewer. Hovering never changes it, and at rest the picture is whole again.
// 2. Making the words sharper did not change how they look. When one class is picked, the classes that step back
//    fade the way they always have.
const { test, expect, openApp, settle } = require('./app');

const stats = page => page.evaluate(() => window.__t.scene.stats());
// Tell the view that this many frames in a row each took this long. It is how the tests stand in for a slow or a quick computer.
const frames = (page, howMany, msEach) => page.evaluate(([n, ms]) => { for (let i = 0; i < n; i++) window.__t.scene.pace(ms); }, [howMany, msEach]);

test.describe('on a screen like a MacBook, with two pixels for every point', () => {
  test.use({ deviceScaleFactor: 2 });

  test('a quick computer always draws every pixel, and one that is not quick lowers the count only as far as it helps', async ({ page }) => {
    await openApp(page);
    const full = (await stats(page)).full;
    expect(full, 'the screen has two pixels for every point').toBe(2);

    // Ten seconds of the camera moving at 60 frames a second. Nothing to fix, so nothing changes.
    await frames(page, 600, 16);
    expect((await stats(page)).dpr, 'quick frames keep full resolution').toBe(full);

    // 25 frames a second at full resolution, and 66 once there are fewer pixels to draw. This is a computer that fewer pixels help.
    await frames(page, 14, 40);
    const low = (await stats(page)).dpr;
    expect(low, 'slow frames while the camera moves lower the resolution a step').toBeLessThan(full);
    expect(low, 'and only one step').toBeGreaterThan(full * .8);
    await frames(page, 60, 15);
    expect((await stats(page)).dpr, 'once frames are quick it stops there').toBe(low);

    // Quick frames bring it back up a step at a time. Each step waits longer than the one before, so allow up to 15 minutes of them.
    const back = await page.evaluate(() => { const s = window.__t.scene; let n = 0; while (s.stats().dpr < s.stats().full && n++ < 56000) s.pace(16); return s.stats().dpr; });
    expect(back, 'quick frames bring the resolution back').toBe(full);
  });

  test('a browser that holds itself to 30 frames a second keeps every pixel', async ({ page }) => {
    await openApp(page);
    const full = (await stats(page)).full;
    // A browser saving battery draws 30 frames a second however little there is to draw. Fewer pixels cannot help, so the view must end up back at full and stay there.
    await frames(page, 600, 33);
    const s = await stats(page);
    expect(s.dpr, 'full resolution').toBe(full);
    expect(s.capped, 'it has worked out that resolution is not what holds the frames back').toBe(true);
    await frames(page, 600, 33);
    expect((await stats(page)).dpr, 'and it does not try again').toBe(full);
  });

  test('hovering never changes the resolution, and the picture is whole again the moment the camera stops', async ({ page }) => {
    await openApp(page);
    const full = (await stats(page)).full, points = await page.evaluate(() => document.querySelector('#cv').clientWidth);
    const pixels = () => page.evaluate(() => document.querySelector('#cv').width);
    await frames(page, 14, 40);
    await frames(page, 40, 15);
    expect((await stats(page)).dpr, 'this is now a computer that draws fewer pixels while the camera moves').toBeLessThan(full);

    // Wake the view the way a hover does and watch every frame. The canvas must hold two pixels for every point the whole time. Switching back and forth here is what made the screen flicker.
    const seen = await page.evaluate(() => new Promise(done => { const c = document.querySelector('#cv'), w = new Set(), t0 = performance.now(); window.__t.scene.wake(.5); const look = () => { w.add(c.width); performance.now() - t0 < 900 ? requestAnimationFrame(look) : done([...w]); }; requestAnimationFrame(look); }));
    expect(seen, 'every frame of a hover is drawn with every pixel').toEqual([points * 2]);

    // Zoom with the wheel. While the camera moves the canvas is smaller. When it comes to rest it is whole again.
    const box = await page.locator('#cv').boundingBox(), at = [box.x + 260, box.y + box.height - 180];
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, at), 'the mouse is over the 3D view').toBe('cv');
    await page.mouse.move(...at);
    await page.mouse.wheel(0, -300);
    await expect.poll(pixels, { message: 'while the camera moves, fewer pixels', intervals: [40] }).toBeLessThan(points * 2);
    // Coming to rest takes about 40 frames. A test machine that draws 3D with software can take 15 seconds or more over those,
    // and 30 was not always enough. The wait ends the moment the picture is whole, so a long limit costs nothing on a quick one.
    await expect.poll(pixels, { message: 'at rest, every pixel', timeout: 80_000 }).toBe(points * 2);
  });
});

test('the speed readout shows only when the address ends in #speed', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#speed')).toHaveCount(0);
  await page.goto('/#speed');
  await page.reload();
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  await expect(page.locator('#speed')).toContainText(/\d+ frames a second while moving\. \d+ by \d+ pixels\./);
});

// On December 21, 2026 a round of look changes went in with the sharper text: bigger names, words that stay strong, words that turn light on a dark tile.
// The owner turned all of it down. A class that steps back fades its words with it, the same way in light and in dark.
for (const scheme of ['light', 'dark']) {
  test.describe(`in ${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test('the words on a class that steps back fade with it, as they always have', async ({ page }) => {
      await openApp(page);
      await page.keyboard.press('/');
      await page.keyboard.type('BMED 2110');
      await page.keyboard.press('Enter');
      await expect(page.locator('#side')).toContainText('Conservation Principles');
      await settle(page);

      const tiles = await page.evaluate(() => window.__t.m().cs.map(c => ({ id: c.id, ...window.__t.scene.look(c.id) })).filter(t => t.dim !== undefined));
      const back = tiles.filter(t => t.dim > .8), front = tiles.filter(t => t.dim < .05);
      expect(back.length, 'some classes step back').toBeGreaterThan(10);
      expect(front.length, 'the picked class and the ones next to it stay in front').toBeGreaterThan(2);
      for (const t of back) expect(t.words, `${t.id} has stepped back, so its words are faint`).toBeCloseTo(1 - t.dim * .72, 2);
      for (const t of front) expect(t.words, `${t.id} is in front, so its words are at full strength`).toBeGreaterThan(.95);
    });
  });
}
