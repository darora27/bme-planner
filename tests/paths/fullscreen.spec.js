// The quiet note that shows when the planner is in a small window on a computer.
// The owner asked for it on December 22, 2026: "a very suble warning message whenever the screen is noticed to not be fully opened",
// with a link that makes it full screen, and "easy to close out of if you have to work in a half screen mode".
const { test, expect, openApp, settle } = require('./app');

const note = page => page.locator('#fsn');
// Put the welcome card away, so the page is as a student would be using it.
async function start(page) {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await settle(page);
}
const edges = loc => loc.evaluate(e => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; });

test.describe('half a window on a laptop', () => {
  // The window is half as wide as the screen it is on.
  test.use({ viewport: { width: 735, height: 800 }, screen: { width: 1470, height: 956 } });

  test('a quiet note sits above the row, goes full screen on a press, and closes for good', async ({ page }) => {
    await start(page);
    await expect(note(page)).toBeVisible();
    await expect(note(page)).toContainText('Easier in a bigger window.');
    await expect(note(page).getByRole('button', { name: 'Go full screen' })).toBeVisible();

    // One small line in the middle, just above the row of semesters, with the hint line above it. Nothing overlaps.
    const n = await edges(note(page)), rail = await edges(page.locator('#rail button').first()), hint = await edges(page.locator('#hint'));
    expect(n.b - n.t, 'one line tall').toBeLessThan(36);
    expect(Math.abs((n.l + n.r) / 2 - 735 / 2), 'in the middle').toBeLessThan(2);
    expect(n.b, 'above the row').toBeLessThanOrEqual(rail.t - 4);
    expect(rail.t - n.b, 'and close to it').toBeLessThan(24);
    expect(hint.b, 'the hint is above the note').toBeLessThanOrEqual(n.t);
    // It is small quiet text, not a warning color.
    const look = await note(page).evaluate(e => { const c = getComputedStyle(e), probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--soft)'; const soft = getComputedStyle(probe).color; probe.remove(); return { size: parseFloat(c.fontSize), color: c.color, soft }; });
    expect(look.size).toBeLessThanOrEqual(13);
    expect(look.color).toBe(look.soft);

    // It steps aside while a card is open, because in a narrow window the card sits in the same place. It comes back when the card shuts.
    await page.keyboard.press('3');
    await expect(page.locator('#side')).toBeVisible();
    await expect(note(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(note(page)).toBeVisible();

    // The link asks the browser for full screen. A page cannot make its own window bigger, so this is the one thing it can do.
    await page.evaluate(() => { window.asked = 0; document.documentElement.requestFullscreen = () => { window.asked++; return Promise.resolve(); }; });
    await note(page).getByRole('button', { name: 'Go full screen' }).click();
    expect(await page.evaluate(() => window.asked)).toBe(1);

    // The x closes it, and it stays closed after a reload.
    await note(page).getByRole('button', { name: 'Close this note' }).click();
    await expect(note(page)).toBeHidden();
    await page.reload();
    await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
    await expect(note(page)).toBeHidden();
  });
});

test.describe('a window a little under 1000 wide', () => {
  test.use({ viewport: { width: 960, height: 800 }, screen: { width: 1470, height: 956 } });
  test('still gets the note, and it stays clear of the key in the corner', async ({ page }) => {
    await start(page);
    await expect(note(page)).toBeVisible();
    const n = await edges(note(page)), key = await edges(page.locator('#key'));
    expect(key.r, 'the key ends before the note starts').toBeLessThan(n.l);
  });
});

test.describe('a window with room in it', () => {
  test.use({ viewport: { width: 1200, height: 800 }, screen: { width: 1470, height: 956 } });
  test('gets no note, even though the screen is bigger still', async ({ page }) => {
    await start(page);
    await expect(note(page)).toBeHidden();
  });
});

test('a full size window gets no note', async ({ page }) => {
  // The usual test window is as big as its screen, the way a full size window is.
  await start(page);
  await expect(note(page)).toBeHidden();
});

test.describe('a small laptop screen', () => {
  // The window fills a screen that is itself under 1000 wide, so there is no bigger window to ask for.
  test.use({ viewport: { width: 900, height: 700 }, screen: { width: 900, height: 700 } });
  test('a window that already fills its screen gets no note', async ({ page }) => {
    await start(page);
    await expect(note(page)).toBeHidden();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('a phone never gets the note', async ({ page }) => {
    await openApp(page);
    await expect(note(page)).toBeHidden();
  });
});
