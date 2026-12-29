// Quiet cards. A card opens short, and each part of it opens when the student asks for it.
// Nothing was taken out to make it short, so these also check that every piece is still in there.
const { test, expect, openApp, plan, saved, settle, openPart } = require('./app');

// Pick a class the way a student with a keyboard would: slash, type the code, Enter.
async function pick(page, code) {
  await page.keyboard.press('Escape');
  // Escape shuts the card. If the cursor was in a list on that card, the browser only takes it out on its next frame.
  // A person's next key always comes after that. Wait for it here too, so the slash is not typed into a list that is gone.
  await page.waitForFunction(() => { const a = document.activeElement; return !a || a === document.body || a.getClientRects().length > 0; });
  await page.keyboard.press('/');
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.locator('#side h2')).toHaveText(code);
}
const card = page => page.locator('#side');
// One box in the row of semesters along the bottom.
const box = (page, t) => page.locator(`#rail button[data-t="${t}"]`);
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
  // Changed on purpose on December 24, 2026, with the cut list (7): there used to be a sections row here too. BMED 2110 is in a fall and cannot go in the spring the class list is for, so it has none.
  await expect(card(page).locator('.fds > .fd > summary > span, .fds > p.fd > span')).toHaveText(
    ['About this class', 'Take these first', 'This opens up', 'Change it']);
  // Changed on purpose on December 25, 2026: Why here was the second row. The owner found it unnecessary and kept none of its lines.
  // There is no list for moving it on the card. The row along the bottom does that.
  await expect(card(page).locator('select')).toHaveCount(0);
  for (const d of await card(page).locator('details.fd').all()) await expect(d).not.toHaveAttribute('open', '');

  // The rows that hold a list say how long it is, so a student knows before opening.
  const counts = await page.evaluate(() => { const m = window.__t.m(), c = m.by['BMED 2110']; return { first: Plan.needs(m.cs, c).length, opens: m.links.filter(l => l.a === c.id).length }; });
  await expect(row(page, 'Take these first').locator('small')).toHaveText(String(counts.first));
  await expect(row(page, 'This opens up').locator('small')).toHaveText(String(counts.opens));

  // Short enough to take in at a glance, and it does not scroll. It used to show about 200 words here.
  expect(await wordsShowing(page)).toBeLessThan(60);
  expect(await card(page).evaluate(s => s.scrollHeight <= s.clientHeight), 'the whole card fits without scrolling').toBe(true);
  expect((await card(page).boundingBox()).height).toBeLessThan(515);
});

test('nothing was dropped from the class card, it is all inside the parts', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');
  const facts = await page.evaluate(() => { const m = window.__t.m(), c = m.by['BMED 2110'];
    return { first: Plan.needs(m.cs, c).map(n => n.code), opens: m.links.filter(l => l.a === c.id).map(l => m.by[l.b].code), pitch: Plan.info(c.code).w }; });

  // Each part is shut, so its words are not showing yet.
  await expect(card(page).getByText(facts.pitch)).toBeHidden();

  const about = await openPart(page, 'About this class');
  await expect(about.getByText(facts.pitch)).toBeVisible();
  // The note about the class used to open with "Takes a lot of time." or "Steady work.". Since December 24, 2026 it is the board's guide in our words.
  // Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): the note is short bullets, and the guide is named when the mouse rests on one, not on the card.
  // This test's name says nothing was dropped. Three things left the card that day and are in a hover: the guide's name, which semesters the ring is, and the average over all semesters.
  await expect(about.locator('ul.bul > li').first()).toHaveAttribute('title', 'From the bmedSAB Course Guide 2026-2027.');
  await expect(about).not.toContainText('Course Guide');
  // "Runs every fall and spring" is true of every required class, so it is not said. Changed on purpose later that day: the summers are not said either, "those bullets are useless".
  await expect(about).not.toContainText(/summers/);
  await expect(about).not.toContainText('Runs every fall and spring');
  // The ring is the last three fall and spring semesters since December 24, 2026. The sentence that names them and gives the average over all semesters is what the ring says to a resting mouse.
  await expect(card(page).locator('.prof .pr').first()).toHaveAttribute('title', /^Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025\. Over all semesters it is \d\.\d\d\. Both are on Course Critique, read December 25, 2026\.$/);
  await expect(about).not.toContainText(/Recent GPA is|Course Critique/);
  // The line "Easiest tier, 3.67 average GPA" used to close this part. The owner, December 24, 2026: "there is no reason why i should see 3.67 3 seperate times on one panel",
  // "its fine to have it twice if its in that message about hwo it was pulled from course critique but thats about it". So the average shows in the ring at the top
  // and in the sentence that says where it was read, and nowhere else on the card.
  await expect(about.getByRole('button', { name: /tier, \d\.\d\d average GPA/ })).toHaveCount(0);
  await expect(about).not.toContainText(/(Hardest|Middle|Easiest) tier/);
  // Where it can go and what happens if it waits used to sit beside a list for moving the class, then under About, then under Why here.
  // Changed on purpose on December 25, 2026: the owner found the Why here part unnecessary and, asked which of its lines to keep, said "nothing is necessary".
  // So these two lines are the one thing that was dropped from the card after all, and the row along the bottom is where a student sees where a class can go.
  await expect(card(page)).not.toContainText(/Anywhere from .+ works\.|That is the only spot that works right now\./);
  await expect(card(page).locator('summary', { hasText: 'Why here' })).toHaveCount(0);
  await expect(page.locator('#wait')).toHaveCount(0);

  // Changed on purpose on December 24, 2026, with the cut list (7): the sections used to be read on BMED 2110. They are read on MATH 1552, which is in the spring the class list is for.
  await expect(card(page).locator('summary', { hasText: /sections$|^Not in / })).toHaveCount(0);
  await pick(page, 'MATH 1552');
  const times = await openPart(page, /sections$|^Not in /);
  // It says where the current list is, with a link. It used to tell the student to check OSCAR.
  await expect(times).toContainText(/Saved \w+ \d+, \d{4}\. OSCAR has the list as it is today\./);
  await expect(times).not.toContainText(/check OSCAR/i);
  await expect(times.getByRole('link', { name: 'OSCAR', exact: true })).toHaveAttribute('href', 'https://oscar.gatech.edu/');
  await expect(times.getByRole('link', { name: 'See it by professor on Course Critique' })).toBeVisible();
  await pick(page, 'BMED 2110');

  const first = await openPart(page, 'Take these first');
  for (const code of facts.first) await expect(first.getByRole('button', { name: code }), code).toBeVisible();
  const opens = await openPart(page, 'This opens up');
  for (const code of facts.opens) await expect(opens.getByRole('button', { name: code }), code).toBeVisible();

  const change = await openPart(page, 'Change it');
  // Changed on purpose on December 24, 2026, with the cut list (8): the third thing here was the link "Change these rules for me", which opened the Rules window. Both are gone.
  // BMED 2110 is in order, so it has no "Allow it for me" either. tests/paths/cuts.spec.js has the class that does.
  await expect(change.locator('.row button')).toHaveText(['I have AP or transfer credit', 'Take it out for now']);
  await expect(change.getByRole('button', { name: /rules|Allow it for me/ })).toHaveCount(0);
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
  // Changed on purpose on December 24, 2026, with the cut list (26): it used to say "of your choice".
  await expect(card(page).getByText('An upper level engineering class. You need three.')).toBeVisible();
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
  expect(await card(page).locator('.list').first().innerText()).not.toMatch(/hardest|middle|easiest|tier/i);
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

// The owner's class profile: the average GPA as the overall and three student scores under it, in small rings at the top of the card.
// He picked that look from two pictures on December 23, 2026. The scores are opinion, so the page says whose, and a class nobody rated shows only its GPA.
test('the class card opens with its profile: the recent GPA, and three student scores once the class is rated', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');
  // Since December 24, 2026 the first ring is the average of the last three fall and spring semesters on Course Critique, and it says so: Recent GPA.
  // It used to be the average over all semesters, labeled Avg GPA. That number is still on the card, in the sentence that names Course Critique.
  const gpa = await page.evaluate(() => Plan.recent('BMED 2110').g.toFixed(2)), all = await page.evaluate(() => Plan.gpa('BMED 2110').toFixed(2));
  expect(gpa, 'the recent average is not the average over all semesters').not.toBe(all);
  const rings = card(page).locator('.prof .pr');
  // The board's ratings went in on December 24, 2026, so this test no longer expects the file to be empty. Whatever the file holds for the class is what the
  // card shows, number for number, with who rated and when. Nothing is filled in from a guess.
  const file = require('../../app/ratings.js'), mine = file.c['BMED 2110'];
  if (mine) {
    await expect(rings).toHaveCount(4);
    await expect(rings.nth(1)).toHaveAccessibleName(`Time it takes, ${mine.time} of 5`);
    await expect(rings.nth(2)).toHaveAccessibleName(`Complexity, ${mine.ideas} of 5`);
    await expect(rings.nth(3)).toHaveAccessibleName(`Useful for BME, ${mine.use} of 5`);
    await expect(rings.nth(1)).toHaveText(`${mine.time}Time`);
    // The sentence about whose ratings they are came off the card the same day, at his word. How it works says it once.
    await expect(await openPart(page, 'About this class')).not.toContainText(/student ratings/);
    await page.evaluate(() => window.__t.go({ fold: {} }));
  }
  // A class nobody has rated shows the GPA alone.
  await page.evaluate(() => { delete RATINGS.c['BMED 2110']; window.__t.go({}); });
  await expect(rings).toHaveCount(1);
  await expect(rings.first()).toHaveAccessibleName(`Recent GPA ${gpa}`);
  await expect(rings.first()).toHaveText(`${gpa}Recent GPA`);
  // It sits right under the name of the class, above the line about when it is taken.
  const top = await card(page).locator('.prof').boundingBox(), name = await card(page).locator('p.sub').boundingBox(), when = await card(page).getByText('You take it in semester 3.').boundingBox();
  expect(top.y).toBeGreaterThan(name.y);
  expect(top.y + top.height).toBeLessThanOrEqual(when.y + 1);

  // Once the class is rated, the three scores sit beside the GPA, each out of 5. He asked for one word in place of Hard ideas and chose Complexity.
  await page.evaluate(() => { RATINGS.by = 'the test board'; RATINGS.when = 'Spring 2027'; RATINGS.c['BMED 2110'] = { time: 4, ideas: 3, use: 5 }; window.__t.go({}); });
  await expect(rings).toHaveCount(4);
  await expect(rings.locator('small')).toHaveText(['Recent GPA', 'Time', 'Complexity', 'Useful']);
  await expect(rings.nth(1)).toHaveAccessibleName('Time it takes, 4 of 5');
  await expect(rings.nth(2)).toHaveAccessibleName('Complexity, 3 of 5');
  await expect(rings.nth(3)).toHaveAccessibleName('Useful for BME, 5 of 5');
  // A ring is drawn as far round as its score: 5 of 5 goes all the way, 3 of 5 goes three fifths.
  const round = n => rings.nth(n).locator('circle.a').evaluate(c => { const [on, all] = c.getAttribute('stroke-dasharray').split(' ').map(Number); return +(on / all).toFixed(2); });
  expect([await round(1), await round(2), await round(3)]).toEqual([0.8, 0.6, 1]);
  await expect(await openPart(page, 'About this class')).not.toContainText(/student ratings/);
  // A class Course Critique has no recent semesters for keeps the average over all semesters in its ring, under its old name.
  await page.evaluate(() => { window.__keep = Plan.recent; Plan.recent = () => null; window.__t.go({}); });
  await expect(rings.first()).toHaveAccessibleName(`Average GPA ${all}`);
  await expect(rings.first()).toHaveText(`${all}Avg GPA`);
  // Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): this sentence was under About this class. It is what the ring says to a resting mouse.
  await expect(rings.first()).toHaveAttribute('title', `The average GPA is ${all} on Course Critique, read December 25, 2026.`);
  await page.evaluate(() => { Plan.recent = window.__keep; window.__t.go({}); });
  await expect(rings.first()).toHaveText(`${gpa}Recent GPA`);
  // The card is still short with the profile on it.
  await page.evaluate(() => window.__t.go({ fold: {} }));
  expect(await card(page).evaluate(s => s.scrollHeight <= s.clientHeight), 'the whole card fits without scrolling').toBe(true);

  // A score that is not a whole number from 1 to 5 is a mistake in the file. The page shows no scores for that class and keeps the GPA.
  await page.evaluate(() => { RATINGS.c['BMED 2110'].use = 6; window.__t.go({}); });
  await expect(rings).toHaveCount(1);
  // An elective spot with no class chosen has nothing to profile.
  await pick(page, 'Depth Elective 1');
  await expect(card(page).locator('.prof')).toHaveCount(0);
});

// A tester asked why a class goes in a semester and what it is paired with, and a part named Why here answered on the class card.
// Changed on purpose on December 25, 2026: the owner found that part unnecessary ("i think for the most part the why here section is unnecesary") and, asked which of
// its lines to keep, said "nothing is necessary". This test held those lines. It now holds that they are gone and that the row along the bottom still says
// where a class can go, from the same rule as before.
test('the class card has no Why here part, and the row along the bottom still says where a class can go', async ({ page }) => {
  await openApp(page);
  const GONE = /four year plan has it|Any earlier and|Any later and|would be waiting on it|comes to \d+ hours|Anywhere from|It can wait|If it waits/;
  const bare = async () => { await expect(row(page, 'Why here')).toHaveCount(0); await page.evaluate(() => document.querySelectorAll('#side details').forEach(d => { d.open = true; })); await expect(card(page)).not.toContainText(GONE); };
  await pick(page, 'BMED 2110');
  await bare();
  const facts = await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(), c = m.by['BMED 2110'], r = Plan.room(p, c.id), sems = m.all.filter(t => t > 0 && t % 1 === 0), before = sems.filter(t => t < r.lo).pop(), after = sems.find(t => t > r.hi);
    return { before, after, early: Plan.verdict(m.cs, c.id, before), late: Plan.verdict(m.cs, c.id, after) }; });
  // One semester before the range is too early and one after is too late, and the row along the bottom says so.
  expect(facts.early.v).toBe('early');
  expect(facts.late.v).toBe('late');
  await expect(box(page, facts.before)).toHaveAttribute('title', 'too early');
  // One later is held up only by classes that can slide later inside the plan, so since December 24, 2026 its box says how many move and no longer says too late.
  await expect(box(page, facts.after)).toHaveAttribute('title', /^In this plan, \d+ (class moves|classes move)$/);

  // A class nothing waits on, where it is and after a move.
  await pick(page, 'APPH 1040');
  await bare();
  await box(page, 5).click();
  await expect(card(page).getByText('You take it in semester 5.')).toBeVisible();
  await bare();
});

// The owner: "when you get to a panel you should also get access to what classes you could move to that panel. like all classes that are ahead that could be moved earlier".
test('a semester card lists the later classes that could move up into it, and pressing one moves it', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ focus: 1, sel: null, side: null }));
  const up = await openPart(page, 'Could move up to here');
  // What the list should hold, worked out here from the rule a drop is judged by: every later class that works in semester 1 and has been running in a fall.
  const want = await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(), blank = c => c.slot && !c.filled, kinds = new Set();
    return m.cs.filter(c => c.t > 1 && !c.gone && !c.done).sort((a, b) => blank(a) - blank(b) || a.t - b.t || m.rows[a.id] - m.rows[b.id])
      .filter(c => Plan.verdict(m.cs, c.id, 1).v === 'ok' && Plan.runs(p, c, 1) && (!blank(c) || !kinds.has(Plan.kindOf(c)) && kinds.add(Plan.kindOf(c)))).map(c => c.id); });
  expect(want.length).toBeGreaterThan(2);
  expect(await up.locator('[data-up]').evaluateAll(B => B.map(b => b.dataset.up))).toEqual(want);
  await expect(row(page, 'Could move up to here').locator('small')).toHaveText(String(want.length));
  // A class that needs something first is not offered. MATH 1552 needs MATH 1551, which is in semester 1.
  expect(want).not.toContain('MATH 1552');
  // An elective spot shows once for each kind, the nearest one, however many there are later on.
  expect(await up.locator('[data-up]').evaluateAll(B => B.map(b => b.dataset.up).filter(i => /^Breadth Elective/.test(i)))).toEqual(['Breadth Elective 1']);
  // Each one says where it comes from.
  await expect(up.locator('[data-up="APPH 1040"]')).toContainText('From semester 2');

  // Pressing one moves it here. The card stays on this semester and the class leaves the list.
  await up.locator('[data-up="APPH 1040"]').click();
  expect((await plan(page)).sem['APPH 1040']).toBe(1);
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 1.');
  await expect(card(page).locator('h2')).toHaveText('Semester 1');
  await expect(card(page).locator('[data-up="APPH 1040"]')).toHaveCount(0);
  await expect(card(page).locator('.list').first().getByRole('button', { name: /APPH 1040/ })).toBeVisible();
  // Undo, at the top of the page, puts it back. A move from this list is a move like any other.
  await page.locator('#undo').click();
  expect((await plan(page)).sem['APPH 1040']).toBe(2);

  // The last semester has nothing after it, so it has no such row.
  await page.evaluate(() => window.__t.go({ focus: 8, sel: null, side: null }));
  await expect(card(page).locator('.fds > .fd > summary > span')).toHaveText(['Workload', 'Add a class']);
});

test('the row along the bottom turns green or red for a picked class, and pressing a box moves it', async ({ page }) => {
  await openApp(page);
  // One box for every semester, summers and credit included, with the short names and nothing else in them.
  const terms = await page.evaluate(() => window.__t.m().all);
  await expect(page.locator('#rail button')).toHaveCount(terms.length);
  await expect(page.locator('#rail button')).toHaveText(['AP', 'Sem 1', 'Sem 2', 'Sum 1', 'Sem 3', 'Sem 4', 'Sum 2', 'Sem 5', 'Sem 6', 'Sum 3', 'Sem 7', 'Sem 8']);
  // Semesters are bold. Summers and AP are regular and upright, in dashed boxes.
  const lettering = t => box(page, t).evaluate(b => { const c = getComputedStyle(b); return { weight: +c.fontWeight, style: c.fontStyle, edge: c.borderTopStyle }; });
  expect(await lettering(1)).toEqual({ weight: 660, style: 'normal', edge: 'solid' });
  expect(await lettering(2.5)).toEqual({ weight: 450, style: 'normal', edge: 'dashed' });
  expect(await lettering(0)).toEqual({ weight: 450, style: 'normal', edge: 'dashed' });
  // Nothing is picked, so no box has a color.
  await expect(page.locator('#rail .ok, #rail .no, #rail .on')).toHaveCount(0);

  await pick(page, 'APPH 1040');
  await expect(box(page, 2)).toHaveClass(/\bon\b/);
  await expect(box(page, 2)).toHaveAccessibleName(/^Semester 2, .*, here now$/);
  await expect(box(page, 3)).toHaveClass(/\bok\b/);
  await expect(box(page, 3)).toHaveAccessibleName(/^Semester 3, .*, works$/);
  await expect(box(page, 3)).toHaveAttribute('title', 'works');
  await expect(box(page, 0)).toHaveAccessibleName(/^AP or transfer credit, /);

  await box(page, 3).click();
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(3);
  await expect(box(page, 3)).toHaveClass(/\bon\b/);

  await pick(page, 'MATH 1551');
  const before = await plan(page);
  // Every box agrees with the rule that decides a drop, so the row never calls a spot fine when it is not.
  const rows = await page.evaluate(() => { const id = window.__t.ui.sel, c = window.__t.m().by[id];
    return window.__t.m().all.map(t => { const b = document.querySelector(`#rail button[data-t="${t}"]`), v = Plan.verdict(window.__t.m().cs, id, t).v; return { t, here: c.t === t, rule: v, box: b.classList.contains('on') ? 'on' : b.classList.contains('ok') ? 'ok' : b.classList.contains('mv') ? 'mv' : b.classList.contains('no') ? 'no' : 'none' }; }); });
  // Since December 24, 2026 a too late spot that works when other classes move with it is amber, not red. It is still never green.
  for (const r of rows) { const want = r.here ? ['on'] : r.rule === 'ok' ? ['ok'] : r.rule === 'late' ? ['no', 'mv'] : ['no']; expect(want, `the box for ${r.t}, where the rule says ${r.rule}`).toContain(r.box); }
  expect(rows.filter(r => r.box === 'mv').length, 'MATH 1551 one semester later only moves MATH 1552 and what follows it').toBeGreaterThan(0);
  expect(rows.filter(r => r.box === 'no').length, 'some boxes are red').toBeGreaterThan(0);
  expect(rows.filter(r => r.box === 'ok').length, 'and some are green').toBeGreaterThan(0);

  // Green and red are what is drawn, in the same green and red the rest of the page uses.
  const drawn = await page.evaluate(() => { const probe = document.body.appendChild(document.createElement('i')), as = v => { probe.style.color = `var(--${v})`; return getComputedStyle(probe).color; }, edge = s => getComputedStyle(document.querySelector(s)).borderTopColor;
    const out = { green: as('green'), red: as('red'), ok: edge('#rail .ok'), no: edge('#rail .no') }; probe.remove(); return out; });
  expect(drawn.ok).toBe(drawn.green);
  expect(drawn.no).toBe(drawn.red);

  // A spot that does not work is red. Pressing it gives the reason, and the plan is untouched.
  await expect(box(page, 6)).toHaveClass(/\bno\b/);
  await expect(box(page, 6)).toHaveAccessibleName(/^Semester 6, .*, too late$/);
  await expect(box(page, 6)).toHaveAttribute('title', 'too late');
  await box(page, 6).click();
  await expect(page.locator('#toast')).toContainText('MATH 1551 cannot go in semester 6. MATH 1552 needs it first.');
  expect(await plan(page)).toEqual(before);
  await expect(box(page, 1)).toHaveClass(/\bon\b/);
});

test('an internship moves from the row too', async ({ page }) => {
  await openApp(page);
  // Add a summer internship from More, then open its card.
  await page.locator('#morebtn').click();
  await page.locator('#work').click();
  await page.locator('#jn').fill('Made Up Devices');
  await page.locator('#side [data-act="addwork"]').click();
  const job = (await plan(page)).work[0];
  expect(job, 'the internship was added').toBeTruthy();
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), job.id);

  // Changed on purpose on December 24, 2026, with the cut list (22): the card used to say how to move it. That line is gone. It still has no list of its own, and the row along the bottom still moves it.
  await expect(card(page)).not.toContainText('To move it, drag the tile');
  await expect(card(page).locator('select')).toHaveCount(0);
  // The credit box is red, because work cannot go there, and pressing it says so.
  await expect(box(page, job.t)).toHaveClass(/\bon\b/);
  await expect(box(page, 0)).toHaveClass(/\bno\b/);
  await box(page, 0).click();
  await expect(page.locator('#toast')).toContainText('Work cannot go in the credit panel.');
  expect((await plan(page)).work[0].t).toBe(job.t);
  // Another summer is green, and pressing it moves the internship there.
  const other = await page.locator('#rail button.su.ok').evaluateAll(list => list.map(b => b.dataset.t).filter(t => +t % 1)[0]);
  expect(other, 'another summer is open').toBeTruthy();
  await box(page, other).click();
  expect((await plan(page)).work[0].t).toBe(+other);
});

test('the row shows on a computer with the 3D view, slim and out of the way', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#rail')).toBeVisible();
  // One slim line of boxes at the very bottom, in the middle of the window.
  const { width, height } = page.viewportSize(), at = () => page.locator('#rail button').evaluateAll(list => list.map(b => { const q = b.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; }));
  const r = await at();
  expect(Math.max(...r.map(q => q.b)), 'at the bottom').toBeGreaterThan(height - 20);
  expect(Math.min(...r.map(q => q.t)), 'and slim').toBeGreaterThan(height - 50);
  expect(Math.abs((r[0].l + r[r.length - 1].r) / 2 - width / 2), 'in the middle').toBeLessThan(2);
  // Only the boxes take clicks. Between two of them, and beside the row, the pointer still reaches the 3D view.
  const under = (x, y) => page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [x, y]);
  expect(await under((r[0].r + r[1].l) / 2, (r[0].t + r[0].b) / 2)).toBe('cv');
  expect(await under(r[0].l - 40, (r[0].t + r[0].b) / 2)).toBe('cv');
  // The 3D view is laid out in the same room as before the row was here: 54 pixels kept clear at the bottom, which the row fits inside.
  // So the stack, and how it opens, sit exactly where they did.
  const room = () => page.evaluate(() => new Promise(done => { const s = window.__t.scene, real = s.resize; s.resize = function (w, h, i) { s.resize = real; done(i.b); return real.apply(this, arguments); }; window.dispatchEvent(new Event('resize')); }));
  expect(await room()).toBe(54);
  expect(height - r[0].t, 'the row fits in that room').toBeLessThanOrEqual(54);

  // It does not move when a class is picked or a semester is opened. Everything else holds still.
  await pick(page, 'APPH 1040');
  expect(await at()).toEqual(r);
  expect(await room(), 'the 3D view keeps the same room with a class picked').toBe(54);
  await page.keyboard.press('Escape');

  // Pressing a box with nothing picked opens that semester, the same as its number key. The card steps to the next and the one before.
  await settle(page);
  await box(page, 3).click();
  await expect(card(page).getByRole('heading', { name: 'Semester 3' })).toBeVisible();
  await expect(box(page, 3)).toHaveClass(/\bon\b/);
  expect(await at()).toEqual(r);
  expect(await room(), 'and with a semester open').toBe(54);
  // Changed on purpose on December 24, 2026, with the cut list (28): the card had two small arrows for this on a computer. They are gone, and the arrow keys step the same way.
  await expect(card(page).getByRole('button', { name: /Next semester|Previous semester/ })).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(card(page).getByRole('heading', { name: 'Semester 4' })).toBeVisible();
  await expect(box(page, 4)).toHaveClass(/\bon\b/);
  await page.keyboard.press('ArrowLeft');
  await expect(card(page).getByRole('heading', { name: 'Semester 3' })).toBeVisible();

  // The card is only as tall as what is in it, and it stops above the row.
  const side = await card(page).boundingBox();
  expect(side.height).toBeLessThan(520);
  expect(side.y + side.height).toBeLessThan(r[0].t);
});

test('the semester card folds its workload and its add box', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ focus: 6, sel: null, side: null }));
  await expect(card(page).locator('.fds > .fd > summary > span')).toHaveText(['Workload', 'Could move up to here', 'Add a class']);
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
  // Changed on purpose on December 24, 2026, with the cut list (19): "Every class comes after what it needs." is gone from this card. The title already says the plan works. The printed sheet keeps its copy.
  await expect(card(page)).not.toContainText('Every class comes after what it needs.');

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
    await expect(page.locator('#rail button[data-t="1"]')).toBeVisible();

    await page.evaluate(() => window.__t.go({ sel: 'BMED 2110', side: null }));
    await expect(card(page).locator('h2')).toHaveText('BMED 2110');
    // Semester 4 used to be red and say too late. It works if two classes move with it, and the box says so in amber (December 24, 2026). Semester 6 is still too late.
    await expect(page.locator('#rail button[data-t="4"]')).toHaveAccessibleName(/^Semester 4, .*, In this plan, 2 classes move$/);
    await expect(page.locator('#rail button[data-t="4"]')).toHaveClass(/\bmv\b/);
    await expect(page.locator('#rail button[data-t="6"]')).toHaveAccessibleName(/^Semester 6, .*, too late$/);
    await expect(page.locator('#rail button[data-t="6"]')).toHaveClass(/\bno\b/);
    await expect(page.locator('#rail button[data-t="4"]')).toHaveText('Sem 4');
    // A box is tall enough for a finger.
    expect((await page.locator('#rail button[data-t="4"]').boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await wordsShowing(page)).toBeLessThan(60);
    await expect(card(page).locator('select')).toHaveCount(0);
  });
});

// How hard a class runs, on the rows a student chooses from. The owner on the Build list, December 23, 2026: "it should be some sort of ranking showing which ones are hard
// and which ones are easier", and "i get no actual information by just having those labels". The picks for an elective spot and the list of all classes had the same gap.
// Changed on purpose on December 25, 2026. The owner sent a picture of ID 2202 saying 3.64 from 2014 to 2017 and asked "why are certain courses using old GPA data when theres
// new data that exist on course critique". Every class was read off Course Critique that day, so no row is marked older and no ring says 2014 to 17. The end of this test
// looked for a class with only old grades and now looks at ID 2202 with today's number.
test('a class to choose from shows its average GPA and tier bar on its row, and none of them is from 2014 to 2017', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ sel: 'Depth Elective 2', side: null, focus: null }));
  const picks = await openPart(page, 'Good picks for this spot');
  const rows = await picks.locator('.idea').evaluateAll(L => L.map(b => ({ code: b.querySelector('b').textContent, says: (b.querySelector('.ig') || { textContent: '' }).textContent, bar: (b.querySelector('.ig .td') || { title: '' }).title })));
  const facts = await page.evaluate(L => L.map(c => ({ gpa: Plan.gpa(c), fresh: Plan.onCC(c), tier: Plan.tier(c) })), rows.map(r => r.code));
  expect(rows.length).toBeGreaterThan(2);
  rows.forEach((r, i) => { const f = facts[i], g = f.gpa ? f.gpa.toFixed(2) : '';
    // The number is the one the tiers use, and a class with no grades shows nothing rather than a guess.
    expect(r.says, r.code).toBe(g ? g + (f.fresh ? '' : ' older') : '');
    expect(r.bar, r.code).toBe(g ? `${['', 'Hardest', 'Middle', 'Easiest'][f.tier]} tier, ${g} average GPA${f.fresh ? '' : ' from 2014 to 2017'}` : ''); });
  expect(rows.filter(r => r.says).length, 'picks that show a GPA').toBeGreaterThan(1);

  // The list of all classes does the same. Find one class with grades and one with none, and look at each row. No class has only old grades.
  const want = await page.evaluate(() => { const p = window.__t.plan(), all = [...new Set(['depth', 'breadth', 'soc', 'hum'].flatMap(k => Optimize.pool(k, p)))].filter(c => Plan.info(c));
    return { fresh: all.find(c => Plan.onCC(c)), old: all.filter(c => Plan.gpa(c) && !Plan.onCC(c)), none: all.find(c => !Plan.gpa(c)), everywhere: Object.keys(Plan.LIST.c).filter(c => Plan.gpa(c) && !Plan.onCC(c)) }; });
  expect(want.old, 'electives that still show a number from 2014 to 2017').toEqual([]);
  expect(want.everywhere, 'classes anywhere in the list that still show a number from 2014 to 2017').toEqual([]);
  await page.keyboard.press('Escape');
  await page.locator('#morebtn').click();
  await page.locator('#classes').click();
  const find = async code => { await page.locator('#bq').fill(code); const row = card(page).locator('.idea', { has: page.locator('b', { hasText: new RegExp('^' + code.replace(/[+]/g, '\\+') + '$') }) }); await expect(row).toHaveCount(1); return row; };
  const g = c => page.evaluate(x => Plan.gpa(x).toFixed(2), c);
  await expect((await find(want.fresh)).locator('.ig')).toHaveText(await g(want.fresh));
  await expect((await find(want.none)).locator('.ig')).toHaveCount(0);
  // ID 2202, the class in the owner's picture. Its row says 3.69, the number on its page on Course Critique that day, and nothing about older.
  const old = await find('ID 2202');
  await expect(old.locator('.ig')).toHaveText('3.69');
  // 3.69 is the middle since the owner moved the colors the same day: "3.2 to 3.7 is yellow, 3.7 and up is green".
  await expect(old.locator('.ig .td')).toHaveAttribute('title', 'Middle tier, 3.69 average GPA');

  // Opened, its ring is the last three fall and spring semesters like any other class, and a resting mouse is told where both numbers are from.
  await old.click();
  const ring = card(page).locator('.prof .pr');
  await expect(ring).toHaveCount(1);
  await expect(ring.locator('small')).toHaveText('Recent GPA');
  await expect(ring).toHaveAccessibleName('Recent GPA 3.75');
  await expect(ring).toHaveAttribute('title', 'Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025. Over all semesters it is 3.69. Both are on Course Critique, read December 25, 2026.');
  await expect(card(page)).not.toContainText(/2014|older/);
  // The label stays inside the card.
  const box = await ring.locator('small').boundingBox(), side = await card(page).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(side.x + 10);
});

// The class card is a little bigger than the other cards on a computer. The owner, December 24, 2026: "the numebrs inside the circle are a little too small and the font
// is a bit small", and not by much, "i still like how its off to the side". He picked B from class-card-size-options.png: rings a fifth bigger, text one step up,
// the card 330 wide where the other cards are 310. A phone is as it was.
const sized = (page, sel) => card(page).locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), font: parseFloat(getComputedStyle(e).fontSize) }; });
const placed = page => card(page).evaluate(s => { const r = s.getBoundingClientRect(); return { w: Math.round(r.width), gap: Math.round(innerWidth - r.right), bottom: Math.round(r.bottom), scrolls: s.scrollHeight > s.clientHeight, big: s.classList.contains('classcard') }; });
// How tall a number inside a ring is on the screen. It is drawn in the ring's own units, so it grows with the ring.
const ringNumber = (page, n) => card(page).locator('.pr svg text').nth(n).evaluate(t => { const s = t.ownerSVGElement; return parseFloat(getComputedStyle(t).fontSize) * s.getBoundingClientRect().width / s.viewBox.baseVal.width; });

test('on a computer the class card is 330 wide with bigger rings and text one step up, and the other cards are as they were', async ({ page }) => {
  await openApp(page);
  await pick(page, 'BMED 2110');
  let at = await placed(page);
  expect(at.big, 'the card of a class is marked').toBe(true);
  expect(at.w).toBe(330);
  // Still off to the side: 14 from the right edge, as it always was, and under a quarter of this window.
  expect(at.gap).toBe(14);
  expect(at.w / 1360).toBeLessThan(0.25);

  // The rings are 50 across where they were 42, so the numbers in them are a fifth bigger. A rating was 12.5 tall and a GPA 11.
  expect(await sized(page, '.pr svg')).toMatchObject({ w: 50, h: 50 });
  expect(await ringNumber(page, 0), 'the GPA in its ring').toBeGreaterThan(13);
  expect(await ringNumber(page, 1), 'a rating in its ring').toBeGreaterThan(14.5);
  expect((await sized(page, '.pr small')).font, 'the name under a ring').toBe(13);

  // Text one step up: the line under the title, the rows, the note under About this class and the list of sections.
  expect((await sized(page, '.s.sub')).font).toBe(15.5);
  expect((await sized(page, 'details.fd > summary')).font).toBe(16);
  await openPart(page, 'About this class');
  expect((await sized(page, 'details.fd .fb p.s')).font).toBe(15.5);
  // Changed on purpose on December 24, 2026, with the cut list (7): BMED 2110 has no sections row any more, since it cannot go in that spring. The list of sections is measured on MATH 1552, which is in it.
  await pick(page, 'MATH 1552');
  await openPart(page, 'Spring 2027 sections');
  expect((await sized(page, '.secs li')).font).toBe(15);
  expect((await sized(page, '.secs li small')).font).toBe(14);
  // The title is the size it was. Only C in the picture made it bigger.
  expect((await sized(page, 'h2')).font).toBe(21);

  // With every row open the card still ends above the row of semesters and scrolls inside itself.
  await card(page).evaluate(s => s.querySelectorAll('details').forEach(d => { d.open = true; }));
  at = await placed(page);
  expect(at.scrolls).toBe(true);
  expect(at.bottom).toBeLessThanOrEqual(await page.evaluate(() => Math.round(document.querySelector('#rail').getBoundingClientRect().top)));

  // The other cards are 310 wide with the text they had: a semester, Tiers and the Build card.
  for (const [name, to] of [['a semester', { sel: null, focus: 3 }], ['Tiers', { sel: null, focus: null, side: 'tiers' }], ['Build', { sel: null, focus: null, side: 'build' }]]) {
    await page.evaluate(to => window.__t.go(to), to);
    await expect(card(page), name).toBeVisible();
    at = await placed(page);
    expect([at.big, at.w, at.gap], `the card of ${name}`).toEqual([false, 310, 14]);
  }
  await page.evaluate(() => window.__t.go({ sel: null, side: null, focus: 3 }));
  expect((await sized(page, 'details.fd > summary')).font, 'a row on the semester card').toBe(15);

  // Looking at a class before adding it is a card about one class too, so it is the same size as the class card.
  await page.evaluate(() => window.__t.go({ sel: null, focus: null, side: 'offer', open: 'MGT 3000' }));
  await expect(card(page).locator('h2')).toHaveText('MGT 3000');
  at = await placed(page);
  expect([at.big, at.w]).toEqual([true, 330]);
  expect(await sized(page, '.pr svg')).toMatchObject({ w: 50, h: 50 });
});

test('in a small computer window the bigger class card still leaves most of the view clear', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await openApp(page);
  await page.evaluate(() => window.__t.go({ sel: 'BMED 2110' }));
  await expect(card(page).locator('h2')).toHaveText('BMED 2110');
  const at = await placed(page);
  expect([at.w, at.gap]).toEqual([330, 14]);
  expect(at.w / 900).toBeLessThan(0.4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), 'the page scrolls sideways').toBe(false);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the class card is the size it was: rings 42 across and the text it had', async ({ page }) => {
    await openApp(page);
    await page.locator('#tour').getByRole('button', { name: 'Just look around' }).tap();
    await page.evaluate(() => window.__t.go({ sel: 'BMED 2110', side: null }));
    await expect(card(page).locator('h2')).toHaveText('BMED 2110');
    expect((await placed(page)).w).toBe(390 - 16);
    expect(await sized(page, '.pr svg')).toMatchObject({ w: 42, h: 42 });
    expect((await sized(page, '.pr small')).font).toBe(12);
    expect((await sized(page, '.s.sub')).font).toBe(14.5);
    expect((await sized(page, 'details.fd > summary')).font).toBe(15);
  });
});

// ---------- About this class as short bullets
// The owner, December 25, 2026, on a picture of five bullets he had picked: "almost all of that information is unnecessary", "i really only want the very crucial
// information that aids the student in making a decision", not "filler stuff that is useless and more or less applicable to all courses". So the list holds what the
// work is like and when the class runs if that is not every fall and spring. Where the numbers and the notes come from is said when the mouse rests on the GPA ring
// or on a bullet, and no longer on the card.
// Changed on purpose a few hours later. The list also had a bullet for a class's summers, "Ran in 4 of the last 4 summers, 3 of them online only. OSCAR shows who can
// take it". He: "get rid of all things that say ran in summers or whatever those bullets are useless". The three tests below held that bullet and now hold that it is gone.
const aboutOf = async (page, id) => { await page.evaluate(i => window.__t.go({ sel: i, side: null, focus: null }), id); await expect(card(page).locator('h2')).toContainText(id.split('/')[0]); return openPart(page, 'About this class'); };
const bulletsOf = part => part.locator('ul.bul > li');

test('About this class is short bullets: what the work is like, nothing about summers, and nothing that is true of every class', async ({ page }) => {
  await openApp(page);
  const about = await aboutOf(page, 'BMED 2400'), ring = card(page).locator('.prof .pr').first();
  await expect(bulletsOf(about)).toHaveText(['A homework set every week that can take a long time', 'A project of your own that runs all semester', 'Two midterms and a final']);
  await expect(about).not.toContainText(/summers|OSCAR/);
  // What else is under About is as it was: what the class is, and the classes that also count.
  await expect(about.locator('p.pitch')).toHaveText('Statistics for real experiments. Most of the data electives ask for it.');
  await expect(about).toContainText('ISYE 3770 or CEE 3770 also counts');
  // None of what he called filler is on the card.
  for (const gone of ['Runs every fall and spring', 'Recent GPA is', 'Over all semesters', 'Course Critique', 'Course Guide', 'bmedSAB']) await expect(about, gone).not.toContainText(gone);
  // A resting mouse still gets it: the ring says where its number is from, and a bullet from the guide says which guide.
  await expect(ring).toHaveAttribute('title', /^Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025\. Over all semesters it is \d\.\d\d\. Both are on Course Critique, read December 25, 2026\.$/);
  await expect(ring).toHaveAccessibleName(/^Recent GPA \d\.\d\d$/);
  for (const n of [0, 1, 2]) await expect(bulletsOf(about).nth(n)).toHaveAttribute('title', 'From the bmedSAB Course Guide 2026-2027.');
  // The list is drawn like the gray lines it took the place of, with a round mark in front of each.
  const look = await about.evaluate(d => { const u = d.querySelector('ul.bul'), li = getComputedStyle(u.querySelector('li')), p = getComputedStyle(d.querySelector('p.s')); return { mark: li.listStyleType, same: li.color === p.color && li.fontSize === p.fontSize, inside: u.getBoundingClientRect().right <= d.getBoundingClientRect().right + .5 }; });
  expect(look).toEqual({ mark: 'disc', same: true, inside: true });
  // A class the guide has no page for has no list at all, only what the class is.
  const plain = await aboutOf(page, 'CHEM 1315');
  await expect(plain.locator('ul.bul')).toHaveCount(0);
  await expect(plain.locator('p.pitch')).toBeVisible();
  await expect(plain).not.toContainText(/summers|every fall and spring/);
});

test('every class in the plan: none says it runs every fall and spring, none counts its summers, and a class that missed a semester still says so', async ({ page }) => {
  await openApp(page);
  const all = await page.evaluate(() => window.__t.m().cs.filter(c => !c.slot).map(c => { const l = Plan.info(c.code) || {}; return [c.id, l.u || 0, l.uo || 0]; }));
  expect(all.length).toBeGreaterThan(25);
  for (const [id, u, uo] of all) {
    const about = await aboutOf(page, id);
    await expect(about, id).not.toContainText(/every fall and spring|of the last 4 summers|Ran in \d/);
  }
  // A class that has not run in every fall and spring says how it has run. That is the first thing in the list on its page.
  const odd = await page.evaluate(() => Object.entries(BME_LIST.c).filter(([, l]) => l.w && l.f + l.s > 1 && !(l.f >= BME_LIST.falls && l.s >= BME_LIST.springs)).map(x => x[0]).slice(0, 6));
  expect(odd.length).toBe(6);
  for (const code of odd) {
    await page.evaluate(c => window.__t.go({ side: 'offer', open: c, sel: null }), code);
    await expect(card(page).locator('h2')).toHaveText(code);
    await expect(card(page).locator('ul.bul > li').first(), code).toHaveText(/^(Runs most falls and springs, \d of the last \d falls and \d of the last \d springs|Fall only lately, \d of the last \d|Spring only lately, \d of the last \d|Runs some semesters)$/);
  }
  // The page of a class has the same list. For BMED 2400, which runs every fall and spring, that is no list at all: the summer bullet was the only thing in it.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'BMED 2400', sel: null }));
  await expect(card(page).locator('h2')).toHaveText('BMED 2400');
  await expect(card(page).locator('ul.bul')).toHaveCount(0);
  // The one thing still said about summer is when summer is the only time a class runs, because that decides when it can be taken. Counting summers is gone everywhere.
  const only = await page.evaluate(() => Object.entries(BME_LIST.c).filter(([c, l]) => !/ [6-9]/.test(c) && !(l.f + l.s) && l.u).map(x => x[0]));
  expect(only.length).toBeGreaterThan(0);
  await page.evaluate(c => window.__t.go({ side: 'offer', open: c, sel: null }), only[0]);
  await expect(card(page).locator('ul.bul > li')).toHaveText(['Summer only lately']);
  expect(await page.evaluate(() => document.querySelector('script[src*="ui.js"]') && fetch('ui.js').then(r => r.text()).then(t => /of the last 4 summers/.test(t.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'))))).toBe(false);
});

test('on a phone the bullets fit the card and are as big as the lines around them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openApp(page);
  const about = await aboutOf(page, 'BMED 2110');
  await expect(bulletsOf(about)).toHaveText(['Homework and a quiz every week', 'Two midterms, a final and a project', 'The homework is long, so start early and work with classmates']);
  const fit = await about.evaluate(d => { const u = d.querySelector('ul.bul').getBoundingClientRect(), c = document.querySelector('#side').getBoundingClientRect(); return [u.left >= c.left, u.right <= c.right + .5, getComputedStyle(d.querySelector('ul.bul li')).fontSize]; });
  expect(fit).toEqual([true, true, '14.5px']);
});

// A section with no grades. Course Critique counts it as a zero, so the number at the top of its page can be lower than the grades of its own sections: on December 25, 2026
// its page for BMED 3410 said 3.02 and 19 sections tracked, and those 19 average 3.19. The planner leaves a section with no grades out, and a resting mouse is told what the
// page shows and why, so a student who looks the class up is not left with two numbers and no reason.
test('where the page on Course Critique shows a lower number, the planner leaves empty sections out and the ring says so', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ sel: 'BMED 3410' }));
  const side = page.locator('#side'), ring = side.locator('.prof .pr').first();
  // The bar beside the name goes by 3.19. Changed on purpose a few hours after this was written: the owner moved the colors to "3.2 and below is red", so 3.19 is the
  // hardest tier. For those hours, with the cut at 3.05, it was the middle one.
  await expect(side.locator('h2 .td')).toHaveAttribute('title', 'Hardest tier, 3.19 average GPA');
  await expect(side.locator('h2 .td')).toHaveClass(/\bt1\b/);
  expect(await page.evaluate(() => [Plan.gpa('BMED 3410'), Plan.tier('BMED 3410'), Plan.ccPage('BMED 3410')])).toEqual([3.19, 1, { g: 3.02, empty: 2 }]);
  await expect(ring).toHaveAttribute('title', "Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025. Over all semesters it is 3.19. Both are on Course Critique, read December 25, 2026. Course Critique's own page says 3.02, because it counts 2 sections with no grades as zeros.");
  // The sentence is for the mouse only. Nothing about it is printed on the card.
  await expect(side).not.toContainText(/own page|no grades/);

  // One empty section is said as one. BMED 4500 is not in a BME plan, so it is opened from the list of all classes. It last ran in Spring 2024, and before that in 2019,
  // so its ring is Spring 2024 alone: a semester that is years old is not part of a recent average.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'BMED 4500', sel: null }));
  const one = side.locator('.prof .pr').first();
  await expect(one).toHaveAccessibleName('Recent GPA 3.58');
  await expect(one).toHaveAttribute('title', "Recent GPA is Spring 2024. Over all semesters it is 3.86. Both are on Course Critique, read December 25, 2026. Course Critique's own page says 3.62, because it counts 1 section with no grades as a zero.");

  // A class whose page shows the same number has nothing added, and a masters plan, which shows no grade numbers, has none of this.
  await page.evaluate(() => window.__t.go({ side: null, open: null, sel: 'BMED 3100' }));
  await expect(ring).toHaveAttribute('title', /Both are on Course Critique, read December 25, 2026\.$/);
});

// A ring that says Recent GPA is never an average with an old semester in it. HTS 3020 ran in Fall 2025 and, before that, in 2013.
test('a class that runs every few years shows its newest semester alone, and one that has not run lately shows the average over all semesters', async ({ page }) => {
  await openApp(page);
  const side = page.locator('#side'), ring = side.locator('.prof .pr').first();
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'HTS 3020', sel: null }));
  await expect(ring).toHaveText('4.00Recent GPA');
  await expect(ring).toHaveAttribute('title', 'Recent GPA is Fall 2025. Over all semesters it is 3.36. Both are on Course Critique, read December 25, 2026.');
  // HTS 3087 last ran in 2012. No recent average, so the ring is the average over all semesters and says so.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'HTS 3087', sel: null }));
  await expect(ring).toHaveText('3.47Avg GPA');
  await expect(ring).toHaveAttribute('title', 'The average GPA is 3.47 on Course Critique, read December 25, 2026.');
  // KOR 3692 only runs in summer, and summers are not part of the ring.
  expect(await page.evaluate(() => [Plan.recent('KOR 3692'), Plan.gpa('KOR 3692')])).toEqual([null, 3.94]);
  // A class with no grades on Course Critique shows no ring and no number at all.
  expect(await page.evaluate(() => ['BMED 4698', 'CEE 3090', 'HTS 3066'].map(c => [Plan.gpa(c), Plan.recent(c), Plan.tier(c)]))).toEqual([[0, null, 0], [0, null, 0], [0, null, 0]]);
});

// The colors. The owner, December 25, 2026: "3.2 and below is red, 3.2 to 3.7 is yellow, 3.7 and up is green". Until then the cut points were 3.05 and 3.4.
test('the bar beside a class is red at 3.2 and below, yellow up to 3.7 and green from 3.7, and the semester estimate goes by hours', async ({ page }) => {
  await openApp(page);
  const side = page.locator('#side'), bar = side.locator('h2 .td');
  // One class on each side of each cut point, by the number the card itself shows. COE 2001 is 3.19 and MSE 2001 3.24. ENGL 1101 is 3.69 and ENGL 1102 3.75.
  for (const [id, word, cls] of [['COE 2001', 'Hardest', 't1'], ['MSE 2001', 'Middle', 't2'], ['ENGL 1101', 'Middle', 't2'], ['ENGL 1102', 'Easiest', 't3']]) {
    await page.evaluate(i => window.__t.go({ sel: i, side: null, focus: null }), id);
    const g = await page.evaluate(i => Plan.gpa(i).toFixed(2), id);
    await expect(bar, id).toHaveAttribute('title', `${word} tier, ${g} average GPA`);
    await expect(bar, id).toHaveClass(new RegExp(`\\b${cls}\\b`));
  }
  // Every class with grades follows the same three bands, and the Tiers view paints the tiles with them.
  const off = await page.evaluate(() => Object.keys(Plan.LIST.c).filter(c => Plan.gpa(c)).filter(c => Plan.tier(c) !== (Plan.gpa(c) <= 3.2 ? 1 : Plan.gpa(c) < 3.7 ? 2 : 3)));
  expect(off).toEqual([]);
  expect(await page.evaluate(() => { const m = window.__t.m(); return ['COE 2001', 'MSE 2001', 'ENGL 1102'].map(c => m.tiers[m.cs.find(x => x.code === c).id]); })).toEqual([1, 2, 3]);
  // Changed on purpose on December 25, 2026, later the same day: "a light semester is 12 and below, 13 to 15 is moderate and anything over 16 is heavy".
  // The plan the site opens with is 15, 16, 15, 17, 17, 17, 15 and 16 hours, and its second semester has three classes from the hardest tier, which moves it up a step.
  expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8].map(t => Guide.size(Plan, window.__t.m().cs, t).word))).toEqual(['Moderate', 'Very heavy', 'Moderate', 'Heavy', 'Heavy', 'Heavy', 'Moderate', 'Heavy']);
  // The hours on a panel still turn orange for one semester only, the second, as before: orange is for Very heavy now, so the 3D view is as calm as it was.
  expect(await page.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8].filter(t => window.__t.m().info[t].heavy))).toEqual([2]);
  // Where a semester's card names its hardest classes, it names every red one, so the words agree with the bars.
  expect(await page.evaluate(() => Guide.size(Plan, window.__t.m().cs, 1).why)).toContain('CHEM 1211K, MATH 1551 and MATH 1553 are all in the hardest tier.');
});

// ---------- Light, Moderate, Heavy by hours (December 25, 2026)
// The owner: "a light semester is 12 and below, 13 to 15 is moderate and anything over 16 is heavy". Asked the same day: 16 itself is heavy, and what is in a
// semester can still move it up a step. The rule checks are in tests/test-guide.js. This holds the words on the semester card.
test('a semester card says Moderate at 15 hours, Heavy at 17 and Very heavy when three of the hardest classes sit in 16, and How it works has the new middle word', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  const card = async t => { await page.evaluate(x => window.__t.go({ focus: x, sel: null, side: null }), t); return page.locator('#side .feel'); };
  await expect((await card(1)).locator('b')).toHaveText('Moderate');
  await expect(await card(1)).toContainText('15 hrs');
  await expect(await card(1)).not.toContainText('own plans look like');
  await expect((await card(4)).locator('b')).toHaveText('Heavy');
  await expect(await card(4)).toContainText('17 hrs');
  await expect((await card(2)).locator('b')).toHaveText('Very heavy');
  await expect(await card(2)).toContainText('are all in the hardest tier.');
  expect(await page.evaluate(() => document.body.innerHTML.includes('Normal</b>'))).toBe(false);
  // How it works says whose scale this is, with the new middle word.
  await page.evaluate(() => window.__t.go({ side: 'help', sel: null, focus: null }));
  await expect(page.locator('#side')).toContainText('Light, Moderate and Heavy are this site\u2019s own estimate, not Georgia Tech\u2019s.');
});
