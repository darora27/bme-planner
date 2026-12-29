// The cut list of December 24, 2026. An outside team went through the site for what can come out, and the owner said yes to numbers 1 to 32.
// Their list is cuts/cut-list.md, which stays off GitHub. Each test here is named for the number it holds, and A is the one fix that came with the list.
// A test that held the old way was changed where it lives, with a note saying so.
const { test, expect, openApp, openPart } = require('./app');

const card = page => page.locator('#side'), toast = page => page.locator('#toast');
// A blank schedule with Build on: every class is still on the list to place.
async function blank(page) {
  await openApp(page);
  await page.evaluate(() => window.__t.ACT.buildrest());
  await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
}
// Where one class is, and every extra the plan holds.
const where = (page, id) => page.evaluate(id => { const p = window.__t.plan(), c = window.__t.m().by[id]; return { sem: p.sem[id] ?? null, left: !!p.out[id], hrs: c ? c.hrs : null, extras: p.extra.map(x => x.name) }; }, id);
const leftCount = page => page.evaluate(() => Object.keys(window.__t.plan().out).length);
// Type a code into "Add a class that is not listed" on the Build card and press Add.
async function typeIn(page, code) {
  await openPart(page, 'Add a class that is not listed');
  await card(page).locator('#xn').fill(code);
  await card(page).locator('[data-act="add"]').click();
}

// ---------- A. A required class can go in twice
test('A. a required class from the search goes in as itself and leaves What is left', async ({ page }) => {
  await blank(page);
  const before = await leftCount(page);
  await page.keyboard.press('/'); await page.keyboard.type('CHEM 1211K'); await page.keyboard.press('Enter');
  // Changed on purpose on December 25, 2026, with the cut list (29): this pressed "Add it" in a message and then Add in the box on Build. The search opens the class's own page now.
  await expect(card(page).locator('h2')).toHaveText('CHEM 1211K');
  await card(page).locator('[data-bput]').click();
  // It used to go in as an extra class, with the real CHEM 1211K still on the list and the count unchanged.
  expect(await where(page, 'CHEM 1211K')).toEqual({ sem: 1, left: false, hrs: 4, extras: [] });
  expect(await leftCount(page)).toBe(before - 1);
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('CHEM 1211K is in semester 1.');
});

test('A. a required class typed into "Add a class that is not listed" goes in as itself, by either of its codes, and the order of classes still applies', async ({ page }) => {
  await blank(page);
  await typeIn(page, 'chem 1211k');
  expect(await where(page, 'CHEM 1211K')).toEqual({ sem: 1, left: false, hrs: 4, extras: [] });
  // CS 1301/1371 is one spot with two codes. Either one is that class.
  await typeIn(page, 'CS 1371');
  expect(await where(page, 'CS 1301/1371')).toMatchObject({ sem: 1, left: false, extras: [] });
  // PHYS 2212 needs PHYS 2211 first. As an extra it went in anyway. As itself it is refused the way a press on it is.
  await typeIn(page, 'PHYS 2212');
  await expect(toast(page)).toContainText('PHYS 2212 cannot go in semester 1 yet. It needs PHYS 2211');
  expect(await where(page, 'PHYS 2212')).toMatchObject({ left: true, extras: [] });
  // A class the degree does not require still goes in as an extra, as before.
  await typeIn(page, 'PSYC 1101');
  expect((await where(page, 'CHEM 1211K')).extras).toEqual(['PSYC 1101']);
});

test('A. the page of a required class has one button, Add to the semester, and no guess about who takes it', async ({ page }) => {
  await blank(page);
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'CHEM 1211K' }));
  await expect(card(page).locator('h2')).toHaveText('CHEM 1211K');
  await expect(card(page).locator('[data-bput], [data-put]')).toHaveText(['Add to Semester 1, Fall 2026']);
  await expect(card(page)).not.toContainText('as an extra');
  await card(page).locator('[data-bput]').click();
  expect(await where(page, 'CHEM 1211K')).toEqual({ sem: 1, left: false, hrs: 4, extras: [] });
  // Now that it has a semester the page leads to it, and the second code of a class with two leads to the same class.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'CHEM 1211K' }));
  await expect(card(page).getByRole('button', { name: 'See it in your plan' })).toBeVisible();
  await page.evaluate(() => { window.__t.ACT.buildrest(); const p = window.__t.plan(); delete p.out['CS 1301/1371']; p.sem['CS 1301/1371'] = 1; window.__t.go({ side: 'offer', open: 'CS 1301' }); });
  await expect(card(page).getByRole('button', { name: 'See it in your plan' })).toBeVisible();
  await expect(card(page).locator('[data-bput], [data-put]')).toHaveCount(0);
  // A class that is not ready says why, and has no button.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'PHYS 2212' }));
  await expect(card(page)).toContainText('Not in Semester 1, Fall 2026, it needs PHYS 2211');
  await expect(card(page).locator('[data-bput], [data-put]')).toHaveCount(0);
  // "Mostly taken for a minor or pre-med." was a guess. It is gone from every class page.
  for (const code of ['CHEM 1211K', 'CHEM 1310', 'BIOS 1107', 'MGT 3000', 'PSYC 1101']) {
    await page.evaluate(code => window.__t.go({ side: 'offer', open: code }), code);
    await expect(card(page).locator('h2')).toHaveText(code);
    await expect(card(page)).not.toContainText('Mostly taken');
  }
});

test('A. a required class that already has a semester is not added again, and the message says where it is', async ({ page }) => {
  await blank(page);
  await typeIn(page, 'CHEM 1211K');
  await page.evaluate(() => window.__t.go({ bt: 2 }));
  await typeIn(page, 'CHEM 1211K');
  await expect(toast(page)).toContainText('CHEM 1211K is already in semester 1.');
  expect(await where(page, 'CHEM 1211K')).toEqual({ sem: 1, left: false, hrs: 4, extras: [] });
  // With nothing left to place it is the same: the standard plan has BMED 2110 in semester 3.
  await page.evaluate(() => { const p = window.__t.plan(); for (const id of Object.keys(p.out)) delete p.out[id]; window.__t.go({ side: null, sel: null, focus: 5 }); });
  const n = await page.evaluate(() => window.__t.plan().extra.length);
  await openPart(page, 'Add a class');
  await card(page).locator('#xn').fill('BMED 2110');
  await card(page).locator('[data-act="add"]').click();
  await expect(toast(page)).toContainText(/BMED 2110 is already in semester \d\./);
  expect(await page.evaluate(() => window.__t.plan().extra.length)).toBe(n);
});

// ---------- 2. The 75 minors with no rules, and "Done"
test('2. a minor the site has no rules for never says Done, and the list of them is one line with the catalog link', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {}; });
  await openApp(page);
  await page.evaluate(() => window.__t.go({ side: 'minors' }));
  await expect(card(page).locator('h2')).toHaveText('Minors');
  await expect(card(page)).not.toContainText('Everything else');
  await expect(card(page)).not.toContainText('For these you type in the classes yourself.');
  await expect(card(page).locator('[data-minor="x-Economics"]')).toHaveCount(0);
  await expect(card(page).getByRole('link', { name: 'The catalog has the rules for every other minor.' })).toHaveAttribute('href', 'https://catalog.gatech.edu/academics/minors/');
  // A minor with rules is still listed, and is still found by name.
  await expect(card(page).locator('[data-minor="aiml"]')).toBeVisible();

  // An old plan can hold one of the 75, and a transcript that says "Minor Economics" still adds it. Five biology classes marked for it come to 15 hours.
  await page.evaluate(() => { const p = window.__t.plan(); p.minors.push('x-Economics'); for (const c of ['BIOS 3450', 'BIOS 3451', 'BIOS 3600', 'BIOS 4150', 'BIOS 4401']) { const id = Plan.put(p, c, 3, 'extra', 7); p.tags[id] = 'x-Economics'; } window.__t.go({ side: 'minor', minor: 'x-Economics' }); });
  await expect(card(page).locator('h2')).toHaveText('Economics');
  await expect(card(page)).toContainText('15 hours marked so far.');
  await expect(card(page)).not.toContainText('Done.');
  await expect(card(page)).not.toContainText('All 15 hours are in your plan.');
  await expect(card(page).locator('h3', { hasText: 'Classes you marked' })).toHaveText('Classes you marked 15 hrs');
  // The gray line that says to check the catalog is still there.
  await expect(card(page)).toContainText('Check the exact classes first.');
  // Build
  await page.evaluate(() => { window.__t.ACT.buildrest(); });
  const fold = await openPart(page, 'Minor classes');
  await expect(fold).toContainText('Economics, 15 hrs marked');
  await expect(fold.locator('summary')).toContainText('15 hrs marked');
  await expect(fold).not.toContainText('done');
  // Print
  await page.locator('#plans').click();
  await page.locator('#pm').getByRole('button', { name: 'Print', exact: true }).click();
  const paper = await page.locator('#sheet').evaluate(s => s.textContent);
  expect(paper).toContain('Economics minor, 15 hours marked');
  expect(paper).not.toContain('all in the plan');
});

// ---------- Words only: 4, 9, 11, 12, 15, 17, 18, 19, 22, 23, 24, 25 and 27
// tests/test-cuts.js holds every new sentence letter for letter. These look at the screen where a cut did more than swap words.
const sheet = page => page.locator('#modal .sheet');
const helpCard = async page => { await page.evaluate(() => window.__t.go({ side: 'help', sel: null, focus: null })); await expect(card(page).locator('h2')).toHaveText('How it works'); };

test('4 and 12. How it works keeps its three sentences, the line colors, the bar colors, the keys line and the last paragraph, and nothing else', async ({ page }) => {
  await openApp(page);
  await helpCard(page);
  await expect(card(page).locator('ul.how > li')).toHaveText(['Each panel is a semester. Click one to pull it out.', 'Click a class to see what it needs and what it opens up.', 'Drag a class to move it. Green works, red does not.', 'Press / to find a class, then a number to move it.']);
  await expect(card(page).locator('h3')).toHaveText(['Lines', 'The bar beside each class']);
  await expect(card(page).locator('ul.fam').first().locator('li')).toHaveText(['Take this first', 'This opens up', 'Coreq, can be the same semester', 'Out of order']);
  await expect(card(page).locator('p.s').last()).toContainText('Unofficial. From BME’s four year plan');
  for (const gone of ['Shapes', 'How Optimize decides', 'It is not AI', 'builds a plan for you', 'The menu at the top shows all lines']) await expect(card(page)).not.toContainText(gone);
  // The rules are still with Optimize, in their shorter words. Changed on purpose on December 26, 2026: Optimize is one press and asks nothing (the owner, December 25: "the optimize button should just have one funciton").
  // They are on the sheet behind "Change" on the message it leaves.
  await page.locator('#opt').click();
  await toast(page).getByRole('button', { name: 'Change' }).click();
  const how = sheet(page).locator('details.mf[data-keep="dec"]');
  await how.locator('summary').click();
  await expect(how).toContainText('It is not AI. The same answers always give the same plan.');
  await expect(how.locator('li')).toHaveText(['A class goes after the classes it needs, in a semester it has been running in.', 'It keeps hours even, and at or under your limit, when it can.', 'It tries to spread out the hardest classes and the ones that take a lot of time.', 'It stays close to Georgia Tech’s own four year plan, most of all for first year classes.', 'A class with a long chain after it goes early, with a semester to spare.', 'Electives lean toward areas you picked, then classes that run often and have a better average grade.']);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('12. How it works leaves out the line about pressing /, since a phone has no keys', async ({ page }) => {
    await openApp(page);
    await helpCard(page);
    await expect(card(page).locator('ul.how > li')).toHaveText(['Each panel is a semester. Tap one to pull it out.', 'Tap a class to see what it needs and what it opens up.', 'Drag a class to move it. Green works, red does not.']);
  });
});

test('19. a class with no real reason shows no reason, and the plan still holds the words Optimize saved', async ({ page }) => {
  await openApp(page);
  // Changed on purpose on December 26, 2026: Optimize is one press and asks nothing (the owner, December 25: "the optimize button should just have one funciton").
  await page.locator('#opt').click();
  await expect(toast(page)).toContainText('Done.');
  await expect(sheet(page)).toBeHidden();
  // Optimize saves a reason with every class it picks. With no interests given, most of them are the plain one.
  const plain = 'It runs often and fits your plan.';
  const picked = await page.evaluate(w => Object.entries(window.__t.plan().sug).filter(([, v]) => v === w).map(([id]) => id), plain);
  expect(picked.length, 'classes saved with the plain reason').toBeGreaterThan(0);
  await page.evaluate(id => window.__t.go({ sel: id, side: null }), picked[0]);
  await openPart(page, 'About this class');
  const line = card(page).locator('p.s', { hasText: 'Picked for you.' });
  await expect(line).toHaveText('Picked for you.');
  await expect(card(page)).not.toContainText(plain);
  // A real reason still shows: one that says what the class fits or counts toward.
  const real = await page.evaluate(w => Object.entries(window.__t.plan().sug).filter(([, v]) => v !== w).map(([id, v]) => [id, v])[0] || null, plain);
  if (real) { await page.evaluate(id => window.__t.go({ sel: id, side: null }), real[0]); await openPart(page, 'About this class'); await expect(card(page).locator('p.s', { hasText: 'Picked for you.' })).toHaveText('Picked for you. ' + real[1]); }
  // What to take next: no reason that says nothing, and no empty line where one was.
  await page.evaluate(() => window.__t.go({ sel: null, side: 'next' }));
  await expect(card(page).locator('h2')).toHaveText('What to take next');
  await expect(card(page)).not.toContainText('It is required to graduate.');
  await expect(card(page)).not.toContainText(plain);
  expect(await card(page).locator('.nx p.s').evaluateAll(L => L.filter(p => !p.textContent.trim()).length), 'empty reason lines').toBe(0);
  await expect(card(page)).toContainText('Show it to your advisor before you register.');
  await expect(card(page)).not.toContainText('This is a starting point.');
  // The words are still in the plan, which is how the site knows Optimize picked those classes.
  expect(await page.evaluate(w => Object.values(window.__t.plan().sug).filter(v => v === w).length, plain)).toBe(picked.length);
});

test('18, 22 and 25. the card of one minor, the work cards and the Tiers card say less, and nothing is left hanging where a line was', async ({ page }) => {
  await openApp(page);
  // 18. With every class placed the line under the button says what it does. With classes still to place it only says who places them.
  await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'phys' }));
  await expect(card(page).locator('h2')).toHaveText('Physiology');
  await expect(card(page).locator('[data-act="fill"] + p.s')).toHaveText('Puts a common set of classes in your open electives. Other classes may move.');
  await expect(card(page)).not.toContainText('lifted out of the plan');
  await page.evaluate(() => { window.__t.ACT.buildrest(); window.__t.go({ side: 'minor', minor: 'phys' }); });
  await expect(card(page).locator('[data-act="fill"] + p.s')).toHaveText('You place them yourself.');
  // 25. Tiers
  await page.evaluate(() => { const p = window.__t.plan(); for (const id of Object.keys(p.out)) delete p.out[id]; window.__t.go({ side: 'tiers' }); });
  await expect(card(page).locator('h2')).toHaveText('Tiers');
  await expect(card(page)).not.toContainText('has the most hard ones coming up');
  await expect(card(page).locator('p.s').last()).toHaveText(/^The averages come from every section on Course Critique, read [A-Z][a-z]+ \d+, \d{4}\.$/);
  // 22. Work
  await page.evaluate(() => window.__t.go({ side: 'work' }));
  await expect(card(page).locator('p.s.sub')).toHaveText('Classes in the way move later.');
  await expect(card(page)).toContainText('Register it with the Career Center. It goes on your transcript as a free audit course with no degree hours. You need a 2.0 GPA.');
  await card(page).locator('#jk').selectOption('full');
  await card(page).locator('[data-act="addwork"]').click();
  const id = await page.evaluate(() => window.__t.m().cs.find(c => c.work).id);
  await page.evaluate(id => window.__t.go({ side: null, sel: id }), id);
  await expect(card(page)).toContainText('No classes go in this semester.');
  for (const gone of ['It adds no degree hours.', 'To move it, drag the tile', 'This takes the whole semester']) await expect(card(page)).not.toContainText(gone);
});

test('11. a masters spot whose line is gone leaves no empty paragraph, and the questions open on what is set and what is chosen', async ({ page }) => {
  await openApp(page);
  await page.locator('#plans').click();
  await page.locator('#pm').getByRole('button', { name: 'Plan a masters' }).click();
  await expect(sheet(page).locator('p').first()).toHaveText('Each one gets its own plan.');
  await sheet(page).locator('.pick3 button').nth(1).click();
  await expect.poll(() => page.evaluate(() => window.__t.plan().prog)).not.toBe('bme');
  const prog = await page.evaluate(() => window.__t.plan().prog);
  // Every blank spot of this masters: the card has no paragraph with nothing in it.
  const blanks = await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled).map(c => c.id));
  expect(blanks.length, `blank spots in ${prog}`).toBeGreaterThan(0);
  for (const id of blanks) { await page.evaluate(id => window.__t.go({ side: null, sel: id }), id); await expect(card(page).locator('h2')).toBeVisible();
    expect(await card(page).locator('p').evaluateAll(L => L.filter(p => !p.textContent.trim() && !p.children.length).length), `empty paragraphs on ${id}`).toBe(0);
    await expect(card(page)).not.toContainText(/One class from the approved (bioscience|data science|engineering|operations research) list\./); }
});

// ---------- Things that come off cards: 3, 7, 13, 14, 16, 21, 26, 28 and 30
// 16, the three tour bubbles, is held where the first visit is walked: tests/paths/first-visit.spec.js and, at phone size, tests/paths/screens.spec.js.
// The two arrows of 28 are held in tests/paths/cards.spec.js, beside the row along the bottom, which steps the same way.
const { openWithPlan, classCard, FAILED } = require('./audit-helpers');
const show = async (page, id) => { await page.evaluate(i => window.__t.go({ sel: i, side: null, focus: null }), id); await expect(card(page).locator('h2')).toContainText(id.split('/')[0]); };
const sections = page => card(page).locator('summary', { hasText: /sections$|^Not in / });
const rowNames = page => card(page).locator('.fds > .fd > summary > span, .fds > p.fd > span');

test('3 and 28. Build has no "Not yet" fold, no "Check my plan" and no "Minor classes" fold until a minor is picked, and "Or pick your own" leaves out what is shown above it', async ({ page }) => {
  await blank(page);
  for (const name of ['Not yet', 'Minor classes']) await expect(card(page).locator('summary', { hasText: name })).toHaveCount(0);
  await expect(card(page).getByRole('button', { name: 'Check my plan' })).toHaveCount(0);
  await expect(card(page)).not.toContainText('Add a minor or pre-med');
  const top = await card(page).locator('.sug [data-place]').evaluateAll(b => b.map(x => x.dataset.place));
  const own = await card(page).locator('details.own [data-place]').evaluateAll(b => b.map(x => x.dataset.place));
  expect(top.length).toBeGreaterThan(0);
  expect(own.length).toBeGreaterThan(0);
  expect(own.filter(id => top.includes(id)), 'classes listed a second time under "Or pick your own"').toEqual([]);
  // What is left is untouched. Pressing a class there that is not ready still says why, and places nothing.
  const before = await leftCount(page), wait = page.locator('#need .lk.wait[data-place]').first();
  await expect(wait).toHaveAttribute('title', /^Not yet\. It /);
  await wait.click();
  await expect(toast(page)).toBeVisible();
  expect(await leftCount(page)).toBe(before);
  // With a minor picked the fold is there.
  // Changed on purpose on December 26, 2026: the fold had a button "Change my minor". Build has one row for that at its top now, "Minors and pre-med" with one button,
  // which the owner saw as a picture. The cut list took "Add a minor or pre-med" out of Build two days before; those words are still gone.
  await openWithPlan(page, { minors: ['phys'] });
  await page.evaluate(() => window.__t.ACT.buildrest());
  const fold = await openPart(page, 'Minor classes');
  await expect(fold.getByRole('button', { name: 'Change my minor' })).toHaveCount(0);
  await expect(card(page).locator('.bmn span')).toHaveText('Minors and pre-medPhysiology');
  await expect(card(page).locator('.bmn button').last()).toHaveText('Change');
});

test('7. the sections row shows only on a class that is in the semester of the class list or could go there, and never on a finished class', async ({ page }) => {
  await openApp(page);
  // The class list is for Spring 2027, which is semester 2 of this plan. The site finds that semester by the name of the list, so it moves with the next list.
  expect(await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(); return m.terms.find(t => Plan.termName(p, t) === 'Spring 2027'); })).toBe(2);
  const spring = page.locator('#rail button[data-t="2"]');
  // In that semester.
  await show(page, 'MATH 1552');
  await expect(sections(page)).toHaveCount(1);
  // In a fall, and it could go there. The row along the bottom says the same: green for CHEM 1315, amber for MATH 1551.
  await show(page, 'CHEM 1315');
  await expect(spring).toHaveAttribute('title', 'works');
  await expect(sections(page)).toHaveCount(1);
  await show(page, 'MATH 1551');
  await expect(spring).toHaveAttribute('title', /^In this plan, \d+ (class moves|classes move)$/);
  await expect(sections(page)).toHaveCount(1);
  // In a fall, and it cannot go there.
  for (const id of ['BMED 2110', 'BMED 4000']) { await show(page, id); await expect(spring).toHaveAttribute('title', 'too early'); await expect(sections(page)).toHaveCount(0); }
  // The page of a class looked at before adding it keeps its sections.
  await page.evaluate(() => window.__t.go({ side: 'browse', sel: null, focus: null }));
  await card(page).locator('#bq').fill('PSYC 1101');
  await card(page).locator('.list .idea').first().click();
  await expect(card(page).locator('h2')).toHaveText('PSYC 1101');
  await expect(sections(page)).toHaveCount(1);
  // A year on, MATH 1552 is finished. A finished class has no sections.
  await openWithPlan(page, { now: 3 });
  await show(page, 'MATH 1552');
  await expect(sections(page)).toHaveCount(0);
});

test('13. under the classes that come right after, one line says how many there are in all', async ({ page }) => {
  await openApp(page);
  await show(page, 'MATH 1551');
  await expect(await openPart(page, 'This opens up')).toContainText('19 classes in all.');
  // It is the number What to take next gives for the same class.
  expect(await page.evaluate(() => Optimize.nextUp(window.__t.plan()).find(x => x.c.id === 'MATH 1551').n)).toBe(19);
  await expect(card(page)).not.toContainText(/Further back|Further down the road/);
  // A class whose next classes are all there are gets no line.
  await show(page, 'ENGL 1101');
  await expect(await openPart(page, 'This opens up')).not.toContainText('in all');
});

test('14. Required is a plain list like the others, and All finds the required classes too', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => window.__t.go({ side: 'browse', sel: null, focus: null }));
  await expect(card(page).locator('h2')).toHaveText('Classes');
  await expect(card(page)).not.toContainText('What each one is and when it runs.');
  // All used to say 0 classes for calculus, since the three calculus classes are required ones.
  await card(page).locator('#bq').fill('calculus');
  await expect(card(page).locator('.list .idea b')).toHaveText(['MATH 1551', 'MATH 1552', 'MATH 2551']);
  await expect(card(page)).toContainText('3 classes');
  await card(page).locator('#bq').fill('');
  await card(page).getByRole('button', { name: 'Required', exact: true }).click();
  const n = await page.evaluate(() => Plan.DATA.required.filter(c => c.title).length);
  // All of them show. Every other list stops at 30 with a Show more button, which here would hide one class.
  await expect(card(page).locator('.list .idea')).toHaveCount(n);
  await expect(card(page)).toContainText(`${n} classes`);
  await expect(card(page).getByRole('button', { name: 'Show more' })).toHaveCount(0);
  // No headings and no sentence on top. The average sits on the right of the row with its bar, like every other list.
  await expect(card(page).locator('.list h3')).toHaveCount(0);
  await expect(card(page)).not.toContainText(/Everyone in BME takes these|Average GPA \d|No grade data\./);
  const math = card(page).locator('.list .idea', { hasText: 'MATH 1551' });
  // Changed on purpose on December 25, 2026: 2.87 is what the page on Course Critique says, with four sections that have no grades counted as zeros. Without them it is 2.88.
  await expect(math.locator('.ig')).toHaveText('2.88');
  await expect(math.locator('.ig .td')).toHaveAttribute('title', 'Hardest tier, 2.88 average GPA');
  // The required rows leave out "In your plan" and "In Spring 2027.". With them on, the card would be longer than it was.
  await expect(card(page).locator('.list')).not.toContainText(/In your plan|In Spring 2027\./);
});

// Changed on purpose on December 25, 2026. Item 21 of the cut list took six sentences out of the Why here part of a class card and kept the rest, and this test
// held what was kept. The owner then found the whole part unnecessary ("i think for the most part the why here section is unnecesary") and, asked which of
// its lines to keep, said "nothing is necessary". So this holds that no class card has the part or any sentence that was in it, the cut ones and the kept ones.
test('21. no class card has a Why here part, or any sentence that was in it', async ({ page }) => {
  await openApp(page);
  const GONE = /Nothing else has to move|Earlier is too early|behind you|No other class that semester|would be waiting on it|Any earlier and it still needs|Any later and you finish late|four year plan has it in|Anywhere from .+ works\.|only spot that works right now|It can wait until|If it waits until|comes to \d+ hours/;
  const bare = async id => { await show(page, id); await expect(card(page).locator('summary', { hasText: 'Why here' }), id).toHaveCount(0); await expect(page.locator('#wait'), id).toHaveCount(0);
    const text = await page.evaluate(() => { document.querySelectorAll('#side details').forEach(d => { d.open = true; }); return document.querySelector('#side').innerText; }); expect(text, id).not.toMatch(GONE); };
  // Every class and every open spot of the standard plan, with every part of its card open.
  const ids = await page.evaluate(() => window.__t.m().cs.filter(c => !c.gone && !c.work).map(c => c.id));
  expect(ids.length).toBeGreaterThan(35);
  for (const id of ids) await bare(id);

  // A half built plan, where classes still on the list need this one.
  await blank(page);
  await card(page).locator('.sug [data-place="CHEM 1211K"]').click();
  await bare('CHEM 1211K');
});

test('26. a blank elective spot shows no row with nothing in it, and the notes that said little are gone', async ({ page }) => {
  await openApp(page);
  await show(page, 'Depth Elective 2');
  await expect(rowNames(page)).toHaveText(['Good picks for this spot', 'Change it']);
  await expect(card(page).locator('.sub')).toHaveText('3 hrs.');
  await expect(card(page).locator('.pitch')).toHaveText('An upper level engineering class. You need three.');
  await show(page, 'Breadth Elective 1');
  await expect(card(page).locator('.pitch')).toHaveText('Most people use these five for a minor or pre-med.');
  // The Poli Sci spot keeps its five classes on the line at the top, and says them once.
  await show(page, 'Poli Sci/US Hist');
  await expect(card(page).locator('.sub')).toHaveText('HIST 2111, HIST 2112, POL 1101, PUBP 3000 or INTA 1200. 3 hrs.');
  await expect(rowNames(page)).toHaveText(['Good picks for this spot', 'Change it']);
  // The tile of a blank spot keeps its second line. Only the card lost it.
  expect(await page.evaluate(() => ['Depth Elective 2', 'Breadth Elective 1', 'Humanities 1', 'Social Science 1'].map(i => window.__t.m().by[i].title))).toEqual(['Pick from the depth list', 'Any approved breadth class', 'Humanities class', 'Social science class']);
  // A real class with nothing before it keeps its "nothing".
  await show(page, 'MATH 1551');
  await expect(card(page).locator('p.fd', { hasText: 'Take these first' }).locator('small')).toHaveText('nothing');
  // The notes.
  await show(page, 'CS 1301/1371');
  await expect(await openPart(page, 'About this class')).toContainText('Take only one.');
  await show(page, 'CHEM 1315');
  await expect(await openPart(page, 'About this class')).not.toContainText('path if pre-health');
});

test('30. a failed class that was passed later drops the two facts that are settled, and keeps them until then', async ({ page }) => {
  const SETTLED = /Another college cannot count|has to be taken again/;
  // Not passed yet: the second try is this semester. Both facts stay, word for word.
  await openWithPlan(page, { ...FAILED });
  let said = await classCard(page, 'hfail', 'MATH 1551');
  expect(said).toContain('Another college cannot count for a class you took here, unless you got a W.');
  expect(said).toContain('A required class with an F has to be taken again.');
  expect(said).toContain('It does not count for hours or prereqs.');
  expect(said).not.toContain('It stays here as part of your history.');
  // Passed: the second try is in a finished semester.
  await openWithPlan(page, { ...FAILED, now: 3 });
  said = await classCard(page, 'hfail', 'MATH 1551');
  expect(said).not.toMatch(SETTLED);
  expect(said).toContain('It does not count for hours or prereqs.');
  // A W keeps the fact about the GPA either way.
  await openWithPlan(page, { now: 3, sem: { 'MATH 1551': 2 }, hist: [{ id: 'hw', code: 'MATH 1551', title: 'Differential Calculus', hrs: 2, t: 1, why: 'W', g: 'W' }] });
  said = await classCard(page, 'hw', 'MATH 1551');
  expect(said).toContain('A W is not counted in your GPA.');
  expect(said).not.toMatch(SETTLED);
});

// ---------- The way in and Set up: 5, 6, 10 and 20
const setUp = async page => { await page.evaluate(() => window.__t.go({ side: 'setup', sel: null, focus: null })); await expect(card(page).locator('h2')).toHaveText('Set up your plan'); };
const creditBox = page => page.locator('#modal'), ends = page => creditBox(page).locator('.row.end button');
// A click the way the browser reports it: d is 1 for a plain click and 2 for the second click of a double click.
const pressExam = (page, k, d) => page.evaluate(([k, d]) => document.querySelector(`#modal [data-fr="ap"][data-k="${k}"][aria-pressed]`).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: d })), [k, d]);
// The exam's own button. Once an exam is picked, its row has a Remove link that carries the same marks, so the button is told apart by aria-pressed.
// A double click the way a hand does it: one press, and a second one that the browser counts as number 2. page.mouse.click with clickCount 2 sends three presses,
// and on a button that turns on and off the last two cancel out, which would hide a pick.
const doubleClick = async (page, at) => { await page.mouse.move(...at); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(120); await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 }); };
const exam = (page, k) => creditBox(page).locator(`[data-fr="ap"][data-k="${k}"][aria-pressed]`);

test('5. Set up keeps the transcript, the credit button, "Where are you now?" and "Done after", and what left it is still one press away', async ({ page }) => {
  await openApp(page);
  await setUp(page);
  await expect(card(page).getByRole('button')).toHaveText(['×', 'Upload transcript', 'Paste the text instead', 'Add my AP and other credit']);
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(['Already at Georgia Tech?', 'Starting as a freshman?', 'Where are you now?']);
  for (const id of ['#sea', '#yr', '#now', '#end']) await expect(card(page).locator(id)).toBeVisible();
  await expect(card(page).locator('#max')).toHaveCount(0);
  await expect(card(page)).not.toContainText(/Start a new schedule|Browse classes|internship|masters|Or set it yourself|How fast|hours a semester|Build my plan|official plan|Copy as text/);
  // "Done after" still sets the last semester.
  await card(page).locator('#end').selectOption('9');
  await expect.poll(() => page.evaluate(() => window.__t.plan().end)).toBe(9);
  // Classes, Minors and Work are under More. A new plan, a masters and Print are under the plan name.
  await page.locator('#morebtn').click();
  for (const id of ['#classes', '#minors', '#work']) await expect(page.locator(id)).toBeVisible();
  await page.locator('#plans').click();
  for (const name of [/^\+ New plan/, /^Plan a masters$/, /^Print$/]) await expect(page.locator('#pm').getByRole('button', { name })).toBeVisible();
  // A masters Set up is its own card and keeps "Start over" and "Copy as text".
  await page.evaluate(() => { window.__t.ACT.mprog('bmems'); window.__t.ACT.shut(); window.__t.go({ side: 'setup', sel: null, focus: null }); });
  for (const name of ['Start over', 'Copy as text']) await expect(card(page).getByRole('button', { name })).toBeVisible();
});

test('5. the credit button in Set up opens the box a new student gets on a plan nobody has touched, and the box that saves on a plan with work in it', async ({ page }) => {
  await openApp(page);
  await setUp(page);
  await card(page).getByRole('button', { name: 'Add my AP and other credit' }).click();
  await expect(creditBox(page).getByRole('heading', { name: 'What do you already have credit for?' })).toBeVisible();
  await expect(creditBox(page).getByLabel('First fall at Georgia Tech')).toBeVisible();
  await expect(ends(page)).toHaveText(['Cancel', 'Build it for me', 'Place classes myself']);
  await ends(page).first().click();
  // Once something in the plan has changed, the same button saves the credit into that plan and moves nothing else.
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  await setUp(page);
  await card(page).getByRole('button', { name: 'Add my AP and other credit' }).click();
  await expect(ends(page)).toHaveText(['Cancel', 'Save']);
  await creditBox(page).getByRole('button', { name: 'Calculus BC', exact: true }).click();
  await creditBox(page).locator('[data-fr=score][data-k=calcbc][data-v="5"]').click();
  await creditBox(page).getByRole('button', { name: 'Save' }).click();
  expect(await page.evaluate(() => { const p = window.__t.plan(); return [p.sem['MATH 1551'], p.sem['MATH 1552'], p.sem['APPH 1040']]; })).toEqual([0, 0, 3]);
  await setUp(page);
  await card(page).getByRole('button', { name: 'Change my AP and other credit' }).click();
  await expect(ends(page)).toHaveText(['Cancel', 'Save']);
});

test('6. "I am new to Tech" opens the credit box straight away, and a double click on it does not pick an exam', async ({ page }) => {
  await openApp(page);
  const b = await page.locator('#tour').getByRole('button', { name: 'I am new to Tech' }).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2];
  await doubleClick(page, at);
  await expect(creditBox(page).getByRole('heading', { name: 'What do you already have credit for?' })).toBeVisible();
  await expect(creditBox(page)).not.toContainText('How do you want to start?');
  await page.waitForTimeout(700);
  const picked = creditBox(page).locator('[data-fr][aria-pressed="true"], [data-fr][aria-checked="true"]');
  await expect(picked).toHaveCount(0);
  await expect(creditBox(page).locator('#frsum')).toHaveText('Nothing added yet. You can start with no credit.');
  // The half second is long over. A click the browser still counts as number 2 does nothing until the first plain click in the box.
  await pressExam(page, 'calcbc', 2);
  await expect(exam(page, 'calcbc')).toHaveAttribute('aria-pressed', 'false');
  await pressExam(page, 'calcbc', 1);
  await expect(exam(page, 'calcbc')).toHaveAttribute('aria-pressed', 'true');
  // From then on a double click is the student's own, and both clicks count the way they always did.
  await pressExam(page, 'chem', 1);
  await pressExam(page, 'chem', 2);
  await expect(exam(page, 'chem')).toHaveAttribute('aria-pressed', 'false');
  await pressExam(page, 'calcbc', 1);
  await expect(picked).toHaveCount(0);
  // Both ways on are there. With nothing added, "Place classes myself" is the blank schedule that "Give me a blank schedule" used to give.
  await expect(ends(page)).toHaveText(['Cancel', 'Build it for me', 'Place classes myself']);
  await creditBox(page).getByRole('button', { name: 'Place classes myself' }).click();
  await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => !c.gone).length)).toBe(0);
  await expect(page.locator('#pname')).toHaveText('My plan');
});

// The outside team measured this at 1280 by 720: with nothing in the way, the second click picked an exam in 27 of 36 tries.
test('6. at 1280 by 720, a double click anywhere on "I am new to Tech" picks nothing in the credit box', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const hit = [];
  for (const x of [.08, .25, .42, .58, .75, .92]) for (const y of [.25, .5]) {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await openApp(page);
    const b = await page.locator('#tour').getByRole('button', { name: 'I am new to Tech' }).boundingBox(), at = [b.x + b.width * x, b.y + b.height * y];
    await doubleClick(page, at);
    await expect(creditBox(page).getByRole('heading', { name: 'What do you already have credit for?' })).toBeVisible();
    await page.waitForTimeout(650);
    if (await creditBox(page).locator('[data-fr][aria-pressed="true"], [data-fr][aria-checked="true"]').count() || !(await creditBox(page).locator('#frsum').innerText()).startsWith('Nothing added yet.')) hit.push(`${x} across, ${y} down`);
  }
  expect(hit, 'double clicks that picked something').toEqual([]);
});

test('10. the credit box has no way to upload or paste a score report, and the transcript upload is as it was', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'I am new to Tech' }).click();
  await expect(creditBox(page).getByRole('heading', { name: 'What do you already have credit for?' })).toBeVisible();
  await expect(creditBox(page).locator('[data-act="apfile"], [data-act="appaste"]')).toHaveCount(0);
  await expect(creditBox(page)).not.toContainText(/score report|Paste my scores|Only the exams and scores are kept/);
  // Students tap their exams and scores.
  await creditBox(page).getByRole('button', { name: 'Chemistry', exact: true }).click();
  await creditBox(page).locator('[data-fr=score][data-k=chem][data-v="4"]').click();
  await expect(creditBox(page).locator('#frsum')).toContainText('4 of 128 hours done before you start.');
  await ends(page).first().click();
  // The transcript has both of its ways in, and text that is not a transcript is not read as scores.
  await setUp(page);
  await expect(card(page).getByRole('button', { name: 'Upload transcript' })).toBeVisible();
  await card(page).getByRole('button', { name: 'Paste the text instead' }).click();
  await expect(creditBox(page)).toContainText('Copy everything on your unofficial transcript and paste it here.');
  await creditBox(page).locator('#ptext').fill('AP Score Report 2026 AP Calculus BC Score 5 AP Chemistry Score 4 AP Biology Score 5');
  await creditBox(page).getByRole('button', { name: 'Read it' }).click();
  await expect(creditBox(page).getByRole('heading', { name: 'That does not look like a Georgia Tech transcript' })).toBeVisible();
  expect(await page.evaluate(() => Object.values(window.__t.plan().sem).filter(t => t === 0).length)).toBe(0);
});

test('20. the credit box says less, and leaves no empty line where a sentence was', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'I am new to Tech' }).click();
  const box = creditBox(page);
  await expect(box.locator('h2 + *')).not.toHaveText(/Anything you add here/);
  await expect(box).toContainText('Tap the ones you took. If scores are not out yet, put what you expect and change it later.');
  await expect(box).toContainText('From dual enrollment, IB or another college.');
  await expect(box).not.toContainText(/Anything you add here|then pick your score|Check anything you have credit for|That is fine too/);
  // A 5 in chemistry keeps "Counts as CHEM 1310." and the part an advisor has to confirm.
  await box.getByRole('button', { name: 'Chemistry', exact: true }).click();
  await box.locator('[data-fr=score][data-k=chem][data-v="5"]').click();
  await expect(box.locator('.rev li small').first()).toHaveText('Counts as CHEM 1310. This plan treats it as CHEM 1211K, so confirm that with your advisor.');
  // Classes the exams cover drop out of the list under them, and nothing says so any more.
  await box.getByRole('button', { name: 'Calculus BC', exact: true }).click();
  await box.locator('[data-fr=score][data-k=calcbc][data-v="5"]').click();
  await expect(box.locator('.have button', { hasText: 'Calculus 1' })).toHaveCount(0);
  await expect(box).not.toContainText('are not listed here');
  expect(await box.locator('p').evaluateAll(ps => ps.filter(p => !p.textContent.trim()).length), 'empty lines in the box').toBe(0);
});

// ---------- The Rules window: 8
const { transcript, giveTranscript, acceptTranscript, openQuiet } = require('./audit-helpers');
const { SAVE_KEY } = require('./app');
// A made up student. In Fall 2026 they did not pass MATH 1552. For Spring 2027 they are registered for the classes after it, with a permit.
const PERMIT = transcript({
  terms: [
    ['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['POL 1101', 3, 'B']]],
    ['S', 2026, [['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['APPH 1040', 2, 'A']]],
    ['F', 2026, [['MATH 1552', 4, 'F'], ['PSYC 1101', 3, 'B'], ['CHEM 1315', 3, 'B']]],
  ],
  now: ['S', 2027, [['MATH 2551', 4], ['BMED 2110', 3], ['BMED 3600', 3]]],
});
const rulesNow = page => page.evaluate(() => window.__t.plan().rules);
const hoursCard = async page => { await page.evaluate(() => window.__t.go({ side: 'check', sel: null, focus: null })); await expect(card(page).locator('h2')).toBeVisible(); };

test('8. a class a student is registered for after failing the class before it has one button, "Allow it for me", and that clears it', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, PERMIT);
  await acceptTranscript(page);
  // The card says in red what has to come first. The class is registered, so it stays put, and the message that carries this button never shows for it.
  await show(page, 'MATH 2551');
  await expect(card(page)).toContainText('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
  await page.evaluate(() => window.__t.move('MATH 2551', 5));
  await expect(toast(page)).toContainText('You are registered for MATH 2551 in Spring 2027, so it stays there.');
  await expect(toast(page).getByRole('button', { name: 'Allow it for me' })).toHaveCount(0);
  const allow = (await openPart(page, 'Change it')).getByRole('button', { name: 'Allow it for me' });
  await expect(allow).toBeVisible();
  await expect(card(page)).not.toContainText('Change these rules for me');
  await allow.click();
  // It does what the button of the same name in the message does, and says so in the same words.
  await expect(toast(page)).toContainText('Done. Your plan no longer needs MATH 1552 before MATH 2551.');
  expect(await rulesNow(page)).toEqual({ 'MATH 1552>MATH 2551': 'off' });
  await expect(card(page)).not.toContainText('It needs MATH 1552');
  await expect(card(page).getByRole('button', { name: 'Allow it for me' })).toHaveCount(0);
  // One press is for one class. The other class registered after the F still says so.
  await show(page, 'BMED 2110');
  await expect(card(page)).toContainText('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
  // What stays: the changed rule on the hours card, the way back, and the line about OSCAR.
  await hoursCard(page);
  await expect(card(page)).toContainText('Rules you changed');
  await expect(card(page)).toContainText('MATH 1552 is not needed before MATH 2551');
  await expect(card(page)).toContainText('Make sure OSCAR or your advisor agrees before you register.');
  await card(page).getByRole('button', { name: 'Put it back' }).click();
  expect(await rulesNow(page)).toEqual({});
  await show(page, 'MATH 2551');
  await expect(card(page)).toContainText('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
});

test('8. the button is there only while the card says something has to come first, and no card has the link to a Rules window', async ({ page }) => {
  // BMED 2110 was left in semester 1 in a saved plan, before the two classes it needs.
  await openWithPlan(page, { sem: { 'BMED 2110': 1 } });
  await show(page, 'BMED 2110');
  await expect(card(page)).toContainText('Too early in semester 1. CHEM 1211K has to come first.');
  const change = await openPart(page, 'Change it');
  await expect(change.locator('.row button')).toHaveText(['I have AP or transfer credit', 'Take it out for now', 'Allow it for me']);
  await change.locator('button.allow').click();
  await expect(toast(page)).toContainText('Done. Your plan no longer needs CHEM 1211K before BMED 2110 or MATH 1552 before BMED 2110.');
  expect(await rulesNow(page)).toEqual({ 'CHEM 1211K>BMED 2110': 'off', 'MATH 1552>BMED 2110': 'off' });
  await expect(card(page)).toContainText('You take it in semester 1.');
  await expect(card(page).locator('button.allow')).toHaveCount(0);
  // Undo takes it back, like any other change.
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  expect(await rulesNow(page)).toEqual({});
  await expect(card(page)).toContainText('Too early in semester 1.');
  // Every other class in the plan is in order, so none of them has the button, and none has the old link or opens a window.
  const ids = await page.evaluate(() => window.__t.m().cs.filter(c => !c.gone && c.id !== 'BMED 2110').map(c => c.id));
  for (const id of ids) {
    await page.evaluate(i => window.__t.go({ sel: i, side: null, focus: null }), id);
    expect(await card(page).evaluate(s => [s.querySelectorAll('.allow, [data-act="rules"]').length, /Change these rules for me/.test(s.textContent)]), id).toEqual([0, false]);
  }
  await expect(page.locator('#modal')).toBeHidden();
});

test('8. an old plan with four rules changed in the Rules window still reads all four, and each can be put back', async ({ page }) => {
  // tests/old-plans/browser/28-changed-rules.json is what a browser held after a made up student changed four rules with the first public version.
  const store = require('fs').readFileSync(require('path').join(__dirname, '..', 'old-plans', 'browser', '28-changed-rules.json'), 'utf8');
  await openQuiet(page);
  await page.evaluate(([key, store]) => localStorage.setItem(key, store), [SAVE_KEY, store]);
  await openApp(page);
  const KEPT = { 'MATH 2552>BMED 3310': 'off', 'PHYS 2211>PHYS 2212': 'with', 'CHEM 1315>BMED 3600': 'flip', 'ENGL 1102>BMED 2400': 'before' };
  expect(await rulesNow(page)).toEqual(KEPT);
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual([]);
  await hoursCard(page);
  await expect(card(page).locator('ul.rev li span')).toHaveText(['MATH 2552 is not needed before BMED 3310', 'PHYS 2211 can be in the same semester as PHYS 2212', 'CHEM 1315 comes after BMED 3600', 'ENGL 1102 is needed before BMED 2400']);
  await expect(card(page)).toContainText('Make sure OSCAR or your advisor agrees before you register.');
  // Putting one back brings the chart's rule back. BMED 3310 is in the same semester as MATH 2552, so it is out of order again.
  await card(page).locator('[data-unrule="MATH 2552>BMED 3310"]').click();
  expect(Object.keys(await rulesNow(page))).toEqual(Object.keys(KEPT).slice(1));
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual(['BMED 3310']);
  await show(page, 'BMED 3310');
  await expect(card(page)).toContainText(/Too early in semester 6\. MATH 2552 has to come first\./);
  // And the one button turns it off again.
  await (await openPart(page, 'Change it')).locator('button.allow').click();
  expect((await rulesNow(page))['MATH 2552>BMED 3310']).toBe('off');
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual([]);
});

// ---------- GPA: 1
const gpaRow = page => page.locator('#gpa'), openMore = async page => { await page.locator('#morebtn').click(); await expect(page.locator('#more')).toBeVisible(); };
const openGpa = async page => { await openMore(page); await gpaRow(page).click(); await expect(card(page).locator('h2')).toHaveText('GPA'); };

test('1. the GPA row stays out of More until the plan has a finished semester, a saved grade or a typed in GPA', async ({ page }) => {
  await openApp(page);
  await openMore(page);
  await expect(gpaRow(page)).toBeHidden();
  await expect(page.locator('#more > button:visible b')).toHaveText(['Classes', 'Minors', 'Work', 'How it works']);
  // A finished semester.
  await openWithPlan(page, { now: 3 });
  await openMore(page);
  await expect(page.locator('#more > button:visible b')).toHaveText(['GPA', 'Classes', 'Minors', 'Work', 'How it works']);
  await gpaRow(page).click();
  // What stays on the card: the way in from a transcript, "What do I need?", typing in a GPA and the past semesters.
  await expect(card(page)).toContainText('Upload your transcript, or tap the grades yourself.');
  await expect(card(page).getByRole('button', { name: 'Upload transcript' })).toBeVisible();
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText([/^Next semester, Fall 2027/, 'What do I need?', 'Past semesters']);
  await card(page).locator('summary', { hasText: 'Type in my GPA instead' }).click();
  await expect(card(page)).toContainText('Both numbers are at the bottom of your transcript.');
  await expect(card(page)).toContainText('Leave pass/fail and withdrawn classes blank. If you repeated a class with grade substitution, clear the old grade. Only you can see your grades.');
  await expect(card(page)).not.toContainText(/later semesters|it fills in every past semester|Use this if you do not want|AP and transfer credit do not count/i);
  // A saved grade, in a plan still in its first semester.
  await openWithPlan(page, { grades: { 'MATH 1551': { c: 'MATH 1551', p: [['A', 2]] } } });
  await openMore(page);
  await expect(gpaRow(page)).toBeVisible();
  // A GPA that was typed in.
  await openWithPlan(page, { base: { q: 30, h: 10 } });
  await openMore(page);
  await expect(gpaRow(page)).toBeVisible();
});

test('1. an old plan with grades guessed for later semesters keeps those two semesters, where each grade can be seen and cleared', async ({ page }) => {
  // tests/old-plans/browser/29-later-grades.json is what a browser held after a made up student, in a third semester, tapped grades with the first public version.
  const store = require('fs').readFileSync(require('path').join(__dirname, '..', 'old-plans', 'browser', '29-later-grades.json'), 'utf8');
  await openQuiet(page);
  await page.evaluate(([key, store]) => localStorage.setItem(key, store), [SAVE_KEY, store]);
  await openApp(page);
  await openGpa(page);
  await expect(card(page).getByRole('heading', { level: 3 })).toHaveText([/^Next semester, Fall 2027/, 'What do I need?', 'Past semesters', 'Later semesters']);
  await expect(card(page)).not.toContainText('Try out later semesters');
  // The big number is the finished semesters. The guessed grades count in the line under it, as they did.
  await expect(card(page).locator('.big')).toHaveText(/^3\.05\s*so far, over 17 GPA hours$/);
  await expect(card(page)).toContainText('3.26 with the grades you picked below.');
  const later = card(page).locator('h3', { hasText: 'Later semesters' }).locator('xpath=..').locator('details.tm');
  await expect(later.locator('summary span')).toHaveText(['Fall 2028', 'Spring 2030']);
  // Clearing the one grade in Fall 2028 takes that semester off the card, since there is nothing left there to see.
  await later.first().locator('summary').click();
  const a = card(page).locator('[data-gr="BMED 3100"][data-g="A"]');
  await expect(a).toHaveAttribute('aria-pressed', 'true');
  await a.click();
  expect(await page.evaluate(() => Object.keys(window.__t.plan().grades).sort())).toEqual(['BMED 2110', 'BMED 4602/4723', 'CHEM 1211K', 'ENGL 1101', 'MATH 1551', 'MATH 1552', 'PHYS 2211']);
  await expect(later.locator('summary span')).toHaveText(['Spring 2030']);
  await later.first().locator('summary').click();
  await card(page).locator('[data-gr="BMED 4602/4723"][data-g="A"]').click();
  await expect(card(page).locator('h3', { hasText: 'Later semesters' })).toHaveCount(0);
  // What is left to count beside the finished semesters is the B expected next semester. 52 points over 17 hours and 9 over 3 come to 3.05 again.
  await expect(card(page)).toContainText('3.05 with the grades you picked below.');
  await expect(card(page)).not.toContainText('3.26');
});

// ---------- Search: 29
// Picking a class in the search that is not in the plan opens that class's own page, the one Classes uses. The message "[class], [title], is not in your plan yet." and its
// "Add it" button are gone, and so is the jump to the box on Build. The box itself stays, for research and anything that is not listed.
const find = async (page, typed) => { const box = page.locator('header input[type=search]').first(); await box.fill(typed); await box.press('Enter'); };
const sub = page => card(page).locator('.sub'), adds = page => card(page).locator('[data-put], [data-bput]');

test('29. a class from the search that is not in the plan opens its own page, with no message, and the box on Build is still there', async ({ page }) => {
  await openApp(page);
  const count = () => page.evaluate(() => window.__t.m().cs.length), before = await count();
  await find(page, 'psychology');
  await expect(card(page).locator('h2')).toHaveText('PSYC 1101');
  await expect(sub(page)).toHaveText('General Psychology. 3 hrs.');
  await expect(toast(page)).toBeHidden();
  // Nothing is added until a button on the page is pressed.
  expect(await count()).toBe(before);
  // It is the page Classes opens, word for word.
  const fromSearch = await card(page).innerText();
  await card(page).getByRole('button', { name: 'All classes' }).click();
  await card(page).locator('#bq').fill('PSYC 1101');
  await card(page).locator('[data-open="PSYC 1101"]').click();
  await expect(card(page).locator('h2')).toHaveText('PSYC 1101');
  expect(await card(page).innerText()).toBe(fromSearch);
  // A class that is in the plan still opens its own card, with its tile lifted.
  await find(page, 'CS 1371');
  await expect(card(page).locator('h2')).toHaveText('CS 1301/1371');
  expect(await page.evaluate(() => window.__t.ui.sel)).toBe('CS 1301/1371');
  // Picking one that is not in the plan from there lets that tile go, so the page is never about one class while another is lifted.
  await find(page, 'ece 2026');
  await expect(card(page).locator('h2')).toHaveText('ECE 2026');
  expect(await page.evaluate(() => window.__t.ui.sel)).toBe(null);
  await expect(toast(page)).toBeHidden();
  // The box on Build stays, and the search no longer fills it in.
  await page.evaluate(() => window.__t.go({ side: 'build', sel: null, focus: null }));
  await openPart(page, 'Add a class that is not listed');
  await expect(card(page).locator('#xn')).toHaveValue('');
  await expect(card(page).locator('#xh')).toHaveValue('3');
  await expect(card(page).locator('#xk')).toBeVisible();
});

test('29. a class page takes its name and hours from the lists the site has, and what the page adds has the same hours', async ({ page }) => {
  await openApp(page);
  // The first four are only in the catalog's table of AP credit. Their pages read ". 3 hrs.", with no name and the wrong hours.
  // BMED 4752 has no name on any list, so its page says the hours alone. A one hour class says "1 hr.", as the rest of the site does.
  for (const [typed, code, says] of [['chem 1310', 'CHEM 1310', 'General chemistry. 4 hrs.'], ['math 1113', 'MATH 1113', 'Precalculus. 4 hrs.'], ['phys 1111k', 'PHYS 1111K', 'Introductory Physics I. 4 hrs.'],
    ['eas 1600', 'EAS 1600', 'Intro to Environmental Science. 4 hrs.'], ['bmed 4752', 'BMED 4752', '3 hrs.'], ['4699', 'BMED 4699', 'Undergraduate Research. 1 hr.'], ['bios 1107', 'BIOS 1107+L', 'Principles of Biology I with lab. 4 hrs.']]) {
    await find(page, typed);
    await expect(card(page).locator('h2'), typed).toHaveText(code);
    await expect(sub(page), code).toHaveText(says);
  }
  // A class on none of the lists gets no hours and no Add button, since the page would have to guess them. The search cannot find one, so this page is opened by hand.
  await page.evaluate(() => window.__t.go({ side: 'offer', open: 'AE 1601', sel: null }));
  await expect(card(page).locator('h2')).toHaveText('AE 1601');
  await expect(sub(page)).toHaveCount(0);
  await expect(adds(page)).toHaveCount(0);
  await expect(card(page)).not.toContainText('hrs');
  // What the page adds has the hours the page says. CHEM 1310 used to go in at 3.
  await find(page, 'chem 1310');
  await expect(adds(page)).toHaveText(['Add as an extra']);
  await adds(page).click();
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.code === 'CHEM 1310').map(c => [c.title, c.hrs, !!c.extra]))).toEqual([['General chemistry', 4, true]]);
});

test('29. on a blank schedule the page adds the class to the semester being built, at the hours it says, and a masters plan opens the page too', async ({ page }) => {
  await blank(page);
  await find(page, 'eas 1600');
  await expect(sub(page)).toHaveText('Intro to Environmental Science. 4 hrs.');
  await expect(adds(page)).toHaveText(['Add to Semester 1, Fall 2026 as an extra']);
  await adds(page).click();
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.code === 'EAS 1600').map(c => [c.title, c.hrs, c.t, !!c.extra]))).toEqual([['Intro to Environmental Science', 4, 1, true]]);
  // A masters plan used to answer with the message and "Ok", and nothing more. It opens the page, where a masters class can go in a spot and anything else is an extra.
  await page.evaluate(() => { window.__t.ACT.mprog('bmems'); window.__t.ACT.shut(); });
  await find(page, 'bmed 6042');
  await expect(card(page).locator('h2')).toHaveText('BMED 6042');
  await expect(toast(page)).toBeHidden();
  await expect(adds(page).first()).toHaveText('Add as bioscience');
  await find(page, 'psychology');
  await expect(card(page).locator('h2')).toHaveText('PSYC 1101');
  await expect(adds(page)).toHaveText(['Add as an extra']);
});

// ---------- Messages: 32
// A message that only says what the student just did is read out by a screen reader and is not shown: "[class] moved to semester [n].", "[class] is in semester [n].",
// "[class] is in.", "Moved.", "Fixed.", "Changed for this plan.", and "Locked." and "Done." when that is the whole message. The line it is read from is #said.
// Every warning, refusal, fix and offer still shows in the message box. So does a message with more to say, and one where the site picked the spot.
// "Locked." is held in past.spec.js, where the plan has a transcript.
const said = page => page.locator('#said');
const readOut = async (page, words) => { await expect(said(page)).toHaveText(words); await expect(toast(page)).toBeHidden(); };
const shown = async (page, words) => { await expect(toast(page)).toContainText(words); await expect(said(page)).toHaveText(''); };
const pressIn = (page, name) => toast(page).getByRole('button', { name }).click();

test('32. moving a class is read out and not shown, and a refusal or a move with more to say still shows', async ({ page }) => {
  await openApp(page);
  // The line is there for a screen reader and takes no room on the screen.
  expect(await said(page).evaluate(e => { const r = e.getBoundingClientRect(); return [e.getAttribute('role'), r.width <= 1 && r.height <= 1, getComputedStyle(e).position]; })).toEqual(['status', true, 'absolute']);
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  await readOut(page, 'APPH 1040 moved to semester 3.');
  // A summer is said the same way.
  await page.evaluate(() => window.__t.move('APPH 1040', 2.5));
  await readOut(page, /^APPH 1040 moved to Summer \d{4}\.$/);
  // The message used to carry no Undo of its own. Undo is in the header, and using it empties the line, so nothing stale is left to read.
  await page.locator('#undo').click();
  await expect(said(page)).toHaveText('');
  expect(await page.evaluate(() => window.__t.plan().sem['APPH 1040'])).toBe(3);
  // A refusal still shows.
  await page.evaluate(() => window.__t.move('MATH 1552', 1));
  await shown(page, 'MATH 1552 cannot go in semester 1. It needs MATH 1551 first.');
  // So does a move with more to say. CHEM 1315 has had no summer section, and the site says so when it is put there anyway.
  await page.evaluate(() => window.__t.move('CHEM 1315', 2.5));
  await pressIn(page, 'Put it there anyway');
  await shown(page, /CHEM 1315 moved to Summer \d{4}\. No summer section of CHEM 1315/);
  // And a move that leaves a class too early brings the warning, with its fix.
  await page.evaluate(() => { window.__t.go({ sel: 'BMED 2110' }); window.__t.move('BMED 2110', 4, undefined, true); });
  await shown(page, 'BMED 2250 is too early now. It needs BMED 2110 done first.');
  await expect(toast(page).getByRole('button', { name: 'Move them for me' })).toBeVisible();
});

test('32. "Moved." and "Fixed." are read out, the offers before them still show, and Undo in the header takes the whole move back', async ({ page }) => {
  await openApp(page);
  const at = () => page.evaluate(() => { const m = window.__t.m(); return ['BMED 2110', 'BMED 2250', 'BMED 2310'].map(i => m.by[i].t); }), before = await at();
  await page.evaluate(() => { window.__t.go({ sel: 'BMED 2110' }); window.__t.move('BMED 2110', 4); });
  await shown(page, 'BMED 2250 needs BMED 2110 first. With BMED 2110 in semester 4, BMED 2250 and BMED 2310 move later.');
  await pressIn(page, 'Move it and 2 others');
  await readOut(page, 'Moved.');
  expect(await at()).toEqual([4, 5, 6]);
  // "Moved." came with an Undo button. The one in the header does the same.
  await page.locator('#undo').click();
  expect(await at()).toEqual(before);
  // The fix in the warning.
  await page.evaluate(() => window.__t.move('BMED 2110', 4, undefined, true));
  await pressIn(page, 'Move them for me');
  await readOut(page, 'Fixed.');
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual([]);
  await page.locator('#undo').click(); await page.locator('#undo').click();
  expect(await at()).toEqual(before);
  // The fix on the hours card.
  await page.evaluate(() => window.__t.move('BMED 2110', 4, undefined, true));
  await pressIn(page, 'Leave it');
  await page.evaluate(() => window.__t.go({ side: 'check', sel: null, focus: null }));
  await card(page).locator('[data-act="fix"]').click();
  await readOut(page, 'Fixed.');
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual([]);
});

test('32. a class put in the semester being built is read out, and one that is late or on top of the degree hours still shows', async ({ page }) => {
  await blank(page);
  const onShelf = code => page.locator(`#need .lk:has-text("${code}")`).first();
  await onShelf('CHEM 1211K').click();
  await readOut(page, 'CHEM 1211K is in semester 1.');
  // From a class's own page into a spot of its kind.
  await find(page, 'psychology');
  await card(page).locator('[data-bput="soc"]').click();
  await readOut(page, 'PSYC 1101 is in semester 1.');
  // On top of the degree hours is something to see.
  await find(page, 'chem 1310');
  await card(page).locator('[data-bput="extra"]').click();
  await shown(page, 'CHEM 1310 is in semester 1, on top of your degree hours.');
  // So is a class that goes in later than the ones still on the list allow.
  await page.locator('#side [data-bt="8"]').click();
  await onShelf('MATH 1551').click();
  await shown(page, /MATH 1551 is in semester 8\. Classes still on your list need it sooner than that, so you would finish late\./);
});

test('32. "[class] is in.", "Changed for this plan." and "Done." are read out, and what is said beside them still shows', async ({ page }) => {
  await openApp(page);
  // A suggestion taken for an open spot.
  await page.evaluate(() => { const c = window.__t.m().cs.find(c => c.slot && !c.filled && !c.done); window.__t.go({ sel: c.id, side: null, focus: null }); });
  const pickOne = (await openPart(page, 'Good picks for this spot')).locator('[data-use]').first(), code = await pickOne.getAttribute('data-use');
  await pickOne.click();
  await readOut(page, `${code} is in.`);
  // Work. Adding it says where it went, which still shows. Moving it to another summer is read out.
  await page.evaluate(() => window.__t.go({ side: 'work', sel: null, focus: null }));
  await card(page).locator('#jn').fill('Made Up Devices');
  await card(page).locator('[data-act="addwork"]').click();
  await shown(page, /^Internship added in Summer \d{4}\./);
  const job = await page.evaluate(() => window.__t.plan().work[0]);
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), job.id);
  const other = await page.locator('#rail button.su.ok').evaluateAll(list => list.map(b => b.dataset.t).filter(t => +t % 1)[0]);
  await page.locator(`#rail button[data-t="${other}"]`).click();
  await readOut(page, /^Made Up Devices moved to Summer \d{4}\.$/);
  // Taking it out still shows, with its offers. The answer to the offer is read out.
  await page.evaluate(() => window.__t.ACT.rmwork());
  await shown(page, 'Removed.');
  await pressIn(page, 'Move my classes back into that semester');
  await readOut(page, 'Done.');
  // A rule put back. Old plan 28 holds four changed rules. One breaks nothing when it goes back, and one puts a class out of order.
  const store = require('fs').readFileSync(require('path').join(__dirname, '..', 'old-plans', 'browser', '28-changed-rules.json'), 'utf8');
  await page.evaluate(([key, store]) => localStorage.setItem(key, store), [SAVE_KEY, store]);
  await openApp(page);
  await hoursCard(page);
  await card(page).locator('[data-unrule="ENGL 1102>BMED 2400"]').click();
  await readOut(page, 'Changed for this plan.');
  await card(page).locator('[data-unrule="MATH 2552>BMED 3310"]').click();
  await shown(page, 'Changed. Something in your plan is out of order under the new rule.');
});
