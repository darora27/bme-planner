// Quiet cards. A card opens short, and each part of it opens when the student asks for it.
// Nothing was taken out to make it short, so these also check that every piece is still in there.
const { test, expect, openApp, plan, saved, settle, openPart } = require('./app');

// Pick a class the way a student with a keyboard would: slash, type the code, Enter.
async function pick(page, code) {
  await page.keyboard.press('Escape');
  await page.keyboard.press('/');
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.locator('#side h2')).toHaveText(code);
}
const card = page => page.locator('#side');
// The row that opens a part, and the part itself, by the words on the row.
const row = (page, name) => card(page).locator('summary', { hasText: name });
const part = (page, name) => card(page).locator('details.fd').filter({ has: page.locator('summary', { hasText: name }) }).first();
// The words a person can actually see on the card right now.
const wordsShowing = async page => (await card(page).innerText()).trim().split(/\s+/).length;

test('a class card opens short, with one row for each part', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');

  // What it is and when it is taken are in view. That is all a first look needs.
  await expect(card(page)).toContainText('Conservation Principles in BME. 3 hrs.');
  await expect(card(page).getByText('You take it in semester 3.')).toBeVisible();

  // One row for each part, in this order, all shut.
  await expect(card(page).locator('.fds > .fd > summary > span, .fds > p.fd > span')).toHaveText(
    ['About this class', /sections$|^Not in /, 'Take these first', 'This opens up', 'Move it', 'Change it']);
  for (const d of await card(page).locator('details.fd').all()) await expect(d).not.toHaveAttribute('open', '');

  // The rows that hold a list say how long it is, so a student knows before opening.
  const counts = await page.evaluate(() => { const m = window.__t.m(), c = m.by['BMED 2110']; return { first: Plan.needs(m.cs, c).length, opens: m.links.filter(l => l.a === c.id).length }; });
  await expect(row(page, 'Take these first').locator('small')).toHaveText(String(counts.first));
  await expect(row(page, 'This opens up').locator('small')).toHaveText(String(counts.opens));

  // Short enough to take in at a glance, and it does not scroll. It used to show about 200 words here.
  expect(await wordsShowing(page)).toBeLessThan(60);
  expect(await card(page).evaluate(s => s.scrollHeight <= s.clientHeight), 'the whole card fits without scrolling').toBe(true);
  expect((await card(page).boundingBox()).height).toBeLessThan(470);
});

test('nothing was dropped from the class card, it is all inside the parts', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');
  const facts = await page.evaluate(() => { const m = window.__t.m(), c = m.by['BMED 2110'];
    return { first: Plan.needs(m.cs, c).map(n => n.code), opens: m.links.filter(l => l.a === c.id).map(l => m.by[l.b].code), wait: Guide.waitText(Guide.wait(Plan, window.__t.plan(), c.id)), pitch: Plan.info(c.code).w }; });

  // Each part is shut, so its words are not showing yet.
  await expect(card(page).getByText(facts.pitch)).toBeHidden();
  await expect(page.locator('#wait')).toBeHidden();

  const about = await openPart(page, 'About this class');
  await expect(about.getByText(facts.pitch)).toBeVisible();
  await expect(about).toContainText(/Takes a lot of time\.|Steady work\.|Light work\./);
  await expect(about).toContainText(/Runs |only |Has /);
  await expect(about).toContainText(/The average GPA (is|was) \d\.\d\d/);
  await expect(about.getByRole('button', { name: /^(Hardest|Middle|Easiest) tier, \d\.\d\d average GPA$/ })).toBeVisible();

  const times = await openPart(page, /sections$|^Not in /);
  await expect(times).toContainText('so check OSCAR before you register.');
  await expect(times.getByRole('link', { name: 'See it by professor on Course Critique' })).toBeVisible();

  const first = await openPart(page, 'Take these first');
  for (const code of facts.first) await expect(first.getByRole('button', { name: code }), code).toBeVisible();
  const opens = await openPart(page, 'This opens up');
  for (const code of facts.opens) await expect(opens.getByRole('button', { name: code }), code).toBeVisible();

  const move = await openPart(page, 'Move it');
  await expect(move).toContainText(/Anywhere from .+ works\.|That is the only spot that works right now\./);
  await expect(page.locator('#wait')).toHaveText(facts.wait);
  await expect(move.getByLabel('Move it to')).toBeVisible();
  await expect(move).toContainText('You can also drag the tile to another semester.');

  const change = await openPart(page, 'Change it');
  for (const name of ['I have AP or transfer credit', 'Take it out for now', 'Change these rules for me']) await expect(change.getByRole('button', { name })).toBeVisible();
});

test('a part that was opened stays open on the next class, and a shut one stays shut', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');
  await openPart(page, 'This opens up');

  // Click through to one of the classes it opens up. The same part is open there, the others are not.
  await part(page, 'This opens up').getByRole('button', { name: 'BMED 2250' }).click();
  await expect(card(page).locator('h2')).toHaveText('BMED 2250');
  await expect(part(page, 'This opens up')).toHaveAttribute('open', '');
  await expect(part(page, 'Take these first')).not.toHaveAttribute('open', '');

  // Shut it, and it is shut on the next class too. Closing the whole card does not forget either.
  await row(page, 'This opens up').click();
  await pick(page, 'MATH 1552');
  await expect(part(page, 'This opens up')).not.toHaveAttribute('open', '');
  await openPart(page, 'About this class');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await pick(page, 'CHEM 1211K');
  await expect(part(page, 'About this class')).toHaveAttribute('open', '');
});

test('a class with nothing before it says so on the row, with nothing to open', async ({ page }) => {
  await openApp(page);
  await pick(page, 'ENGL 1101');
  const none = card(page).locator('p.fd', { hasText: 'Take these first' });
  await expect(none).toBeVisible();
  await expect(none.locator('small')).toHaveText('nothing');
  await expect(card(page).locator('details.fd', { hasText: 'Take these first' })).toHaveCount(0);
});

test('an empty elective spot keeps its question in view and folds the suggestions', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ sel: 'Depth Elective 2', side: null, focus: null }));
  await expect(card(page).locator('h2')).toHaveText('Depth Elective 2');
  await expect(card(page).getByText('An upper level engineering class of your choice. You need three.')).toBeVisible();
  await expect(card(page).getByLabel('Which class is it?')).toBeVisible();

  // The suggestions are one row with how many there are. Opening it shows that many, and one click uses one.
  const picks = await openPart(page, 'Good picks for this spot');
  const n = +(await row(page, 'Good picks for this spot').locator('small').textContent());
  expect(n).toBeGreaterThan(0);
  await expect(picks.locator('.idea')).toHaveCount(n);
  const code = await picks.locator('.idea b').first().textContent();
  await picks.locator('.idea').first().click();
  expect((await plan(page)).pick['Depth Elective 2']).toBe(code);
});

test('how hard a class runs is a colored bar, with no word beside it', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ focus: 6, sel: null, side: null }));
  await expect(card(page).getByRole('heading', { name: 'Semester 6' })).toBeVisible();

  // Each row says its hours and nothing about hard or easy. The bar is still there, and hovering it says which.
  const rows = card(page).locator('.list .k');
  expect(await rows.count()).toBeGreaterThan(3);
  expect(await card(page).locator('.list').innerText()).not.toMatch(/hardest|middle|easiest|tier/i);
  const bars = card(page).locator('.list .k .td');
  expect(await bars.count()).toBeGreaterThan(1);
  for (const b of await bars.all()) await expect(b).toHaveAttribute('title', /^(Hardest|Middle|Easiest) tier$/);
  // Someone who cannot see the color still gets the word.
  await expect(rows.filter({ has: page.locator('.td') }).first()).toHaveAccessibleName(/(Hardest|Middle|Easiest) tier$/);

  // The class card does the same beside the title, and keeps the full line under About this class.
  const id = await rows.filter({ has: page.locator('.td') }).first().getAttribute('data-go');
  await rows.filter({ has: page.locator('.td') }).first().click();
  await expect(card(page).locator('h2')).toHaveText(id);
  await expect(card(page).locator('h2 .td')).toHaveAttribute('title', /^(Hardest|Middle|Easiest) tier, \d\.\d\d average GPA$/);
  expect(await card(page).innerText()).not.toMatch(/tier/i);

  // The key in the corner is where the colors are named.
  await expect(page.locator('#key')).toHaveText(/Hardest\s*Middle\s*Easiest/);
});

test('Move it lists every semester, says where the class works, and moves it', async ({ page }) => {
  await openApp(page);
  await pick(page, 'APPH 1040');
  const to = (await openPart(page, 'Move it')).getByLabel('Move it to');
  await expect(to.locator('option:checked')).toHaveText('Semester 2, here now');
  // Every semester the buttons along the bottom used to show is in the list, summers and credit included.
  const terms = await page.evaluate(() => window.__t.m().all);
  await expect(to.locator('option')).toHaveCount(terms.length);
  await expect(to.locator('option[value="0"]')).toHaveText(/^AP or transfer credit, /);
  await expect(to.locator('option[value="3"]')).toHaveText('Semester 3, works');

  await to.selectOption('3');
  await expect(page.locator('#toast')).toHaveText('APPH 1040 moved to semester 3.');
  expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(3);
  await expect(page.locator('#mv option:checked')).toHaveText('Semester 3, here now');

  // A spot that does not work is refused with the reason, and the plan is untouched.
  await pick(page, 'MATH 1551');
  const before = await plan(page);
  await expect(page.locator('#mv option[value="6"]')).toHaveText('Semester 6, too late');
  await page.locator('#mv').selectOption('6');
  await expect(page.locator('#toast')).toContainText('MATH 1551 cannot go in semester 6. MATH 1552 needs it first.');
  expect(await plan(page)).toEqual(before);
  // While the reason is up the list still shows what was asked for. Once it is dismissed, it shows where the class really is.
  await expect(page.locator('#mv option:checked')).toHaveText('Semester 6, too late');
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();
  await expect(page.locator('#mv option:checked')).toHaveText('Semester 1, here now');
});

test('an internship moves from the same list on its own card', async ({ page }) => {
  await openApp(page);
  // Add a summer internship from More, then open its card.
  await page.locator('#morebtn').click();
  await page.locator('#work').click();
  await page.locator('#jn').fill('Made Up Devices');
  await page.locator('#side [data-act="addwork"]').click();
  const job = (await plan(page)).work[0];
  expect(job, 'the internship was added').toBeTruthy();
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), job.id);

  // The list leaves out the credit panel, because work cannot go there, and names another summer that works.
  const to = card(page).getByLabel('Move it to');
  await expect(to.locator('option:checked')).toHaveText(/, here now$/);
  await expect(to.locator('option[value="0"]')).toHaveCount(0);
  const other = await to.locator('option').evaluateAll((list, now) => list.filter(o => +o.value % 1 && +o.value !== now && /, works$/.test(o.textContent)).map(o => o.value)[0], job.t);
  expect(other, 'another summer is open').toBeTruthy();
  await to.selectOption(other);
  expect((await plan(page)).work[0].t).toBe(+other);
  await expect(card(page)).toContainText('You can also drag the tile to another semester. Classes in the way move later.');
});

test('a computer with the 3D view has no row of semester buttons, and loses nothing by it', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#rail')).toBeHidden();
  await pick(page, 'APPH 1040');
  await expect(page.locator('#rail'), 'not when a class is picked either').toBeHidden();
  await page.keyboard.press('Escape');

  // A semester opens from its panel, or with its number key as here. The card steps to the next and the one before.
  await settle(page);
  await page.keyboard.press('3');
  await expect(card(page).getByRole('heading', { name: 'Semester 3' })).toBeVisible();
  await expect(page.locator('#rail')).toBeHidden();
  await card(page).getByRole('button', { name: 'Next semester' }).click();
  await expect(card(page).getByRole('heading', { name: 'Semester 4' })).toBeVisible();
  await card(page).getByRole('button', { name: 'Previous semester' }).click();
  await expect(card(page).getByRole('heading', { name: 'Semester 3' })).toBeVisible();

  // The card is only as tall as what is in it.
  const box = await card(page).boundingBox();
  expect(box.height).toBeLessThan(520);
});

test('the semester card folds its workload and its add box', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ focus: 6, sel: null, side: null }));
  await expect(card(page).locator('.fds > .fd > summary > span')).toHaveText(['Workload', 'Add a class']);
  await expect(page.locator('#xn')).toBeHidden();

  // Workload holds the same words as before: how it feels, the hours, and why.
  const load = await openPart(page, 'Workload');
  const size = await page.evaluate(() => Guide.size(Plan, window.__t.m().cs, 6));
  await expect(load.locator('.feel b')).toHaveText(size.word);
  await expect(load.locator('.feel')).toContainText(`${size.hrs} hrs`);

  // Adding a class from here still works.
  await openPart(page, 'Add a class');
  await page.locator('#xn').fill('VIP 3601');
  await page.locator('#xh').fill('1');
  await card(page).getByRole('button', { name: 'Add', exact: true }).click();
  const p = await plan(page), extra = p.extra.find(x => x.name === 'VIP 3601');
  expect(extra, 'the class was added').toBeTruthy();
  expect(p.sem[extra.id]).toBe(6);
});

test('with Build on, Change it is already open, because taking a class out is what Build is for', async ({ page }) => {
  await openApp(page);
  await pick(page, 'APPH 1040');
  await expect(card(page).getByRole('button', { name: 'Take it out for now' })).toBeHidden();
  await page.keyboard.press('Escape');

  await page.locator('#build').click();
  await settle(page);
  await page.locator('#need .lk:has-text("APPH 1040")').first().click();
  await expect(card(page).locator('h2')).toHaveText('APPH 1040');
  await expect(card(page).getByRole('button', { name: 'Take it out for now' })).toBeVisible();
  // The other parts are still shut, so the card stays short while building too.
  await expect(part(page, 'About this class')).not.toHaveAttribute('open', '');

  // Shutting it by hand is remembered, even with Build on.
  await row(page, 'Change it').click();
  await page.locator('#need .lk:has-text("MATH 1552")').first().click();
  await expect(card(page).locator('h2')).toHaveText('MATH 1552');
  await expect(part(page, 'Change it')).not.toHaveAttribute('open', '');
});

test('the check card keeps the verdict in view and folds the rest', async ({ page }) => {
  await openApp(page);
  await page.locator('#check').click();
  await expect(card(page).getByRole('heading', { name: 'Your plan works' })).toBeVisible();
  await expect(card(page).getByText('Every class comes after what it needs.')).toBeVisible();

  const look = part(page, 'Semesters to look at');
  await expect(look).not.toHaveAttribute('open', '');
  const n = +(await row(page, 'Semesters to look at').locator('small').textContent());
  await openPart(page, 'Semesters to look at');
  await expect(look.locator('.fb > p')).toHaveCount(n);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the semester buttons stay, and the class card is short there too', async ({ page }) => {
    await openApp(page);
    await page.locator('#tour').getByRole('button', { name: 'Just look around' }).tap();
    await page.locator('#tour').getByRole('button', { name: 'Skip' }).tap();
    await expect(page.locator('#rail button[data-t="1"]')).toBeVisible();

    await page.evaluate(() => window.__t.go({ sel: 'BMED 2110', side: null }));
    await expect(card(page).locator('h2')).toHaveText('BMED 2110');
    await expect(page.locator('#rail button[data-t="4"]')).toHaveAccessibleName(/^Semester 4, .*, too late$/);
    expect(await wordsShowing(page)).toBeLessThan(60);
    const move = await openPart(page, 'Move it');
    await expect(move).toContainText('You can also drag the tile or tap a semester below.');
  });
});
