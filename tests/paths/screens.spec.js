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
    // Changed on purpose on December 24, 2026, with the cut list (6): this pressed "Give me a blank schedule" in the box "How do you want to start?". The box is gone. With no credit added, "Place classes myself" gives the same blank schedule.
    await page.getByRole('button', { name: 'Place classes myself' }).tap();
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

  // A tester, December 2026: "It's confusing on phone". Two plain things turned up on a pass through it: the page said click, and one row of the Optimize questions ran into itself.
  test('the page says tap, and the sheet behind Change and the rows at the top of Build fit the screen', async ({ page }) => {
    await openApp(page);
    await page.locator('#tour').getByRole('button', { name: 'Just look around' }).tap();
    // Changed on purpose on December 24, 2026, with the cut list (16): the bubble that said "Tap any class to see what it needs and what it opens up." is gone. The line at the bottom and How it works are what say tap now.
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('#hint')).toHaveText('Tap a class to see what it needs. Drag it to move it.');
    await page.evaluate(() => window.__t.go({ side: 'help' }));
    await expect(page.locator('#side')).toContainText('Tap a class to see what it needs and what it opens up.');
    await page.evaluate(() => window.__t.go({ side: null }));

    // Changed on purpose on December 26, 2026: this looked at the More choices row of the questions before Optimize, which ran into itself on a phone once.
    // The questions are gone. What a phone has to fit now is the sheet behind "Change" and the two rows at the top of Build.
    await page.locator('#opt').tap();
    await page.locator('#toast').getByRole('button', { name: 'Change' }).tap();
    const sheet = page.locator('#modal .sheet');
    await expect(sheet.getByRole('heading', { name: 'Hours and goal' })).toBeVisible();
    // The three goals are on one line inside the screen, beside their question or under it, never on top of it.
    const ask = await sheet.locator('.qr > span').boundingBox(), goals = await sheet.locator('.qr .sg').boundingBox();
    expect(goals.height).toBeLessThan(48);
    expect(goals.x).toBeGreaterThanOrEqual(0);
    expect(goals.x + goals.width).toBeLessThanOrEqual(390);
    expect(goals.y >= ask.y + ask.height - 1 || goals.x >= ask.x + ask.width - 1).toBe(true);
    expect(await scrollsSideways(page)).toBe(false);
    await sheet.getByRole('button', { name: 'Cancel' }).tap();
    await page.evaluate(() => window.__t.go({ side: 'build', sel: null, focus: null }));
    const row = await page.locator('#side .bmn').boundingBox(), fold = await page.locator('#side details[data-fold="likes"] summary').boundingBox();
    expect(row.x + row.width).toBeLessThanOrEqual(390);
    expect(fold.x + fold.width).toBeLessThanOrEqual(390);
    // The words What sounds interesting? stay on one line.
    expect(fold.height).toBeLessThan(50);
    expect(await scrollsSideways(page)).toBe(false);
  });

  // The owner's rule: "When something moves, everything else holds still." On a phone this narrow the Stack and Flat buttons used to hop up beside the hours
  // whenever the hours number got short, as it does on a blank schedule, and drop back down when it grew.
  test('the Stack and Flat buttons stay on the second row whatever the hours say', async ({ page }) => {
    await openApp(page);
    const at = async () => { const b = await page.locator('header .seg').boundingBox(); return [Math.round(b.x), Math.round(b.y)]; };
    const full = await at();
    await page.locator('#tour').getByRole('button', { name: 'I am new' }).tap();
    // Changed on purpose on December 24, 2026, with the cut list (6): this pressed "Give me a blank schedule" in the box "How do you want to start?". The box is gone. With no credit added, "Place classes myself" gives the same blank schedule.
    await page.getByRole('button', { name: 'Place classes myself' }).tap();
    await expect(header(page).hours).toHaveText('0');
    expect(await at()).toEqual(full);
    // They sit under the plan name, at the left, and not beside the hours.
    const name = await page.locator('#plans').boundingBox();
    expect(full[1]).toBeGreaterThan(name.y + name.height - 2);
    expect(full[0]).toBeLessThan(40);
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
  // Buttons fade to their new color over a moment. Wait until no fade is running, so what gets measured is what a person ends up reading.
  const faded = page => page.waitForFunction(() => !document.getAnimations().some(a => a instanceof CSSTransition && a.playState === 'running'));
  const READ = ['#pname', '#hrs', '#fix', '#q::placeholder', '[data-view=stack]', '[data-view=flat]', '#tiers', '#build', '#opt', '#morebtn', '#more b', '#more small', '#side h2', '#side p', '#rail button'];

  test('the page turns dark, stays readable, and follows the system when it changes', async ({ page }) => {
    await openApp(page);
    // The welcome card first, since it is the first thing anyone reads. Changed on purpose on December 24, 2026, with the cut list (6): its first button is found by what it opens, which is the credit box now.
    for (const [what, ratio] of Object.entries(await contrast(page, ['#tour h2', '#tour p', '#tour [data-act=fresh] b', '#tour [data-act=fresh] small', '#tour [data-hello] b', '#tour [data-hello] small']))) expect(ratio, `${what} on the welcome card`).toBeGreaterThanOrEqual(4.5);
    // And the two small screens behind "I already go to Tech". Changed on purpose on December 24, 2026, with the cut list (17): the first one lost its line under the title and the small line under its second button.
    await page.locator('#tour').getByRole('button', { name: 'I already go to Tech' }).click();
    await faded(page);
    for (const [what, ratio] of Object.entries(await contrast(page, ['#tour h2', '#tour [data-act=upload] b', '#tour [data-act=upload] small', '#tour [data-hello="2"] b', '#tour .lnk']))) expect(ratio, `${what} on "I already go to Tech"`).toBeGreaterThanOrEqual(4.5);
    await page.locator('#tour').getByRole('button', { name: 'Tell it what I have finished' }).click();
    await faded(page);
    for (const [what, ratio] of Object.entries(await contrast(page, ['#tour h2', '#tour label', '#hsy', '#hnw', '#tour [data-hello="1"]', '#tour [data-act=told]']))) expect(ratio, `${what} on "Tell it what I have finished"`).toBeGreaterThanOrEqual(4.5);
    await page.locator('#tour').getByRole('button', { name: 'Back' }).click();
    await page.locator('#tour').getByRole('button', { name: 'Back' }).click();
    await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
    await page.locator('#check').click(); // open a card so its text is checked too
    await expect(page.getByRole('heading', { name: 'Your plan works' })).toBeVisible();
    await page.locator('#morebtn').click(); // and the menu

    expect(await page.evaluate(() => window.__t.m().theme.dark)).toBe(true);
    expect(await colorsDrawn(page)).toBeGreaterThan(50);
    await faded(page);
    const dark = await contrast(page, READ);
    for (const [what, ratio] of Object.entries(dark)) expect(ratio, `${what} in dark mode`).toBeGreaterThanOrEqual(4.5);

    // The computer switches to light while the page is open. No reload needed.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => page.evaluate(() => window.__t.m().theme.dark)).toBe(false);
    await settle(page);
    await faded(page);
    const light = await contrast(page, READ);
    for (const [what, ratio] of Object.entries(light)) expect(ratio, `${what} in light mode`).toBeGreaterThanOrEqual(4.5);

    // Same plan either way.
    await expect(header(page).status).toHaveText('Prereqs all set');
    expect(Object.keys((await plan(page)).sem).length).toBeGreaterThan(40);
  });
});
