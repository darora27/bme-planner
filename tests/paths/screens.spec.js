// The same planner on a phone, and in dark mode.
const { test, expect, openApp, header, plan, classesIn, colorsDrawn, scrollsSideways, settle } = require('./app');

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a new student can start building without scrolling sideways', async ({ page }) => {
    await openApp(page);
    expect(await scrollsSideways(page)).toBe(false);

    // Every control showing in the header fits on the screen.
    const edges = await page.evaluate(() => [...document.querySelectorAll('header button, header input, header select')]
      .filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.textContent.trim(), left: Math.round(r.left), right: Math.round(r.right) }; }));
    expect(edges.length).toBeGreaterThan(4);
    for (const e of edges) { expect(e.left, `${e.id} starts on screen`).toBeGreaterThanOrEqual(0); expect(e.right, `${e.id} ends on screen`).toBeLessThanOrEqual(390); }

    // A phone opens on one semester, with the semester buttons along the bottom.
    await expect(page.locator('#rail button[data-t="1"]')).toBeVisible();

    await page.locator('#tour').getByRole('button', { name: 'I am new' }).tap();
    await page.getByRole('button', { name: 'Give me a blank schedule' }).tap();
    await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
    await expect(header(page).hours).toHaveText('0');
    expect(await scrollsSideways(page)).toBe(false);

    // The build card stays inside the screen.
    const card = await page.locator('#side').boundingBox();
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.x + card.width).toBeLessThanOrEqual(390);
    expect(card.y + card.height).toBeLessThanOrEqual(844);

    await page.getByRole('button', { name: /^Add all \d+$/ }).tap();
    expect((await classesIn(page, 1)).length).toBeGreaterThan(3);
    await expect(header(page).hours).not.toHaveText('0');
    expect(await scrollsSideways(page)).toBe(false);

    // Undo shows up once there is something to take back.
    await page.getByRole('button', { name: 'Undo' }).tap();
    expect(await classesIn(page, 1)).toEqual([]);
  });
});

test.describe('in dark mode', () => {
  test.use({ colorScheme: 'dark' });

  // How strongly text stands out from what is behind it. 4.5 to 1 is the usual minimum for reading.
  const contrast = (page, selectors) => page.evaluate(sel => {
    const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const light = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
    const pageColor = [1, 3, 5].map(i => parseInt(window.__t.m().theme.bg.slice(i, i + 2), 16)); // the 3D view paints the page background
    const behind = e => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > 0.9)) return c.slice(0, 3); } return pageColor; };
    return Object.fromEntries(sel.map(s => { const [base, part] = s.split('::'), e = document.querySelector(base), a = light(rgb(getComputedStyle(e, part ? '::' + part : undefined).color).slice(0, 3)), b = light(behind(e)); return [s, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)]; }));
  }, selectors);
  const READ = ['#pname', '#hrs', '#fix', '#q::placeholder', '[data-view=stack]', '[data-view=flat]', '#tiers', '#build', '#opt', '#morebtn', '#more b', '#more small', '#side h2', '#side p'];

  test('the page turns dark, stays readable, and follows the system when it changes', async ({ page }) => {
    await openApp(page);
    // The welcome card first, since it is the first thing anyone reads.
    for (const [what, ratio] of Object.entries(await contrast(page, ['#tour h2', '#tour p', '#tour [data-act=begin] b', '#tour [data-act=begin] small', '#tour [data-act=upload] b', '#tour [data-act=upload] small']))) expect(ratio, `${what} on the welcome card`).toBeGreaterThanOrEqual(4.5);
    await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
    await page.locator('#tour').getByRole('button', { name: 'Skip' }).click();
    await page.locator('#check').click(); // open a card so its text is checked too
    await expect(page.getByRole('heading', { name: 'Your plan works' })).toBeVisible();
    await page.locator('#morebtn').click(); // and the menu

    expect(await page.evaluate(() => window.__t.m().theme.dark)).toBe(true);
    expect(await colorsDrawn(page)).toBeGreaterThan(50);
    const dark = await contrast(page, READ);
    for (const [what, ratio] of Object.entries(dark)) expect(ratio, `${what} in dark mode`).toBeGreaterThanOrEqual(4.5);

    // The computer switches to light while the page is open. No reload needed.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => page.evaluate(() => window.__t.m().theme.dark)).toBe(false);
    await settle(page);
    const light = await contrast(page, READ);
    for (const [what, ratio] of Object.entries(light)) expect(ratio, `${what} in light mode`).toBeGreaterThanOrEqual(4.5);

    // Same plan either way.
    await expect(header(page).status).toHaveText('Prereqs all set');
    expect(Object.keys((await plan(page)).sem).length).toBeGreaterThan(40);
  });
});
