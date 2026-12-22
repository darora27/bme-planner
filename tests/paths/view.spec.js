// How the 3D view is framed. Two things the owner asked for on December 21, 2026.
//
// 1. Flat is one row of semesters. It used to break into two rows whenever the window was not wide enough,
//    which happened on a laptop as soon as a card was open.
// 2. Zoom stops at a closest and a farthest point, so the plan cannot shrink to a dot or blow up past one tile.
const { test, expect, openApp, settle } = require('./app');

// How many rows the semester panels sit in, counted from where each one lands on screen.
const rows = async page => {
  await settle(page);
  const ys = await page.evaluate(() => window.__t.m().terms.map(t => window.__t.scene.panelScreen(t)).filter(Boolean).map(p => p[1]));
  expect(ys.length, 'every semester has a panel').toBeGreaterThanOrEqual(8);
  return new Set(ys.map(y => Math.round(y / 20))).size;
};
const flat = async page => {
  await page.getByRole('button', { name: 'Flat', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flat', exact: true })).toHaveAttribute('aria-pressed', 'true');
};

test('flat is one row of semesters, with a card open and in a narrow window too', async ({ page }) => {
  await openApp(page);
  await flat(page);
  expect(await rows(page), 'flat at laptop size').toBe(1);

  // Picking a class opens its card, which takes room from the view. The row must not break in two.
  await page.keyboard.press('/');
  await page.keyboard.type('BMED 2110');
  await page.keyboard.press('Enter');
  await expect(page.locator('#side')).toContainText('Conservation Principles');
  expect(await rows(page), 'flat with a card open').toBe(1);

  // A browser window that is not full width.
  await page.setViewportSize({ width: 1000, height: 800 });
  expect(await rows(page), 'flat in a narrow window with a card open').toBe(1);
  await page.keyboard.press('Escape');
  expect(await rows(page), 'flat in a narrow window').toBe(1);
});

test.describe('on a phone held upright', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('flat keeps two rows, because eight panels side by side would be too small to read', async ({ page }) => {
    await openApp(page);
    await flat(page);
    expect(await rows(page)).toBe(2);
  });
});

test('zoom stops at a closest and a farthest point', async ({ page }) => {
  await openApp(page);
  const zoom = () => page.evaluate(() => window.__t.scene.stats().zoom);
  // Put the mouse over an empty part of the 3D view, below the welcome card.
  const box = await page.locator('#cv').boundingBox(), at = [box.x + 260, box.y + box.height - 180];
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, at), 'the mouse is over the 3D view').toBe('cv');
  await page.mouse.move(...at);

  // Scroll in far more than anyone would. Each notch zooms about a fifth closer.
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -400);
  await expect.poll(zoom, { message: 'the closest the view can get' }).toBe(2.5);

  for (let i = 0; i < 16; i++) await page.mouse.wheel(0, 400);
  await expect.poll(zoom, { message: 'the farthest the view can get' }).toBe(0.9);

  // Double click puts the view back where it started.
  await page.mouse.dblclick(box.x + 30, box.y + box.height - 30);
  await expect.poll(zoom).toBe(1);
});

// The owner, December 21, 2026: "whenever the camera zooms in and out and when the camera moves things become a little laggy".
// Zoom used to trail the wheel on a slow glide: a third of a second after one notch the camera had covered less than half the distance.
test('zoom follows the wheel at once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bme3d-tour', '1'));
  await openApp(page);
  await page.evaluate(() => { window.__t.scene.open(1); window.__t.scene.settle(); window.requestAnimationFrame = () => 0; });
  const box = await page.locator('#cv').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 60);
  await page.mouse.wheel(0, -100);
  // 18 frames is three tenths of a second. reach is how far the camera has zoomed, zoom is how far it was asked to.
  const s = await page.evaluate(() => { for (let i = 0; i < 18; i++) window.__t.scene.tick(1 / 60); return window.__t.scene.stats(); });
  expect(s.zoom, 'one notch asks for a closer view').toBeGreaterThan(1.1);
  expect((s.reach - 1) / (s.zoom - 1), 'share of the zoom done after three tenths of a second').toBeGreaterThan(.9);
});

// This check was switched off by accident on December 21, 2026, when a note was typed in the middle of its line. tests/test-comments.js now catches that kind of slip.
test('a semester that is not in the plan cannot be pulled out', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ sel: null, side: null, focus: 99 }));
  expect(await page.evaluate(() => window.__t.ui.focus), 'the view lets go of a semester that does not exist').toBe(null);
  await expect(page.locator('#side')).toBeHidden();
  await page.evaluate(() => window.__t.go({ sel: null, side: null, focus: 3 }));
  await expect(page.locator('#side h2')).toContainText('Semester 3');
});

