// Who made the planner, and where a mistake is reported.
// The audit's Part 3 item 2, and the owner's pick B: "the bottom corner, always there". The line reads "Made by bmedSAB. Unofficial, not a Georgia Tech
// page. Classes checked December 2026. Report a mistake". His name is not on it. Reporting sends nothing by itself: the last three words are a link
// that opens the student's own mail program, addressed to the board.
// A wide window has a free corner at the bottom right. A narrower window, a phone, and a wide window with a card open on the right do not, and
// there the same line is the foot of More. tests/test-online.js holds the words and the address without a browser.
const { test, expect, openApp } = require('./app');

const WORDS = 'Made by bmedSAB. Unofficial, not a Georgia Tech page. Classes checked December 2026. Report a mistake', MAIL = 'mailto:bmedsab.gt@gmail.com?subject=BME%20course%20planner';
const said = async l => (await l.innerText()).replace(/\s+/g, ' ').trim();
// Two boxes on the screen that do not touch.
const apart = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

test('on a wide window the line is in the bottom right corner, in two rows, clear of the hint, the key and the row of semesters', async ({ page }) => {
  for (const width of [1470, 1181]) {
    await page.setViewportSize({ width, height: 840 }); await openApp(page);
    const by = page.locator('#by'); await expect(by).toBeVisible(); expect(await said(by)).toBe(WORDS);
    const link = by.getByRole('link', { name: 'Report a mistake' }); await expect(link).toHaveAttribute('href', MAIL); expect(await link.getAttribute('target')).toBeNull();
    const b = await by.boundingBox();
    expect(b.x + b.width, 'it ends near the right edge').toBeGreaterThan(width - 30); expect(b.x + b.width).toBeLessThanOrEqual(width); expect(b.y + b.height).toBeLessThanOrEqual(840);
    expect(b.height, 'two rows, not three').toBeLessThan(44); expect(b.x, 'and it stays in its corner').toBeGreaterThan(width * 0.6);
    for (const sel of ['#hint', '#key', '#rail']) { const el = page.locator(sel); if (!(await el.isVisible())) continue; const o = sel === '#rail' ? await el.locator('button').last().boundingBox() : await el.evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); const x = r.getBoundingClientRect(); return { x: x.x, y: x.y, width: x.width, height: x.height }; });
      expect(apart(b, o), `the line and ${sel} should not touch at ${width} wide: ${JSON.stringify([b, o])}`).toBe(true); }
    // It is said once. The foot of More stays empty while the corner has it.
    await page.locator('#morebtn').click(); await expect(page.locator('#more')).toBeVisible(); await expect(page.locator('#by2')).toBeHidden();
  }
});

test('while a card is open on the right the corner is the card\'s, and the line is the foot of More', async ({ page }) => {
  await page.setViewportSize({ width: 1470, height: 840 }); await openApp(page);
  const code = await page.evaluate(() => window.BME_DATA.required.find(c => c.title).code);
  await page.evaluate(c => window.__t.go({ sel: c, side: null, focus: null }), code);
  await expect(page.locator('#side')).toBeVisible(); await expect(page.locator('#by')).toBeHidden();
  await page.locator('#morebtn').click(); const foot = page.locator('#by2'); await expect(foot).toBeVisible(); expect(await said(foot)).toBe(WORDS);
  await expect(foot.getByRole('link', { name: 'Report a mistake' })).toHaveAttribute('href', MAIL);
  // The card closes and the corner has its line again.
  await page.keyboard.press('Escape'); await page.evaluate(() => window.__t.go({ sel: null, side: null, focus: null }));
  await expect(page.locator('#side')).toBeHidden(); await expect(page.locator('#by')).toBeVisible();
});

test('a narrower window and a phone have no free corner, so the line is the foot of More and stays inside the menu', async ({ page }) => {
  for (const [width, height] of [[1180, 800], [900, 700], [390, 844]]) {
    await page.setViewportSize({ width, height }); await openApp(page);
    await expect(page.locator('#by')).toBeHidden();
    await page.locator('#morebtn').click(); const menu = page.locator('#more'), foot = page.locator('#by2'); await expect(foot).toBeVisible(); expect(await said(foot)).toBe(WORDS);
    await expect(foot.getByRole('link', { name: 'Report a mistake' })).toHaveAttribute('href', MAIL);
    const m = await menu.boundingBox(), f = await foot.boundingBox();
    expect(f.x >= m.x && f.x + f.width <= m.x + m.width && f.y >= m.y && f.y + f.height <= m.y + m.height, `the line should be inside More at ${width} wide: ${JSON.stringify([m, f])}`).toBe(true);
    expect(m.x + m.width, 'and More stays on the screen').toBeLessThanOrEqual(width); expect(m.y + m.height).toBeLessThanOrEqual(height);
  }
});
