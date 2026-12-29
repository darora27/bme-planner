// The magnifier. Idea A in interface-ideas-to-pick.png, the owner's yes on December 24, 2026.
//
// The search box is how a class is found by name. A phone 400 wide or less had no search box at all, and neither did a window 821 to 960 wide,
// because the top row has no room for it there. A magnifier symbol stands in for it at those widths. Pressing it lays the same search box over the
// top row with a Close beside it. Nothing under it moves, and Close, Escape or picking a class puts the top row back.
const { test, expect, openApp, settle } = require('./app');

// Every header control that can be seen, with its box. A hidden one is left out.
const seen = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('header .brand, header #check, header #findb, header .seg, header #linesbox, header #tiers, header #lock, header #build, header #opt, header #morebtn, header .search')]
  .filter(e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className.split(' ')[0], [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]]; })));
// Where every header control sits, seen or not. This is what has to hold still.
const places = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('header .brand, header #check, header #findb, header .seg, header #linesbox, header #tiers, header #build, header #opt, header #morebtn')]
  .filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className.split(' ')[0], [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]]; })));
const apart = boxes => { const out = [], k = Object.keys(boxes); for (const a of k) for (const b of k) if (a < b) { const A = boxes[a], B = boxes[b]; if (!(A[2] <= B[0] || B[2] <= A[0] || A[3] <= B[1] || B[3] <= A[1])) out.push(`${a} sits on ${b}`); } return out; };
const quiet = async page => { const t = page.locator('#tour'); if (await t.isVisible()) { await t.getByRole('button', { name: 'Just look around' }).click(); } };

test.describe('on a phone 390 wide', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a magnifier sits in the top row where the search box is hidden, and it is a symbol with a name', async ({ page }) => {
    await openApp(page); await quiet(page);
    await expect(page.locator('#q')).toBeHidden();
    const b = page.locator('#findb');
    await expect(b).toBeVisible();
    await expect(b).toHaveAccessibleName('Find a class');
    await expect(b).toHaveAttribute('title', 'Find a class');
    expect(await b.evaluate(x => x.innerText.trim()), 'it shows no word').toBe('');
    const s = await seen(page);
    // Top row, between the hours and Build, and big enough for a thumb.
    expect(s.findb[1], 'on the same row as Build').toBe(s.build[1]);
    expect(s.findb[0]).toBeGreaterThanOrEqual(s.check[2]);
    expect(s.findb[2]).toBeLessThanOrEqual(s.build[0]);
    expect(Math.min(s.findb[2] - s.findb[0], s.findb[3] - s.findb[1])).toBeGreaterThanOrEqual(32);
    expect(apart(s), 'no header control sits on another').toEqual([]);
    expect(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height)), 'the header is still two rows, each with its names under it').toBeLessThanOrEqual(130);
    expect(await page.evaluate(() => { const n = document.querySelector('#pname'); return n.scrollWidth > n.offsetWidth; }), 'the plan name is whole').toBe(false);
  });

  test('pressing it lays the search box over the top row, and nothing under it moves', async ({ page }) => {
    await openApp(page); await quiet(page);
    await settle(page);
    const tile = () => page.evaluate(() => window.__t.scene.screen('MATH 1553').map(Math.round));
    const before = await places(page), tall = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().height), drawn = await tile();
    await page.locator('#findb').click();
    const q = page.locator('#q');
    await expect(q).toBeVisible();
    await expect(q).toBeFocused();
    await expect(page.locator('#findb')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('header').getByRole('button', { name: 'Close', exact: true })).toBeVisible();
    // The box and Close fill the top row, inside the screen.
    const box = await page.locator('.search').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.width).toBeGreaterThanOrEqual(330);
    // The top row is hidden, not removed: every control is where it was, and the header is as tall as it was.
    expect(await places(page)).toEqual(before);
    expect(await page.evaluate(() => document.querySelector('header').getBoundingClientRect().height)).toBe(tall);
    await settle(page);
    expect(await tile(), 'the 3D view holds still').toEqual(drawn);
    const s = await seen(page);
    expect(Object.keys(s).sort(), 'only the search and the second row show').toEqual(['linesbox', 'search', 'seg', 'tiers']);
    expect(apart(s)).toEqual([]);

    // It is the same search: a class the plan does not have is found by name, and the list stays on the screen.
    await q.fill('psych');
    const first = page.locator('#res li').first();
    await expect(first).toContainText('PSYC 1101');
    await expect(first).toContainText('not in your plan');
    const list = await page.locator('#res').boundingBox();
    expect(list.x >= 0 && list.x + list.width <= 390, 'the list is on the screen').toBe(true);

    // Close empties the box, puts the top row back and leaves the finger where it started.
    await page.locator('header').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(q).toBeHidden();
    await expect(page.locator('#res')).toBeHidden();
    expect(await q.inputValue()).toBe('');
    await expect(page.locator('#findb')).toBeFocused();
    await expect(page.locator('#findb')).toHaveAttribute('aria-expanded', 'false');
    expect(await places(page)).toEqual(before);
    expect(Object.keys(await seen(page)).sort()).toEqual(['brand', 'build', 'check', 'findb', 'linesbox', 'morebtn', 'opt', 'seg', 'tiers']);
  });

  test('picking a class from it opens that class and puts the top row back, and so does Escape', async ({ page }) => {
    await openApp(page); await quiet(page);
    await page.locator('#findb').click();
    await page.locator('#q').fill('2110');
    await expect(page.locator('#res li').first()).toContainText('BMED 2110');
    await page.locator('#res li').first().click();
    await expect(page.locator('#q')).toBeHidden();
    await expect(page.locator('#side h2')).toContainText('BMED 2110');
    expect(await page.evaluate(() => window.__t.ui.sel)).toBe('BMED 2110');
    await expect(page.locator('#build')).toBeVisible();

    await page.locator('#findb').click();
    await page.locator('#q').fill('calc');
    await page.keyboard.press('Escape');
    await expect(page.locator('#q')).toBeHidden();
    await expect(page.locator('#build')).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('header').classList.contains('finding'))).toBe(false);
  });
});

// Two rows of symbols used to be 100 tall at most. Since the names went under the symbols on a phone (December 24, 2026) they are 130 at most.
// Where the top row has no room for one more symbol, the magnifier sits at the end of the second row, so the plan name is never squeezed and the header never grows a third row.
// That is a phone under 356 wide, and any phone once the lock is showing, which is after a transcript was read.
for (const [width, lock, row] of [[400, false, 'top'], [375, false, 'top'], [360, false, 'top'], [356, false, 'top'], [354, false, 'second'], [320, false, 'second'], [400, true, 'second'], [390, true, 'second'], [360, true, 'second']]) {
  test(`${width} wide${lock ? ' with the lock showing' : ''}: the magnifier is on the ${row} row and sits on nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await openApp(page); await quiet(page);
    if (lock) await page.evaluate(() => { document.getElementById('lock').hidden = false; });
    const s = await seen(page);
    expect(s.findb, 'the magnifier shows').toBeTruthy();
    expect(s.findb[1] === s.build[1] ? 'top' : s.findb[1] >= s.seg[1] - 4 && s.findb[1] <= s.seg[3] ? 'second' : 'somewhere else').toBe(row);
    expect(s.findb[0] >= 0 && s.findb[2] <= width, 'it is on the screen').toBe(true);
    if (lock) { const l = await page.locator('#lock').boundingBox(); s.lock = [Math.round(l.x), Math.round(l.y), Math.round(l.x + l.width), Math.round(l.y + l.height)]; }
    expect(apart(s)).toEqual([]);
    expect(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height)), 'two rows at most, each with its names under it').toBeLessThanOrEqual(130);
    expect(await page.evaluate(() => { const n = document.querySelector('#pname'); return n.scrollWidth > n.offsetWidth; }), 'the plan name is whole').toBe(false);
    // It opens the box from either row.
    await page.locator('#findb').click();
    await expect(page.locator('#q')).toBeFocused();
    const box = await page.locator('.search').boundingBox();
    expect(box.x >= 0 && box.x + box.width <= width).toBe(true);
  });
}

// A window that already has the search box has no magnifier, so a computer at full size looks the way it did.
for (const width of [412, 430, 820, 961, 1280, 1470]) {
  test(`${width} wide has the search box and no magnifier`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page); await quiet(page);
    await expect(page.locator('#q')).toBeVisible();
    await expect(page.locator('#findb')).toBeHidden();
    await expect(page.locator('#findx')).toBeHidden();
    // The slash key still goes to the box, and Escape leaves it.
    await page.keyboard.press('/');
    await expect(page.locator('#q')).toBeFocused();
    await expect(page.locator('#findx')).toBeHidden();
    expect(await page.evaluate(() => document.querySelector('header').classList.contains('finding'))).toBe(false);
  });
}

// A half window, 821 to 960 wide, had no search box either. The same symbol shows there, and the slash key opens the box.
test('a window 900 wide gets the magnifier too, the slash key opens it, and the header stays as tall as it was', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openApp(page); await quiet(page);
  await expect(page.locator('#q')).toBeHidden();
  await expect(page.locator('#findb')).toBeVisible();
  const before = await places(page), tall = await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height));
  expect(apart(await seen(page))).toEqual([]);
  await page.keyboard.press('/');
  await expect(page.locator('#q')).toBeFocused();
  await expect(page.locator('header').getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  expect(await places(page)).toEqual(before);
  expect(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height))).toBe(tall);
  // The box sits where the plan name was and reaches nothing that still shows.
  expect(apart(await seen(page))).toEqual([]);
  await page.locator('#q').fill('orgo');
  await expect(page.locator('#res li').first()).toContainText('CHEM');
  await page.keyboard.press('Escape');
  await expect(page.locator('#q')).toBeHidden();
  await expect(page.locator('#findb')).toBeFocused();
  for (const w of [821, 960]) { await page.setViewportSize({ width: w, height: 800 }); await expect(page.locator('#findb')).toBeVisible(); expect(apart(await seen(page)), `${w} wide`).toEqual([]); }
});
