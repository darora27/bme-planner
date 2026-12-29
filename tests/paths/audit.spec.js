// Browser tests that came from the audit of December 23, 2026. Each one moved here from tests-audit when its item was fixed, and now guards the fix.
// The numbers are the ones in the audit work list (2.4b is Part 2 item 4, 1.26 is Part 1 item 26).
const { fs, transcript, SOPHOMORE, test, expect, stop, step, openQuiet, openWithPlan, openApp, settle, status, isGreen, spot, semesters, over, words, unfold, classCard, card, openQuestions, choose, choosePremed, setHours, build, giveTranscript, acceptTranscript, firstFall, FAILED, LIMIT, GREEN, flat, ends, termOf, lateCard, ROBOTICS, robotics, DONE, roboticsWorks, sharing, fresh } = require('./audit-helpers');

// Changed on purpose on December 25, 2026. The audit asked for a class card to say how many of the last four summers the class ran in, how many of those were online
// only, and to link the count to OSCAR (Part 2 item 4), and 2.4b held that for ENGL 1102 and PHYS 2211. The owner, that day: "get rid of all things that say ran in
// summers or whatever those bullets are useless". So no class card counts summers now. The counts are still in the saved lists, where 2.4a and 2.4c hold them, because
// moving a class to a summer it has never run in still says so (1.2d).
test('2.4b no class card counts summers any more, at the owner\'s word', async ({ page }) => {
  await openQuiet(page);
  for (const code of ['ENGL 1102', 'PHYS 2211', 'ENGL 1101', 'CHEM 1315']) {
    const said = await classCard(page, code);
    expect.soft(said, `${code} still counts its summers`).not.toMatch(/of the last 4 summers|Ran in \d|online only/i);
    expect.soft(said, 'words the site may not use').not.toMatch(/from home/i);
  }
});

test('2.8e How it works says where the summer counts come from', async ({ page }) => {
  await openQuiet(page);
  expect(await card(page, { side: 'help' }, 'How it works')).toMatch(/counted from saved class lists/i);
});

// ---------- written with the fixes, beside the audit's own tests

// 2.4d was here: a class with no online summers said the plain count, and that bullet was the link to OSCAR. It went with the bullet on December 25, 2026, and 2.4b
// above looks at the same two classes.

test('2.4e a masters class keeps its old line, because the masters lists are still counted the old way', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.ACT.mprog('msa'));
  await page.keyboard.press('Escape');
  const said = await classCard(page, 'MGT 8803');
  expect.soft(said).toContain('Runs every fall and spring, and summer');
  expect.soft(said, 'the new summer sentence is for BME classes only until the masters lists are counted again').not.toMatch(/of the last 4 summers/);
});

test('2.9c the MSE 4325 card says it has had no section, with the link', async ({ page }) => {
  await openWithPlan(page, { pick: { 'Breadth Elective 4': 'MSE 4325' } });
  const said = await classCard(page, 'Breadth Elective 4', 'MSE 4325');
  expect.soft(said).toMatch(/No (fall|spring) section of MSE 4325 in Atlanta or online since Spring 2023\. Study abroad is not counted\./);
  expect.soft(await page.locator('#side a[href="https://oscar.gatech.edu/"]').first().innerText()).toMatch(/^No (fall|spring) section of MSE 4325/);
  // It stays in the list a student can pick from.
  expect.soft(await page.evaluate(() => Plan.minorList.find(x => x.key === 'mse').groups[0].opts.includes('MSE 4325')), 'MSE 4325 is still offered on the materials card').toBe(true);
});

test('2.9d "Add all of it for me" on the materials card adds the four classes that run and says it is 12 of 15 hours', async ({ page }) => {
  await openQuiet(page);
  await card(page, { side: 'minor', minor: 'mse' }, 'the materials card');
  await page.locator('#side').getByRole('button', { name: 'Add all of it for me' }).click();
  await settle(page);
  const toast = await page.locator('#toast').innerText();
  expect.soft(toast).toContain('Added 4 classes');
  expect.soft(toast).toContain('That is 12 of 15 hours for the minor.');
  expect.soft(await words(page, '#side')).toMatch(/12 of 15 hours/);
  expect.soft(await page.evaluate(() => window.__t.m().cs.map(c => c.code).filter(c => /^MSE (3015|4010|4751|4754|4325)$/.test(c)).sort())).toEqual(['MSE 3015', 'MSE 4010', 'MSE 4751', 'MSE 4754']);
});

test('1.1a moving MATH 1551 to semester 2 never builds a semester over 21 hours', async ({ page }) => {
  await openQuiet(page);
  await step('window.__t.move did not run', () => page.evaluate(() => window.__t.move('MATH 1551', 2)));
  await page.waitForTimeout(600);

  // MATH 1552 needs it first, so the page offers to move everything after it. Take the offer.
  const offer = page.locator('#toast').getByRole('button', { name: /move it|others|move them/i }).first();
  if (await offer.isVisible().catch(() => false)) { await offer.click(); await page.waitForTimeout(600); }

  const sems = await semesters(page);
  if (!sems[2].classes.includes('MATH 1551')) {
    // Turning the move down is fine too, as long as the page says it is about how full a semester gets.
    if (!/hours|petition|too full/i.test(await words(page, '#toast, #side, #modal'))) stop('MATH 1551 did not move to semester 2, and nothing on screen says it is because a semester would be too full');
  }
  expect(over(sems, LIMIT), 'semesters over 21 hours after the move').toEqual([]);
});

test('1.1b a semester over 21 hours is never green and says it needs a petition', async ({ page }) => {
  // Six more hours in semester 4, by hand. Nothing depends on these two, so the order of classes is fine and only the hours are not.
  const good = await openWithPlan(page, { sem: { 'Social Science 2': 4, 'Breadth Elective 1': 4 } });
  const full = over(await semesters(page), LIMIT);
  if (!full.length) stop('the made up plan has no semester over 21 hours');
  const now = await status(page);
  expect.soft(isGreen(now, good), `${full[0]}, and ${GREEN(now)}`).toBe(false);
  expect.soft(await card(page, { side: 'check' }, 'the hours card'), 'the hours card says the plan works').not.toMatch(/your plan works/i);
  const said = (await card(page, { side: 'check' }, 'the hours card')) + '\n' + (await card(page, { side: null, focus: 4 }, 'the card of semester 4'));
  expect.soft(said, 'neither the hours card nor the semester card says a petition is needed').toMatch(/petition/i);
});

test('1.1d a summer over 16 hours is never green and says it needs a petition', async ({ page }) => {
  const good = await openWithPlan(page, { sem: Object.fromEntries(['Social Science 2', 'Social Science 3', 'Humanities 1', 'Humanities 2', 'Breadth Elective 1', 'Breadth Elective 2'].map(id => [id, 4.5])) });
  const hours = ((await semesters(page))[4.5] || {}).hours;
  if (!(hours > 16)) stop('the made up plan has no summer over 16 hours');
  const now = await status(page);
  expect.soft(isGreen(now, good), `a summer has ${hours} hours, and ${GREEN(now)}`).toBe(false);
  const said = (await card(page, { side: 'check' }, 'the hours card')) + '\n' + (await card(page, { side: null, focus: 4.5 }, 'the card of that summer'));
  expect.soft(said, 'neither the hours card nor the summer card says a petition is needed').toMatch(/petition/i);
});

test('1.1c "Fix it for me" after a failed MATH 1551 never builds a semester over 21 hours', async ({ page }) => {
  await openWithPlan(page, FAILED);
  if (!(await page.evaluate(() => Object.keys(window.__t.m().bad).length))) stop('the made up plan has nothing to fix');
  await card(page, { side: 'check' }, 'the hours card');
  const fix = page.locator('#side').getByRole('button', { name: /fix it|move them|fix/i }).first();
  // Taking the button away here is one way to keep the promise.
  if (await fix.isVisible().catch(() => false)) { await fix.click(); await page.waitForTimeout(600); }
  expect(over(await semesters(page), LIMIT), 'semesters over 21 hours after the fix').toEqual([]);
});

test('1.2a a term a class has not run in never says works', async ({ page }) => {
  // CHEM 1315 has had no summer section in the last four years. BMED 3201 has only run in fall, and semester 8 is a spring.
  await openWithPlan(page, { pick: { 'Depth Elective 1': 'BMED 3201' } });
  const wrong = [];
  await classCard(page, 'CHEM 1315');
  const year = await page.evaluate(() => window.__t.plan().start + 1);
  for (const s of await spot(page, 2.5, `Summer ${year}`)) if (s.ok || /\bworks\b/i.test(s.text)) wrong.push(`CHEM 1315: "${s.text}"`);
  await classCard(page, 'Depth Elective 1', 'BMED 3201');
  for (const s of await spot(page, 8, 'Semester 8')) if (s.ok || /\bworks\b/i.test(s.text)) wrong.push(`BMED 3201: "${s.text}"`);
  expect(wrong, 'spots that say works in a term the class has not run in').toEqual([]);
});

for (const [n, what, edit] of [['1.2b', 'CHEM 1315 is in a summer', { sem: { 'CHEM 1315': 2.5 } }], ['1.2b', 'BMED 3201 is in a spring', { sem: { 'Depth Elective 1': 8 }, pick: { 'Depth Elective 1': 'BMED 3201' } }],
  // Placed by hand. What Optimize places is checked by test-strict.js. BMED 4478 has only run in a spring, and MSE 4325 is in no saved class list.
  ['1.26', 'BMED 4478 is in a fall', { pick: { 'Depth Elective 1': 'BMED 4478' } }], ['1.26', 'MSE 4325 is anywhere', { pick: { 'Breadth Elective 5': 'MSE 4325' } }]]) {
  test(`${n} the header is not green while ${what}`, async ({ page }) => {
    const good = await openWithPlan(page, edit), now = await status(page);
    expect.soft(isGreen(now, good), GREEN(now)).toBe(false);
    const [id, code] = edit.pick ? Object.entries(edit.pick)[0] : [Object.keys(edit.sem)[0]];
    expect.soft(await classCard(page, id, code), 'the card does not say why').toMatch(/no (fall|spring|summer) section of [^\n]* since spring 2023/i);
  });
}

test('1.2c a finished class stays green in a term it does not usually run', async ({ page }) => {
  // It happened, whatever the lists say. This one is right today and has to stay right.
  const good = await openWithPlan(page, { now: 4, sem: { 'CHEM 1315': 2.5 }, real: { 'CHEM 1315': 2.5 } }), now = await status(page);
  if (!(await page.evaluate(() => window.__t.m().by['CHEM 1315'].done))) stop('CHEM 1315 does not count as finished in the made up plan');
  expect(isGreen(now, good), `the header says "${now.text}"`).toBe(true);
});

test('1.4a a plan that runs nine semesters names the term it ends and does not say it works', async ({ page }) => {
  await openWithPlan(page, { sem: { 'Social Science 3': 9 }, end: 9 });
  await lateCard(page, 9);
});

test('1.4b a built plan that runs nine semesters does the same, and so does the message', async ({ page }) => {
  // A made up sophomore who withdrew from Physics 1. What is left does not fit in eight semesters.
  await openQuiet(page);
  await giveTranscript(page, transcript({
    terms: [
      ['F', 2025, [['MATH 1551', 2, 'B'], ['CHEM 1211K', 4, 'C'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['CS 1371', 3, 'B']]],
      ['S', 2026, [['MATH 1552', 4, 'C'], ['PHYS 2211', 4, 'W'], ['ENGL 1102', 3, 'A'], ['MATH 1553', 2, 'B']]],
    ],
    now: ['F', 2026, [['MATH 2551', 4], ['BMED 2110', 3], ['CHEM 1315', 3], ['APPH 1040', 2]]],
  }));
  await acceptTranscript(page);
  await openQuestions(page);
  await build(page);
  const last = Math.max(...Object.entries(await semesters(page)).filter(([, s]) => s.classes.length).map(([t]) => +t));
  // A better builder may find eight semesters, for example with a summer. Then nothing is late.
  if (last <= 8) return;
  await page.waitForTimeout(400);
  expect.soft(await words(page, '#toast'), 'the message after the build does not name the term').toMatch(ends(await termOf(page, last)));
  await lateCard(page, last);
});

test('1.4c the hours card names the term an ordinary plan ends', async ({ page }) => {
  await openQuiet(page);
  const term = await termOf(page, 8);
  expect(await card(page, { side: 'check' }, 'the hours card'), `it does not say the plan ends in ${term}`).toMatch(ends(term));
});

test('1.6 a filled plan with too few hours at the 3000 level says so', async ({ page }) => {
  // Every elective spot has a class in it, and all five breadth classes are at the 1000 or 2000 level. That leaves 35 hours at the 3000 level or above.
  const good = await openWithPlan(page, { pick: {
    'Poli Sci/US Hist': 'POL 1101', 'Social Science 1': 'PSYC 1101', 'Social Science 2': 'SOC 1101', 'Social Science 3': 'ECON 2101', 'Humanities 1': 'ARBC 1501', 'Humanities 2': 'CHIN 1501',
    'Depth Elective 1': 'BMED 4751', 'Depth Elective 2': 'BMED 4739', 'Depth Elective 3': 'BMED 4758',
    'Breadth Elective 1': 'PSYC 2015', 'Breadth Elective 2': 'CHIN 2002', 'Breadth Elective 3': 'CHIN 2001', 'Breadth Elective 4': 'ECON 2105', 'Breadth Elective 5': 'ECON 2106',
  } });
  const open = await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled).map(c => c.id));
  if (open.length) stop(`the made up plan still has open spots: ${open.join(', ')}`);
  const broken = await page.evaluate(() => Object.keys(window.__t.m().bad));
  if (broken.length) stop(`the made up plan has something else wrong with it: ${broken.join(', ')}`);
  const now = await status(page);
  expect.soft(isGreen(now, good), GREEN(now)).toBe(false);
  const said = await card(page, { side: 'check' }, 'the hours card');
  expect.soft(said, 'the hours card says nothing about the 39 hours at the 3000 level').toMatch(/\b39\b[^\n]*3000|3000[^\n]*\b39\b/);
});

// ---------- step 3, written with the fixes

test('1.1e the card of a semester over the limit says the limit, with the link to the registrar', async ({ page }) => {
  const good = await openWithPlan(page, { sem: { 'Social Science 2': 4, 'Breadth Elective 1': 4 } });
  const said = await card(page, { side: null, focus: 4 }, 'the card of semester 4');
  expect.soft(said).toContain('The limit is 21 hours in good standing, 16 on warning, 14 on probation. Going over takes a petition.');
  expect.soft(await page.locator('#side a[href="https://registrar.gatech.edu/registration/maximum-hours"]').count(), 'the link to the registrar').toBe(1);
  expect.soft(await card(page, { side: null, focus: 3 }, 'the card of semester 3'), 'a semester under the limit says nothing about it').not.toMatch(/petition/);
  expect.soft(good.color).toBeTruthy();
});

test('1.1h the next semester of a plan that holds an F gets the limit as a quiet note, since the site cannot know a student\'s standing', async ({ page }) => {
  // A failed MATH 1551, with the second try in semester 2. That semester is under 21 hours, so nothing counts as over the limit, and the card still gives the three numbers.
  await openWithPlan(page, FAILED);
  const hours = (await semesters(page))[2].hours;
  if (!(hours > 14 && hours <= 21)) stop(`semester 2 of the made up plan has ${hours} hours, so the note has nothing to say`);
  expect.soft(await card(page, { side: null, focus: 2 }, 'the card of semester 2')).toContain('16 on warning, 14 on probation');
  expect.soft(await page.evaluate(() => window.__t.m().red.over.length), 'semesters counted as over the limit').toBe(0);
});

test('1.2d a class dropped in a term it has not run in gets the reason, and can still be put there by hand', async ({ page }) => {
  const good = await openQuiet(page).then(() => status(page));
  await page.evaluate(() => window.__t.move('CHEM 1315', 2.5));
  const toast = page.locator('#toast');
  await expect(toast).toContainText('No summer section of CHEM 1315 in Atlanta or online since Spring 2023. Study abroad is not counted.');
  expect.soft((await semesters(page))[3].classes, 'it has not moved yet').toContain('CHEM 1315');
  await toast.getByRole('button', { name: 'Put it there anyway' }).click();
  await settle(page);
  expect.soft(await page.evaluate(() => window.__t.plan().sem['CHEM 1315'])).toBe(2.5);
  const now = await status(page);
  expect.soft(now.text).toBe('1 problem');
  expect.soft(isGreen(now, good), GREEN(now)).toBe(false);
  expect.soft(await card(page, { side: 'check' }, 'the hours card')).toContain('No summer section of CHEM 1315 in Atlanta or online since Spring 2023.');
});

test('1.1g when a move cannot be fixed by the last semester without a semester over 21 hours, the page offers a later end', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.move('MATH 1551', 3));
  const offer = page.locator('#toast').getByRole('button', { name: /^Move it and end in semester 9$/ });
  await expect(offer).toBeVisible();
  await offer.click();
  await settle(page);
  const sems = await semesters(page);
  expect.soft(sems[3].classes).toContain('MATH 1551');
  expect.soft(over(sems, LIMIT), 'semesters over 21 hours').toEqual([]);
  expect.soft(await page.evaluate(() => Object.keys(window.__t.m().bad).length), 'classes out of order').toBe(0);
  expect.soft(await page.evaluate(() => window.__t.plan().end)).toBe(9);
  expect.soft(await words(page, '#toast')).toMatch(/This plan ends in (Fall|Spring) 20\d\d\./);
});

test('1.4d the message after a build says when the plan ends, in the same words as the hours card', async ({ page }) => {
  await openQuiet(page);
  await openQuestions(page);
  await build(page);
  const term = await termOf(page, 8);
  expect.soft(await words(page, '#toast')).toContain(`This plan ends in ${term}`);
  expect.soft(await words(page, '#toast')).not.toMatch(/you would finish/i);
  expect.soft(await card(page, { side: 'check' }, 'the hours card')).toContain(`This plan ends in ${term}.`);
});

// ---------- step 4, reading a transcript. Written with the fixes, with made up students.

// In Fall 2026 this student did not pass MATH 1552. For Spring 2027 they had already registered for the class after it.
const FAILED_THEN_REGISTERED = transcript({
  terms: [
    ['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['POL 1101', 3, 'B']]],
    ['S', 2026, [['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['APPH 1040', 2, 'A']]],
    ['F', 2026, [['MATH 1552', 4, 'F'], ['PSYC 1101', 3, 'B'], ['CHEM 1315', 3, 'B']]],
  ],
  now: ['S', 2027, [['MATH 2551', 4], ['BMED 2110', 3], ['BMED 3600', 3]]],
});
const planNow = page => page.evaluate(() => { const p = window.__t.plan(); return { now: p.now, live: p.live, until: p.until, from: Plan.termName(p, p.now + (p.live ? 1 : 0)) }; });

test('1.38b on January 5 the card of a registered class names the class it needs and the F, and the plan is not called fine', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  const good = await status(page);
  await giveTranscript(page, FAILED_THEN_REGISTERED);
  await acceptTranscript(page);
  const now = await status(page);
  expect.soft(isGreen(now, good), GREEN(now)).toBe(false);
  expect.soft(await card(page, { side: 'check' }, 'the hours card')).not.toMatch(/your plan works/i);
  const said = await classCard(page, 'MATH 2551');
  expect.soft(said).toContain('You are registered for it in Spring 2027.');
  expect.soft(said).toContain('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
  // Registration is open until January 15, so spring is the semester being planned.
  expect.soft(await planNow(page)).toEqual({ now: 4, live: false, until: '2027-01-15', from: 'Spring 2027' });
  // What the reader adds to spring fits beside what is registered.
  expect.soft(await page.evaluate(() => window.__t.m().red.over.length), 'semesters over the limit').toBe(0);
  expect.soft((await semesters(page))[4].hours, 'hours in Spring 2027').toBeLessThanOrEqual(18);
  // Another class can join the ones the student registered for.
  await page.evaluate(() => window.__t.move('Social Science 2', 4));
  await settle(page);
  expect.soft(await page.evaluate(() => window.__t.plan().sem['Social Science 2']), 'a class put into spring').toBe(4);
  // A registered class stays put.
  await page.evaluate(() => window.__t.move('BMED 3600', 5));
  await expect(page.locator('#toast')).toContainText('You are registered for BMED 3600 in Spring 2027, so it stays there.');
  expect.soft(await page.evaluate(() => window.__t.plan().sem['BMED 3600'])).toBe(4);
});

test('1.40b on January 16 the same transcript gives a spring that is under way, and nothing new goes into it', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-16T09:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, FAILED_THEN_REGISTERED);
  await acceptTranscript(page);
  expect.soft(await planNow(page)).toEqual({ now: 4, live: true, until: '', from: 'Fall 2027' });
  const said = await classCard(page, 'MATH 2551');
  expect.soft(said).toContain('You are taking it now.');
  expect.soft(said).toContain('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
  await page.evaluate(() => window.__t.move('Social Science 2', 4));
  await expect(page.locator('#toast')).toContainText('Spring 2027 has already started');
});

test('1.39b the review never starts the credit question on Yes, and does not call a failed class missing from the transcript', async ({ page }) => {
  await openQuiet(page);
  // MATH 1552 was failed the same term PHYS 2211 was passed. BMED 1000 was never taken, and BMED 2110, which needs it, was passed.
  await giveTranscript(page, transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['MATH 1552', 4, 'F'], ['PHYS 2211', 4, 'B'], ['BMED 2110', 3, 'B']]]] }));
  const box = page.locator('#modal');
  const asked = box.locator('section', { hasText: 'Do you have credit for these?' });
  await expect(asked).toContainText('BMED 1000');
  await expect(asked).not.toContainText('MATH 1552');
  expect.soft(await asked.getByRole('button', { name: 'Yes' }).evaluateAll(B => B.map(b => b.getAttribute('aria-pressed'))), 'every Yes starts off').toEqual(['false']);
  await expect(box.locator('section', { hasText: 'Still to take' }).getByRole('button', { name: 'MATH 1552' })).toBeVisible();
  await expect(box.locator('section', { hasText: 'On your record but not counted' })).toContainText('MATH 1552, did not pass');
});

test('1.41b a class with no grade yet is shown as a try and planned again, and the review says so', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['ENGL 1101', 3, 'A']]], ['F', 2026, [['MATH 1552', 4, 'NR'], ['CS 1371', 3, 'B']]]] }));
  await expect(page.locator('#modal').locator('section', { hasText: 'On your record but not counted' })).toContainText('MATH 1552, no grade yet');
  await acceptTranscript(page);
  const facts = await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(); return { tries: m.cs.filter(c => c.code === 'MATH 1552' && c.gone).map(c => [c.gone, c.t]), again: m.cs.filter(c => c.id === 'MATH 1552' && !c.gone).map(c => c.done), cs: m.by['CS 1301/1371'].done, live: p.live }; });
  expect.soft(facts).toEqual({ tries: [['I', 3]], again: [false], cs: true, live: false });
});

for (const [what, tx] of [
  ['finished', { terms: [
    ['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['MATH 1553', 2, 'B']]],
    ['S', 2026, [['MATH 1552', 4, 'B'], ['PHYS 2211', 4, 'B'], ['CHEM 1315', 3, 'A'], ['ENGL 1102', 3, 'A']]],
  ], now: ['F', 2026, [['BMED 2110', 3], ['MATH 2551', 4], ['CS 1301', 3]]] }],
  ['under way', { terms: [
    ['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['MATH 1553', 2, 'B']]],
    ['S', 2026, [['MATH 1552', 4, 'B'], ['PHYS 2211', 4, 'B'], ['CS 1301', 3, 'A'], ['ENGL 1102', 3, 'A']]],
  ], now: ['F', 2026, [['BMED 2110', 3], ['MATH 2551', 4], ['CHEM 1315', 3]]] }],
]) {
  test(`1.8a picking pre-med never changes a class that is ${what}`, async ({ page }) => {
    await openQuiet(page);
    await giveTranscript(page, transcript(tx));
    await acceptTranscript(page);
    const past = () => page.evaluate(() => window.__t.m().cs.filter(c => c.t >= 1 && c.t <= 3 && window.__t.plan().real[c.id]).map(c => `${c.code} in ${c.t}`).sort());
    const before = await past();
    if (!before.some(c => c.startsWith('CHEM 1315'))) stop('CHEM 1315 is not in the semesters read from the transcript');

    // Two ways to pick pre-med: the minor card and the questions. Use whichever ones are there.
    let ways = 0;
    await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'premed', sel: null, focus: null })).catch(() => {});
    const add = page.locator('#side').getByRole('button', { name: /^(add all of it|put its classes)/i }).first();
    if (await add.isVisible().catch(() => false)) { ways++; await add.click(); await page.waitForTimeout(500); expect.soft(await past(), 'transcript classes after adding pre-med from its card').toEqual(before); }
    const list = await page.locator('#side a[href*="four-year-plan"]').count();
    await openQuestions(page);
    if (await choosePremed(page)) { ways++; await build(page); expect.soft(await past(), 'transcript classes after building with pre-med').toEqual(before); }
    if (!ways && !list) stop("no way to pick pre-med was found, and no link to BME's own pre-health plan either");
  });
}

test('1.8c pre-med puts Biology I before Biology II', async ({ page }) => {
  await openQuiet(page);
  await openQuestions(page);
  if (!(await choosePremed(page))) {
    // Once the automatic pre-med plan is gone, the page points to BME's own plan and there is nothing to put in order.
    if (!(await page.locator('#modal a[href*="four-year-plan"]').count())) stop("the questions have no pre-med choice and no link to BME's plan");
    return;
  }
  await build(page);
  const at = await page.evaluate(() => Object.fromEntries(window.__t.m().cs.filter(c => /^BIOS 110[78]/.test(c.code)).map(c => [c.code.slice(0, 9), c.t])));
  if (!('BIOS 1107' in at) && !('BIOS 1108' in at)) return;
  if (!('BIOS 1107' in at) || !('BIOS 1108' in at)) stop('the pre-med plan has only one of the two biology classes');
  expect(at['BIOS 1107'], `Biology I is in semester ${at['BIOS 1107']} and Biology II is in semester ${at['BIOS 1108']}`).toBeLessThan(at['BIOS 1108']);
});

test('1.9 building with every answer left alone adds no minor', async ({ page }) => {
  await openQuiet(page);
  await openQuestions(page);
  await build(page);
  expect.soft(await page.evaluate(() => window.__t.plan().minors), 'minors nobody asked for').toEqual([]);
  expect.soft(await words(page, '#side')).not.toMatch(/These include the .* minor/);
});

test("1.13b a class on neither of BME's depth lists says so", async ({ page }) => {
  await openQuiet(page);
  const said = await card(page, { side: 'offer', open: 'BMED 4754' }, 'the card of BMED 4754');
  if (!/BMED 4754/.test(said)) stop('the card of BMED 4754 did not open');
  expect(said, 'the card does not say it is off the depth lists').toMatch(/not on BME's depth lists?/i);
});

test('1.14 a new student is never told to take a semester that is already over', async ({ page }) => {
  // It is January 3, 2027. Fall 2026 ended weeks ago.
  await page.clock.setFixedTime(new Date('2027-01-03T12:00:00-05:00'));
  await openQuiet(page);
  await openQuestions(page);
  await build(page);
  const said = await words(page, '#side');
  if (!/take next|next semester/i.test(said)) stop('the "What to take next" card did not open after building');
  const named = [...new Set([...said.matchAll(/\b(Spring|Summer|Fall) (20\d\d)\b/g)].map(m => m[0]))];
  expect(named.filter(t => +t.slice(-4) < 2027), `the card says "${flat(said).slice(0, 60)}"`).toEqual([]);
});

// ---------- step 5, written with the fixes

test('1.8f the pre-med card links to BME\'s own plan page, and no longer to the page that is gone', async ({ page }) => {
  await openQuiet(page);
  await card(page, { side: 'minor', minor: 'premed' }, 'the pre-med card');
  const link = page.locator('#side a[href="https://bme.gatech.edu/current-students-faculty/undergrad-resources/four-year-plan"]');
  await expect(link).toHaveText('BME has its own pre-health plan.');
  expect(await page.locator('#side a[href*="undergrad-pre-health"]').count(), 'links to the old page').toBe(0);
});

test('1.8g the pre-med card only says CHEM 2311 takes the place of CHEM 1315 while CHEM 1315 is still ahead', async ({ page }) => {
  await openQuiet(page);
  expect.soft(await card(page, { side: 'minor', minor: 'premed' }, 'the pre-med card')).toContain('CHEM 2311 takes the place of CHEM 1315.');
  // Three semesters done, so CHEM 1315 is finished and is never rewritten.
  await openWithPlan(page, { now: 4 });
  const said = await card(page, { side: 'minor', minor: 'premed' }, 'the pre-med card');
  expect.soft(said).toContain('CHEM 1315 is already on your record, so CHEM 2311 goes in as a class of its own.');
  expect.soft(said).not.toContain('takes the place of');
});

test('1.13d a class on neither depth list says so on its own card too, with the link to BME\'s depth page', async ({ page }) => {
  await openWithPlan(page, { pick: { 'Breadth Elective 4': 'BMED 4754' } });
  const said = await classCard(page, 'Breadth Elective 4', 'BMED 4754');
  expect.soft(said).toContain('This is not on BME\'s depth lists. An advisor can say if it counts.');
  await expect(page.locator('#side a[href="https://bme.gatech.edu/current-students-faculty/undergrad-resources/depth-electives"]')).toHaveText(/This is not on BME.s depth lists\./);
  // A class that is on the lists says nothing of the kind.
  expect.soft(await classCard(page, 'BMED 3100')).not.toMatch(/depth lists/);
  // In the list of classes, the card of a class that is off the lists does not say it counts as depth. A class on the list still does.
  const off = await card(page, { side: 'offer', open: 'BMED 4775' }, 'the card of BMED 4775');
  expect.soft(off).toContain('BMED 4775');
  expect.soft(off).toMatch(/not on BME.s depth lists/);
  expect.soft(off).not.toMatch(/can count as/i);
  const on = await card(page, { side: 'offer', open: 'BMED 4784' }, 'the card of BMED 4784');
  expect.soft(on).toContain('BMED 4784');
  expect.soft(on).toMatch(/Can count as depth/);
  expect.soft(on).not.toMatch(/depth lists/);
});

test('1.14b a plan nobody has touched starts in this year\'s fall, and a plan that was saved keeps its own', async ({ page }) => {
  // The tests run on December 23, 2026, so a new plan starts in Fall 2026.
  await openQuiet(page);
  expect.soft(await page.evaluate(() => window.__t.plan().start)).toBe(2026);
  // Change something, so the plan is saved with that fall.
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  await settle(page);
  await page.clock.setFixedTime(new Date('2027-01-03T12:00:00-05:00'));
  await page.reload();
  await openApp(page);
  expect.soft(await page.evaluate(() => [window.__t.plan().start, window.__t.plan().sem['APPH 1040']]), 'the saved plan, opened in January').toEqual([2026, 3]);
  // With nothing saved, January gives the fall that is still ahead.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await openApp(page);
  expect.soft(await page.evaluate(() => window.__t.plan().start), 'a new plan, opened in January').toBe(2027);
  expect.soft(await page.evaluate(() => Plan.termName(window.__t.plan(), 1))).toBe('Fall 2027');
});

test('1.18 a double click on "I am new to Tech" does one thing', async ({ page }) => {
  for (const [x, y] of [[.15, .5], [.5, .5], [.85, .5]]) {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await step('the page did not open', () => openApp(page));
    const b = page.getByRole('button', { name: /I am new/i }).first();
    const box = await step('there is no "I am new" button on the first screen', async () => { await expect(b).toBeVisible({ timeout: 5000 }); return b.boundingBox(); });
    const placed = () => page.evaluate(() => window.__t.m().cs.filter(c => !c.gone).map(c => `${c.id} in ${c.t}`).sort());
    const before = await placed();
    if (before.length < 40) stop('the page did not open on the full official plan');
    let picker = false;
    page.once('filechooser', () => { picker = true; });
    const at = [box.x + box.width * x, box.y + box.height * y];
    await page.mouse.click(...at);
    await page.waitForTimeout(120);
    // The second click counts as number 2, the way the browser counts a real double click.
    await page.mouse.click(...at, { clickCount: 2 });
    await page.waitForTimeout(900);
    expect((await placed()).length, `classes left in the plan after a double click ${Math.round(x * 100)}% of the way across the button`).toBe(before.length);
    expect(picker, 'the second click opened the file picker').toBe(false);
    // Changed on purpose on December 24, 2026, with the cut list (6): "I am new to Tech" opens the credit box now, so the second click must not pick what is under it there either.
    // This test presses three times, and on an exam the last two would cancel out. tests/paths/cuts.spec.js double clicks the way a hand does, and that is the check that catches a pick.
    await expect(page.locator('#modal')).toContainText('What do you already have credit for?');
    expect(await page.locator('#modal [data-fr][aria-pressed="true"], #modal [data-fr][aria-checked="true"]').count(), 'exams or classes picked by the second click').toBe(0);
  }
});

test('1.22 a minor card says every class needs a C or better, and pre-med does not', async ({ page }) => {
  await openQuiet(page);
  const silent = [];
  for (const key of ['aiml', 'robo', 'chem']) if (!/\bC or (better|higher)\b/i.test(await card(page, { side: 'minor', minor: key }, `the minor card (${key})`))) silent.push(key);
  expect.soft(silent, 'minor cards that do not mention the C').toEqual([]);
  expect.soft(await card(page, { side: 'minor', minor: 'premed' }, 'the pre-med card'), 'pre-med is not a minor').not.toMatch(/A minor needs a letter grade/i);
});

test('1.22b a minor with a D in one of its classes never says Done', async ({ page }) => {
  await roboticsWorks(page);
  expect(await robotics(page, ROBOTICS, { 'BMED 4783': 'D' }), 'BMED 4783 has a D, and a minor needs a C or better').not.toMatch(DONE);
});

// ---------- steps 6 and 7, written with the fixes: keeping the plan safe (Part 1 items 47, 18 and 52) and the C rule for minors (item 22)
const { SAVE_KEY } = require('./app');
const JUNK = 'Some Transcript 900000000 Pat Q. Madeup Title';

test('1.47b a name an older version saved as a class title is gone from the browser as soon as the site opens, and from the file', async ({ page }) => {
  // AE 1601 is a class the site does not know, so an older version kept the words from the transcript as its name.
  await openWithPlan(page, { extra: [{ id: 'x1', name: 'AE 1601', hrs: 1 }], sem: { x1: 1 }, custom: { 'AE 1601': { title: JUNK, hrs: 1 } }, hist: [{ id: 'h0', code: 'MATH 1552', title: JUNK, hrs: 4, t: 1, why: 'W' }] });
  // Nothing was clicked. The browser's copy is already clean.
  const kept = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY);
  expect.soft(kept, 'what the browser holds after the site opened').not.toMatch(/Madeup|900000000|Pat Q/);
  const classes = await page.evaluate(() => window.__t.m().cs.filter(c => c.id === 'x1' || c.id === 'h0').map(c => [c.code, c.title, c.gone ? c.tried : c.hrs]));
  expect.soft(classes, 'the two classes, with their hours').toEqual([['AE 1601', 'Extra class', 1], ['MATH 1552', 'Integral Calculus', 4]]);
  await page.getByRole('button', { name: /^My plan/ }).first().click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Save to a file' }).or(page.getByRole('button', { name: 'Save to a file' })).first().click()]);
  expect.soft(fs.readFileSync(await file.path(), 'utf8'), 'the saved file').not.toMatch(/Madeup|900000000|Pat Q/);
});

test('1.52 the first time the browser refuses to save, the message box says so once and offers a file', async ({ page }) => {
  await openQuiet(page);
  // From here on the browser refuses every save, the way full or blocked storage does.
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; });
  const box = page.locator('#toast'), NOSAVE = 'This browser is not keeping your plan. Save it to a file before you close this page.';
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  await expect(box).toHaveText(new RegExp('^' + NOSAVE.replace(/\./g, '\\.')));
  await expect(box).not.toContainText('moved to');
  // It waits for an answer. The next change does not write over it.
  await page.evaluate(() => window.__t.move('APPH 1040', 4));
  await page.waitForTimeout(400);
  await expect(box).toContainText(NOSAVE);
  const [file] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', { name: 'Save to a file' }).click()]);
  expect.soft(file.suggestedFilename()).toMatch(/\.bmeplan\.json$/);
  expect.soft(JSON.parse(fs.readFileSync(await file.path(), 'utf8')).plan.sem['APPH 1040'], 'the file holds the plan as it is on screen').toBe(4);
  await expect(box).toContainText('Saved as');
  // Said once. The change after that gets its usual message, which for a move is read out and leaves the box empty.
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  await expect(box).toBeHidden();
});

test('1.52b a browser that saves never sees that message', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  expect((await page.evaluate(key => JSON.parse(localStorage.getItem(key)).plans[0].p.sem['APPH 1040'], SAVE_KEY))).toBe(3);
});

test('1.18b after the half second the choices work, and the double click is also safe with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await step('the page did not open', () => openApp(page));
  const b = page.getByRole('button', { name: /I am new/i }).first(), box = await b.boundingBox();
  const placed = () => page.evaluate(() => window.__t.m().cs.filter(c => !c.gone && c.t > 0).length);
  const before = await placed(), at = [box.x + box.width * .5, box.y + box.height * .5];
  await page.mouse.click(...at);
  await page.waitForTimeout(120);
  await page.mouse.click(...at, { clickCount: 2 });
  await page.waitForTimeout(700);
  expect.soft(await placed(), 'classes in the plan after a double click').toBe(before);
  // Changed on purpose on December 24, 2026, with the cut list (6): the box that opened here was "How do you want to start?". It is the credit box now, and nothing in it may be picked by the double click.
  await expect(page.locator('#modal')).toContainText('What do you already have credit for?');
  expect.soft(await page.locator('#modal [data-fr][aria-pressed="true"], #modal [data-fr][aria-checked="true"]').count(), 'exams or classes picked by the double click').toBe(0);
  // The exams are still there and one click on one of them does what it says.
  const bc = page.locator('#modal [data-fr="ap"][data-k="calcbc"][aria-pressed]');
  await bc.click();
  await expect.soft(bc, 'a single click after the wait did nothing').toHaveAttribute('aria-pressed', 'true');
});

test('1.18c a click the browser counts as the second of a double click never sets off a big choice, however late it comes', async ({ page }) => {
  await openQuiet(page);
  // Changed on purpose on December 24, 2026, with the cut list (6): this used "Give me a blank schedule" in the box "How do you want to start?", which is gone. "Which masters?" is a box of big choices that is still here.
  // The credit box, which "I am new to Tech" opens now, is held the same way. tests/paths/cuts.spec.js has that.
  const prog = () => page.evaluate(() => window.__t.plan().prog || 'bme'), before = await prog();
  await page.evaluate(() => window.__t.ACT.masters());
  await expect(page.locator('#modal')).toContainText('Which masters?');
  // Well past the half second, so the cover is off. Only the click count is left to stop it.
  await page.waitForTimeout(900);
  const click = n => page.evaluate(d => document.querySelector('#modal .pick3 button').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: d })), n);
  await click(2);
  expect.soft(await prog(), 'the plan that is open after a click counted as number 2').toBe(before);
  await expect.soft(page.locator('#modal')).toContainText('Which masters?');
  // A plain click does what the button says.
  await click(1);
  await expect.poll(prog, { message: 'the plan that is open after a plain click on a masters' }).not.toBe(before);
});

test('1.22d the C rule on a minor card is a link to the catalog\'s rules for minors, on every kind of minor card', async ({ page }) => {
  await openQuiet(page);
  const plain = await page.evaluate(() => (Plan.minorList.find(d => !d.groups && !d.track) || {}).key);
  if (!plain) stop('every minor on the list has its own classes now, so the plain card cannot be checked');
  for (const key of ['aiml', plain]) {
    await card(page, { side: 'minor', minor: key }, `the minor card (${key})`);
    const link = page.locator('#side a[href="https://catalog.gatech.edu/academics/minors/"]');
    await expect.soft(link, key).toHaveText('A minor needs a letter grade and a C or better in every class.');
  }
  await card(page, { side: 'minor', minor: 'premed' }, 'the pre-med card');
  await expect.soft(page.locator('#side a[href="https://catalog.gatech.edu/academics/minors/"]')).toHaveCount(0);
});

test('2.3b the Capstone card says what the chart says about BMED 3110', async ({ page }) => {
  await openQuiet(page);
  expect(await classCard(page, 'BMED 4602/4723'), 'the card has to say the chart puts BMED 3110 before Capstone or in the same semester').toMatch(/chart[^.\n]*BMED 3110[^.\n]*(before|same semester)/i);
});

test('2.5 the source line gives each source its own date', async ({ page }) => {
  await openQuiet(page);
  const said = await card(page, { side: 'help' }, 'How it works');
  expect.soft(said, "the chart's own date").toMatch(/April 2, 2026/);
  expect.soft(said, 'the old date, which was wrong for the chart').not.toMatch(/updated November 1, 2026/);
});

test('2.8a the CS 1301/1371 card shows both averages', async ({ page }) => {
  await openQuiet(page);
  const said = await classCard(page, 'CS 1301/1371');
  // CS 1371 is 2.92 and CS 1301 is 3.23 over all semesters on Course Critique, read December 19, 2026 and again December 24, when they were the same. After a new read, change the numbers here.
  expect.soft(said, 'CS 1371').toMatch(/2\.92/);
  expect.soft(said, 'CS 1301').toMatch(/3\.23/);
});

test('2.8b the average GPA and the time note say where they come from and when', async ({ page }) => {
  await openQuiet(page);
  const said = await classCard(page, 'BMED 2110');
  if (!/average GPA/i.test(said)) stop('the BMED 2110 card shows no average GPA');
  // Since December 25, 2026 neither is on the card itself. The owner: "i already know this was made by the sab", "i can just assume its recent". Both are what a resting
  // mouse gets, on the GPA ring and on a bullet from the guide, and classCard() reads those too. The audit's item 8 of Part 2 asked for them on the card.
  expect.soft(said, 'when Course Critique was read').toMatch(/read (Dec|January|Jan)[a-z]* \d+, 20\d\d/i);
  // Until December 24, 2026 this looked for "guides, 2018 to 2023". The owner, who chairs the board, said that day that its only guides are 2024-2025 and 2026-2027,
  // and nobody could produce a 2023 one. The notes were rewritten from the 2026-2027 guide, so this now looks for that guide by name.
  expect.soft(said, 'which guide the note about the class is from').toMatch(/From the bmedSAB Course Guide 2026-2027\./);
  expect.soft(said, 'the guides nobody could produce').not.toMatch(/2018 to 2023/);
});

test('2.8c "Runs every fall and spring" only when it ran in all of them', async ({ page }) => {
  await openQuiet(page);
  // Classes the list saw in most falls and springs but not all.
  const some = await page.evaluate(() => typeof BME_LIST === 'undefined' ? null : Object.entries(BME_LIST.c).filter(([, l]) => l.w && l.f && l.s && l.f + l.s >= 7 && (l.f < BME_LIST.falls || l.s < BME_LIST.springs)).map(([c]) => c).slice(0, 6));
  if (!some) stop('the class list (BME_LIST) was not found');
  if (!some.length) stop('every class in the list ran in every fall and spring, so there is nothing to check');
  // Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): a class that ran in every fall and spring says nothing about it now, so a class that missed one must not be quiet either.
  const wrong = [], quiet = [];
  for (const code of some) { const said = await card(page, { side: 'offer', open: code }, `the card of ${code}`); if (/runs every fall and spring/i.test(said)) wrong.push(code); if (!/Runs most falls and springs, \d of the last|Runs some semesters/.test(said)) quiet.push(code); }
  expect(wrong, 'classes that missed a fall or a spring and say every').toEqual([]);
  expect(quiet, 'classes that missed a fall or a spring and say nothing about it').toEqual([]);
});

// Changed on purpose on December 25, 2026. The audit's point was that the words and the colors agree at the edge. The owner moved the cut points that day: "3.2 and below
// is red, 3.2 to 3.7 is yellow, 3.7 and up is green". So the words are "or lower" and "or higher" now, and a class at exactly 3.20 or 3.70 is colored to match.
test('2.8d How it works says 3.2 or lower and 3.7 or higher, and a class at the edge is colored to match', async ({ page }) => {
  await openQuiet(page);
  const said = await card(page, { side: 'help' }, 'How it works');
  if (!/3\.2/.test(said)) stop('How it works does not give the cut off any more');
  expect(said).toMatch(/Hardest, a 3\.2 average GPA or lower/);
  expect(said).toMatch(/Easiest, 3\.7 or higher/);
  expect(said).not.toMatch(/3\.05|3\.4 or higher/);
  const edge = await page.evaluate(() => Object.keys(Plan.LIST.c).filter(c => Plan.gpa(c) === 3.2 || Plan.gpa(c) === 3.7).map(c => [Plan.gpa(c), Plan.tier(c)]));
  if (!edge.length) stop('no class averages exactly 3.20 or 3.70 today, so the edges are not tried');
  for (const [g, t] of edge) expect(t, `a class at ${g}`).toBe(g === 3.2 ? 1 : 3);
});

// ---------- the rest of Part 2, written with the fixes
test('2.6d the credit screen says what AP World History gives in the catalog\'s words, with the link to the AP table', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.ACT.fresh());
  await expect(page.locator('#modal')).toContainText('What do you already have credit for?');
  const press = sel => page.evaluate(s => document.querySelector(s).click(), sel);
  for (const k of ['world', 'afam', 'chem']) { await press(`#modal [data-fr="ap"][data-k="${k}"]`); await press(`#modal [data-fr="score"][data-k="${k}"][data-v="5"]`); }
  const table = page.locator('#modal a[href="https://catalog.gatech.edu/academics/undergraduate/credit-tests-scores/advanced-placement-exams/"]');
  await expect.soft(table).toHaveText(['AP World History gives HTS 1XXX, which may count as a social science.', 'AP African American Studies gives HTS 1XXX, which may count as a social science.']);
  const said = flat(await words(page, '#modal'));
  expect.soft(said).toContain('Counts as CHEM 1310.');
  expect.soft(said, 'both now fill a social science spot').not.toContain('It does not fill a spot in the BME degree');
});

test('2.3c the sentence on the Capstone card is a link to BME\'s charts, and no other class has it', async ({ page }) => {
  await openQuiet(page);
  await classCard(page, 'BMED 4602/4723');
  const link = page.locator('#side a[href="https://bme.gatech.edu/current-students-faculty/undergrad-resources/prerequisite-charts"]');
  await expect.soft(link).toHaveText(/^BME.s chart puts BMED 3110 before Capstone or in the same semester\.$/);
  await classCard(page, 'BMED 3110');
  await expect.soft(link).toHaveCount(0);
});

// Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): the count is a bullet with no period, and "Runs every fall and spring." is no longer said, since it is true of every required class.
test('2.8h a class that missed a fall or a spring gives the count, and one that ran in all of them says nothing about it', async ({ page }) => {
  await openQuiet(page);
  const [some, all] = await page.evaluate(() => { const E = Object.entries(BME_LIST.c).filter(([, l]) => l.w), F = BME_LIST.falls, S = BME_LIST.springs; return [E.find(([, l]) => l.f >= 3 && l.s >= 4 && (l.f < F || l.s < S)), E.find(([, l]) => l.f === F && l.s === S)].map(x => x && [x[0], x[1].f, x[1].s]); });
  if (!some || !all) stop('the class list has no class of one of the two kinds any more');
  expect.soft(await card(page, { side: 'offer', open: some[0] }, `the card of ${some[0]}`)).toContain(`Runs most falls and springs, ${some[1]} of the last 4 falls and ${some[2]} of the last 5 springs`);
  expect.soft(await card(page, { side: 'offer', open: all[0] }, `the card of ${all[0]}`)).not.toMatch(/every fall and spring|falls and springs|only lately|some semesters/i);
});

test('2.8g the average on a class card names Course Critique and the day it was read, and CS 1301/1371 gives both classes', async ({ page }) => {
  await openQuiet(page);
  // Until December 24, 2026 this was one sentence, "The average GPA is 3.11 on Course Critique, read December 19, 2026." That day the ring became the last three fall and
  // spring semesters, so the sentence now says which semesters the ring is, gives the average over all semesters, and carries the day both were read.
  // Changed on purpose on December 25, 2026, when every class was read off Course Critique again. The day moved. A semester's average is now weighted by class size, the
  // way the site weights it, so CS 1371 is 3.13 lately and CS 1301 is 3.31. And a section with no grades is left out, where the site counts it as a zero: MATH 2551 is 3.12
  // over all semesters, its page says 3.11, and the sentence says so.
  expect.soft(await classCard(page, 'MATH 2551')).toContain("Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025. Over all semesters it is 3.12. Both are on Course Critique, read December 25, 2026. Course Critique's own page says 3.11, because it counts 8 sections with no grades as zeros.");
  expect.soft(await classCard(page, 'CS 1301/1371')).toContain('Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025. That is 3.13 in CS 1371 and 3.31 in CS 1301. Over all semesters it is 2.92 in CS 1371 and 3.23 in CS 1301. Both are on Course Critique, read December 25, 2026.');
  // Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): the note is three bullets and the guide is named when the mouse rests on one. The two sentences above are what the GPA ring says to a resting mouse.
  const note = await classCard(page, 'BMED 2110');
  for (const bullet of ['Homework and a quiz every week', 'Two midterms, a final and a project', 'The homework is long, so start early and work with classmates', 'From the bmedSAB Course Guide 2026-2027.']) expect.soft(note, bullet).toContain(bullet);
  // Changed on purpose on December 24, 2026, with the cut list (25): the note under Tiers no longer gives the two cut points. They are said once, under How it works.
  // Changed on purpose on December 25, 2026: nothing is marked older since every class was read off Course Critique, so the note stops at the day.
  const tiers = await card(page, { side: 'tiers' }, 'the Tiers card');
  expect.soft(tiers).toContain('The averages come from every section on Course Critique, read December 25, 2026.');
  expect.soft(tiers).not.toMatch(/[Oo]lder|2014/);
  expect.soft(await card(page, { side: 'help' }, 'How it works')).toMatch(/Hardest, a 3\.2 average GPA or lower[\s\S]*Easiest, 3\.7 or higher/);
});

for (const [day, on] of [['2027-01-05T12:00:00-05:00', true], ['2027-01-11T16:58:00-05:00', true], ['2027-01-11T17:02:00-05:00', false]]) {
  test(`1.29 the math limit note is ${on ? 'there' : 'gone'} at ${day.slice(0, 16)} Eastern`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(day));
    // One semester done, credit for calculus, and Calc 3 with Diff Eq next. That is 8 hours of core math in Spring 2027.
    await openWithPlan(page, { start: 2026, now: 2, sem: { 'MATH 1551': 0, 'MATH 1552': 0, 'MATH 1553': 1, 'MATH 2551': 2, 'MATH 2552': 2 } });
    const said = await card(page, { side: 'next' }, 'the "What to take next" card');
    if (!/Spring 2027/.test(said) || !/MATH 2552/.test(said)) stop('the "What to take next" card does not show Spring 2027 with both math classes');
    if (on) expect(said, 'the note about the 4 hour limit on core math').toMatch(/4 hour limit on core math/i);
    else expect(said, 'the note should have removed itself').not.toMatch(/4 hour limit on core math/i);
  });
}

test('1.29b the math note links to the School of Mathematics, and is only there for a spring 2027 with more than 4 hours of core math', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  const note = page.locator('#side a[href="https://math.gatech.edu/undergraduate/permits-and-waitlists"]');
  // Calc 3 and Diff Eq together in Spring 2027, 8 hours.
  await openWithPlan(page, { start: 2026, now: 2, sem: { 'MATH 1551': 0, 'MATH 1552': 0, 'MATH 1553': 1, 'MATH 2551': 2, 'MATH 2552': 2 } });
  await card(page, { side: 'next' }, 'the "What to take next" card');
  await expect.soft(note).toHaveText(/^Math.s 4 hour limit on core math classes lifts at 5 PM on January 11\.$/);
  expect.soft((await status(page)).text, 'a note is never a problem').toMatch(/all set/i);
  // One 4 hour math class is within the limit.
  await openWithPlan(page, { start: 2026, now: 2, sem: { 'MATH 1551': 0, 'MATH 1552': 0, 'MATH 1553': 1, 'MATH 2551': 2, 'MATH 2552': 3 } });
  await card(page, { side: 'next' }, 'the "What to take next" card');
  await expect.soft(note).toHaveCount(0);
  // The same two classes in a fall. The limit on this page is about Spring 2027.
  await openWithPlan(page, { start: 2026, now: 1, sem: { 'MATH 2551': 1, 'MATH 2552': 1 } });
  await card(page, { side: 'next' }, 'the "What to take next" card');
  await expect.soft(note).toHaveCount(0);
});

// ---------- Part 1 item 48, written with the fix. The audit has no test of its own for it.
test('1.48 a deleted plan is gone from the browser once Undo is off the screen, and Undo brings it back before that', async ({ page }) => {
  await openWithPlan(page, { grades: { 'MATH 1551': { c: 'MATH 1551', p: [['B', 2]] } } });
  const store = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  // A second plan with a grade and a move of its own.
  await page.evaluate(() => window.__t.ACT.dup());
  await page.evaluate(() => { window.__t.plan().grades['CHEM 1211K'] = { c: 'CHEM 1211K', p: [['D', 4]] }; window.__t.move('APPH 1040', 5); });
  const id = (await store()).cur;
  expect.soft((await store()).plans.map(x => x.name)).toEqual(['My plan', 'My plan copy']);
  await page.evaluate(() => window.__t.ACT.delplan());
  await expect(page.locator('#toast')).toContainText('My plan copy was deleted.');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  expect.soft((await store()).cur, 'Undo opens the plan again').toBe(id);
  expect.soft((await store()).plans.find(x => x.id === id).p.sem['APPH 1040']).toBe(5);
  // Deleted again, and this time Undo is left alone.
  await page.evaluate(() => window.__t.ACT.delplan());
  await page.waitForTimeout(8800);
  const kept = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY);
  expect.soft(kept, 'the id of the deleted plan').not.toContain(id);
  expect.soft(kept, 'its grade').not.toContain('"D"');
  expect.soft(JSON.parse(kept).plans.map(x => x.name)).toEqual(['My plan']);
  // The plan that was kept is whole.
  await page.reload();
  await openApp(page);
  expect.soft(await page.evaluate(() => [window.__t.plan().grades['MATH 1551'].p[0][0], window.__t.plan().sem['APPH 1040']])).toEqual(['B', 2]);
});

test('1.48b a plan an older version only marked as deleted is taken out when the site opens', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(key => { const p = JSON.parse(JSON.stringify(window.__t.plan())), q = JSON.parse(JSON.stringify(p)); q.grades = { 'MATH 1552': { c: 'MATH 1552', p: [['F', 4]] } };
    localStorage.setItem(key, JSON.stringify({ cur: 'main', plans: [{ id: 'main', name: 'My plan', p, at: 5 }, { id: 'oldgone', name: 'Deleted long ago', p: q, at: 6, del: true }] })); }, SAVE_KEY);
  await page.reload();
  await openApp(page);
  const kept = await page.evaluate(key => localStorage.getItem(key), SAVE_KEY);
  expect.soft(kept).not.toMatch(/oldgone|Deleted long ago|MATH 1552":\{"c"/);
  expect.soft(JSON.parse(kept).plans.map(x => x.id)).toEqual(['main']);
});

// ---------- Part 1 item 58, Safari. He said yes to the words and the moment on December 23, 2026.
const SAFARI_SAYS = 'This plan lives only in this browser. Safari can erase it after 7 days away. A file keeps it.';
const UA = {
  'Safari on a Mac': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  'Safari on an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  'Chrome on an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  'Firefox on an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
  'Edge on a Mac': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
};

test.describe('in Safari on a Mac', () => {
  test.use({ userAgent: UA['Safari on a Mac'] });

  test('1.58 the first change brings the Safari message, with the move\'s own message read out, it stays until it is answered, and then it is never said again', async ({ page }) => {
    await openQuiet(page);
    const box = page.locator('#toast');
    await expect(box, 'nothing is said before the student changes anything').toBeHidden();
    await page.evaluate(() => window.__t.move('APPH 1040', 3));
    // The message that belongs to the move is read out, so it is not lost. That leaves the box free, and the Safari message comes at once. It used to wait its turn.
    // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
    await expect(box).toHaveText(new RegExp('^' + SAFARI_SAYS.replace(/\./g, '\\.')), { timeout: 8000 });
    await expect(box.getByRole('button', { name: 'Save to a file' })).toBeVisible();
    // Another change does not answer it, so it is still there.
    await page.evaluate(() => window.__t.move('APPH 1040', 4));
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 4.');
    await expect(box).toContainText(SAFARI_SAYS, { timeout: 8000 });
    await box.getByRole('button', { name: 'Ok' }).click();
    await expect(box).toBeHidden();
    // Answered. Not again in this visit, and not in the next one.
    await page.evaluate(() => window.__t.move('APPH 1040', 3));
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
    await expect(box).toBeHidden({ timeout: 8000 });
    await page.reload();
    await openApp(page);
    await page.evaluate(() => window.__t.move('APPH 1040', 5));
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 5.');
    await expect(box).toBeHidden({ timeout: 8000 });
    await page.waitForTimeout(600);
    await expect(box).toBeHidden();
  });

  test('1.58b Save to a file on the Safari message saves the plan, and that answers it too', async ({ page }) => {
    await openQuiet(page);
    const box = page.locator('#toast');
    await page.evaluate(() => window.__t.move('APPH 1040', 3));
    await expect(box).toContainText(SAFARI_SAYS, { timeout: 8000 });
    const [file] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', { name: 'Save to a file' }).click()]);
    expect.soft(JSON.parse(fs.readFileSync(await file.path(), 'utf8')).plan.sem['APPH 1040']).toBe(3);
    await expect(box).toContainText('Saved as');
    expect.soft(await page.evaluate(() => localStorage.getItem('bme3d-safari')), 'the browser remembers it was answered').toBe('1');
  });

  test('1.58c a site added to the home screen is left alone by Safari, so nothing is said', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await openQuiet(page);
    await page.evaluate(() => window.__t.move('APPH 1040', 3));
    // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
    await expect(page.locator('#toast')).toBeHidden({ timeout: 8000 });
    await page.waitForTimeout(600);
    await expect(page.locator('#toast')).toBeHidden();
  });
});

for (const [name, says] of [['Safari on an iPhone', true], ['Chrome on an iPhone', false], ['Firefox on an iPhone', false], ['Edge on a Mac', false]]) test.describe(name, () => {
  test.use({ userAgent: UA[name] });
  test(`1.58d ${name} ${says ? 'gets' : 'never gets'} the Safari message`, async ({ page }) => {
    await openQuiet(page);
    const box = page.locator('#toast');
    await page.evaluate(() => window.__t.move('APPH 1040', 3));
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
    if (says) return void await expect(box).toContainText(SAFARI_SAYS, { timeout: 8000 });
    await expect(box).toBeHidden({ timeout: 8000 });
    await page.waitForTimeout(600);
    await expect(box).toBeHidden();
  });
});

// ---------- Part 3 item 1, the way in for a current student. His pick B, two small screens. He saw it drawn and said yes on December 23, 2026.
test('3.1 "I already go to Tech" also asks how many semesters are finished', async ({ page }) => {
  await step('the page did not open', () => openApp(page));
  const b = page.getByRole('button', { name: /I already go/i }).first();
  await step('there is no "I already go to Tech" button on the first screen', () => b.click({ timeout: 5000 }));
  await page.waitForTimeout(700);
  const said = await words(page, '#modal, #side, #tour');
  expect(said, 'after the click the page only opens the file picker').toMatch(/semesters? (have you |you have )?(finished|done|completed)|(which|what|current) semester|(finished|done) (how many )?semesters?|what I have finished/i); // Changed on purpose on December 24, 2026, with the cut list (17): the small line "Pick how many semesters you have done" is gone, and the button "Tell it what I have finished" is what says it now
  // His pick is two small screens, so the number is picked on the second one. The audit's test looked for it on the first.
  await page.getByRole('button', { name: /Tell it what I have finished/ }).click();
  const box = page.locator('#modal, #side, #tour');
  const fields = await box.locator('select:visible, input[type=radio]:visible, input[type=number]:visible').count(), buttons = await box.locator('button:visible').filter({ hasText: /^\s*[1-7]\b/ }).count();
  expect(fields + buttons, 'something to pick a number with').toBeGreaterThan(0);
});

test('3.1b the two small screens are as he saw them, Back goes back, and only "Upload my transcript" opens the file picker', async ({ page }) => {
  await openApp(page);
  const card = page.locator('#tour');
  let picker = 0;
  page.on('filechooser', () => { picker++; });
  await expect(card.getByRole('button', { name: 'I already go to Tech' })).toContainText('Upload your transcript, or tell it what you have finished');
  await card.getByRole('button', { name: 'I already go to Tech' }).click();
  await expect(card.getByRole('heading', { name: 'I already go to Tech' })).toBeVisible();
  // Changed on purpose on December 24, 2026, with the cut list (17): the line under the title and the small line under the second button are gone.
  await expect(card).not.toContainText('Your past semesters fill in');
  await expect(card.getByRole('button', { name: 'Upload my transcript' })).toContainText('It is read on this device and never uploaded');
  await expect(card.getByRole('button', { name: 'Tell it what I have finished' })).toHaveText('Tell it what I have finished');
  await page.waitForTimeout(300);
  expect.soft(picker, 'the file picker opened before anything was chosen').toBe(0);
  await card.getByRole('button', { name: 'Tell it what I have finished' }).click();
  await expect(card.getByRole('heading', { name: 'Tell it what I have finished' })).toBeVisible();
  await expect(card.getByLabel('First fall at Tech')).toHaveValue('2026');
  await expect(card.getByLabel('Semesters finished')).toHaveValue('1');
  await card.getByRole('button', { name: 'Back' }).click();
  await expect(card.getByRole('heading', { name: 'I already go to Tech' })).toBeVisible();
  await card.getByRole('button', { name: 'Back' }).click();
  await expect(card.getByRole('heading', { name: 'Plan your four years of BME' })).toBeVisible();
  // Nothing was chosen, so nothing is saved and the plan is untouched.
  expect.soft(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY)).toBeNull();
  await card.getByRole('button', { name: 'I already go to Tech' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), card.getByRole('button', { name: 'Upload my transcript' }).click()]);
  expect.soft(chooser).toBeTruthy();
});

test('3.1c "Show my plan" on January 5 checks off the first fall, opens Spring 2027 and says what it assumed', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openApp(page);
  const card = page.locator('#tour');
  await card.getByRole('button', { name: 'I already go to Tech' }).click();
  await card.getByRole('button', { name: 'Tell it what I have finished' }).click();
  // A student who started last fall and has one semester behind them is what it starts on.
  await expect(card.getByLabel('First fall at Tech')).toHaveValue('2026');
  await expect(card.getByLabel('Semesters finished')).toHaveValue('1');
  await card.getByRole('button', { name: 'Show my plan' }).click();
  await expect(page.locator('#toast')).toHaveText(/^This assumes Georgia Tech.s standard classes so far\. Move any that differ\./);
  await expect(card).toBeHidden();
  await expect(page.locator('#side')).toContainText('What to take next');
  await expect(page.locator('#side')).toContainText('Spring 2027');
  const p = await page.evaluate(() => { const q = window.__t.plan(), cs = window.__t.m().cs; return { start: q.start, now: q.now, live: q.live, first: cs.filter(c => c.t === 1).every(c => c.done), later: cs.filter(c => c.t >= 2).some(c => c.done), names: [Plan.termName(q, 1), Plan.termName(q, 2)] }; });
  expect.soft(p).toEqual({ start: 2026, now: 2, live: false, first: true, later: false, names: ['Fall 2026', 'Spring 2027'] });
  expect.soft((await status(page)).text).toMatch(/all set/i);
  // It is saved, and a reload opens the same plan without the first screen.
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();
  await page.reload();
  await openApp(page);
  await expect(card).toBeHidden();
  expect.soft(await page.evaluate(() => [window.__t.plan().start, window.__t.plan().now])).toEqual([2026, 2]);
});

test('3.1d a student who started in fall 2025 and has three semesters behind them gets those three checked off', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openApp(page);
  const card = page.locator('#tour');
  await card.getByRole('button', { name: 'I already go to Tech' }).click();
  await card.getByRole('button', { name: 'Tell it what I have finished' }).click();
  await card.getByLabel('First fall at Tech').selectOption('2025');
  await card.getByLabel('Semesters finished').selectOption('3');
  // The page redraws itself when the window changes size. What was picked has to stay picked.
  await page.setViewportSize({ width: 1180, height: 760 });
  await page.waitForTimeout(400);
  await expect(card.getByLabel('First fall at Tech')).toHaveValue('2025');
  await expect(card.getByLabel('Semesters finished')).toHaveValue('3');
  await card.getByRole('button', { name: 'Show my plan' }).click();
  await expect(page.locator('#side')).toContainText('Spring 2027');
  expect.soft(await page.evaluate(() => { const q = window.__t.plan(), cs = window.__t.m().cs; return [q.start, q.now, cs.filter(c => c.t >= 1 && c.t <= 3 && c.t % 1 === 0).every(c => c.done), cs.filter(c => c.t >= 4).some(c => c.done)]; })).toEqual([2025, 4, true, false]);
});

// ---------- Part 3 item 3, the registration line. His pick B, the top of "What to take next". He saw it drawn and said yes on December 23, 2026.
// The audit's own test read the whole page of an untouched plan. His pick puts the line on the "What to take next" card, so these open that card
// for a student with one semester behind them, whose next semester is Spring 2027.
const REG = {
  runs: 'Spring registration runs January 4 to 15.',
  ticket: 'Your time ticket says when you can start. It goes by hours earned.',
  emails: 'Waitlist emails start January 8. You get 12 hours to take the seat.',
  cleared: 'Waitlists are cleared. Open seats are first come, first served.',
  pay: 'Payment is due January 19 at 4 PM.',
};
// What the block says at one moment: the time is set, the card is drawn again and its lines are read.
async function regAt(page, when) {
  await page.clock.setFixedTime(new Date(when));
  await page.evaluate(() => { window.__t.go({ side: null, sel: null, focus: null }); window.__t.go({ side: 'next' }); });
  await expect(page.locator('#side')).toContainText('What to take next');
  return page.evaluate(() => [...document.querySelectorAll('#side .reg p')].map(e => e.textContent));
}
const regSays = keys => keys.map(k => REG[k]);

test('3.3 the registration line on January 3, 8, 14, 16 and 20', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-03T12:00:00-05:00'));
  await openWithPlan(page, { start: 2026, now: 2 });
  for (const [when, keys] of [
    ['2027-01-03T12:00:00-05:00', ['runs', 'ticket', 'emails']],
    ['2027-01-08T12:00:00-05:00', ['runs', 'ticket', 'emails']],
    ['2027-01-14T12:00:00-05:00', ['runs', 'cleared', 'pay']],
    ['2027-01-16T12:00:00-05:00', ['pay']],
    ['2027-01-20T12:00:00-05:00', []],
  ]) expect.soft(await regAt(page, when), `at noon Eastern on ${when.slice(0, 10)}`).toEqual(regSays(keys));
  // On January 20 nothing of the block is left on the card, and the card itself is as it was.
  await expect(page.locator('#side .reg')).toHaveCount(0);
  expect.soft(await words(page, '#side')).toMatch(/Spring 2027, \d+ hrs\./);
  expect.soft((await status(page)).text, 'the line is a note, never a problem').toMatch(/all set/i);
});

test('3.3b each sentence of the registration line leaves at its own minute', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openWithPlan(page, { start: 2026, now: 2 });
  for (const [when, keys] of [
    ['2027-01-08T23:59:00-05:00', ['runs', 'ticket', 'emails']],
    ['2027-01-09T00:00:00-05:00', ['runs', 'emails']],
    ['2027-01-13T17:29:00-05:00', ['runs', 'emails']],
    ['2027-01-13T17:30:00-05:00', ['runs']],
    ['2027-01-13T23:59:00-05:00', ['runs']],
    ['2027-01-14T00:00:00-05:00', ['runs', 'pay']],
    ['2027-01-14T08:59:00-05:00', ['runs', 'pay']],
    ['2027-01-14T09:00:00-05:00', ['runs', 'cleared', 'pay']],
    ['2027-01-15T23:59:00-05:00', ['runs', 'cleared', 'pay']],
    ['2027-01-16T00:00:00-05:00', ['pay']],
    ['2027-01-19T15:59:00-05:00', ['pay']],
    ['2027-01-19T16:00:00-05:00', []],
  ]) expect.soft(await regAt(page, when), `at ${when.slice(0, 16)} Eastern`).toEqual(regSays(keys));
});

test.describe('on a computer set to California time', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('3.3c the registration line still goes by Eastern time', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
    await openWithPlan(page, { start: 2026, now: 2 });
    expect.soft(await page.evaluate(() => new Date().getHours()), 'the test browser really is three hours behind').toBe(9);
    // 5:29 PM in Atlanta is 2:29 PM in California, and 9 AM in Atlanta is 6 AM there.
    expect.soft(await regAt(page, '2027-01-13T17:29:00-05:00')).toEqual(regSays(['runs', 'emails']));
    expect.soft(await regAt(page, '2027-01-13T17:30:00-05:00')).toEqual(regSays(['runs']));
    expect.soft(await regAt(page, '2027-01-14T09:00:00-05:00')).toEqual(regSays(['runs', 'cleared', 'pay']));
    // 11:59 PM on January 15 in Atlanta is still 8:59 PM in California, and one minute later the line is down to the payment date.
    expect.soft(await regAt(page, '2027-01-15T23:59:00-05:00')).toEqual(regSays(['runs', 'cleared', 'pay']));
    expect.soft(await regAt(page, '2027-01-16T00:00:00-05:00')).toEqual(regSays(['pay']));
  });
});

test('3.3d the registration line links only its key words to the registrar, sits over "Build my week", and is only there for Spring 2027', async ({ page }) => {
  const CAL = 'https://registrar.gatech.edu/current-academic-calendar', TICKETS = 'https://registrar.gatech.edu/registration/time-tickets', WAIT = 'https://registrar.gatech.edu/registration/waitlists';
  const links = () => page.evaluate(() => [...document.querySelectorAll('#side .reg a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]));
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openWithPlan(page, { start: 2026, now: 2 });
  await regAt(page, '2027-01-05T12:00:00-05:00');
  expect.soft(await links()).toEqual([['January 4 to 15', CAL, '_blank', 'noopener'], ['time ticket', TICKETS, '_blank', 'noopener'], ['Waitlist emails', TICKETS, '_blank', 'noopener'], ['12 hours', WAIT, '_blank', 'noopener']]);
  await regAt(page, '2027-01-14T12:00:00-05:00');
  expect.soft(await links()).toEqual([['January 4 to 15', CAL, '_blank', 'noopener'], ['Waitlists are cleared', TICKETS, '_blank', 'noopener'], ['January 19 at 4 PM', CAL, '_blank', 'noopener']]);
  // Where it sits: right under "Spring 2027, 16 hrs." and over the button and the list.
  expect.soft(await page.evaluate(() => { const k = [...document.getElementById('side').children], i = k.findIndex(e => e.classList.contains('reg')); return [k[i - 1] && /Spring 2027, \d+ hrs\./.test(k[i - 1].textContent), k[i + 1] && k[i + 1].textContent]; })).toEqual([true, 'Build my week']);
  // The math note is the last line of the same block while it is up.
  await openWithPlan(page, { start: 2026, now: 2, sem: { 'MATH 1551': 0, 'MATH 1552': 0, 'MATH 1553': 1, 'MATH 2551': 2, 'MATH 2552': 2 } });
  const said = await regAt(page, '2027-01-05T12:00:00-05:00');
  expect.soft(said.slice(0, 3)).toEqual(regSays(['runs', 'ticket', 'emails']));
  expect.soft(said[3]).toMatch(/^Math.s 4 hour limit on core math classes lifts at 5 PM on January 11\.$/);
  expect.soft(said.length).toBe(4);
  // A student whose next semester is a fall gets no line, on the same day.
  await openWithPlan(page, { start: 2027, now: 1 });
  expect.soft(await regAt(page, '2027-01-05T12:00:00-05:00')).toEqual([]);
  expect.soft(await words(page, '#side')).toMatch(/Fall 2027/);
  await openWithPlan(page, { start: 2025, now: 3 });
  expect.soft(await regAt(page, '2027-01-05T12:00:00-05:00')).toEqual([]);
  expect.soft(await words(page, '#side')).not.toMatch(/registration|time ticket|Waitlist|Payment is due/i);
});

// ---------- Part 3 item 12, spring against fall. His pick C, the screen right after an upload. He picked it from pictures on December 23, 2026.
// Spring registration ran before fall grades came out, so a student can be registered for a class whose prerequisite they did not pass.
const SPRING_SAYS = {
  bmed: 'You are registered for BMED 2110. It needs MATH 1552, and your transcript shows an F in Fall 2026.',
  math: 'You are registered for MATH 2551. It needs MATH 1552, and your transcript shows an F in Fall 2026.',
  r14: 'A required class with an F has to be taken again.',
  r17: 'A class dropped by January 15 does not show on your record.',
  r12: '12 hours or more is full time. You are registered for 10 hours.',
  r18: 'After January 15 a dropped class shows as a W. The last day to withdraw is March 23.',
};
// Read a made up transcript at a set moment and hand back the lines of the block on "Your past semesters are in".
async function afterUpload(page, when, text) {
  await page.clock.setFixedTime(new Date(when));
  await openQuiet(page);
  // A second student in the same test starts from an empty browser, like the first.
  if (await page.evaluate(key => !!localStorage.getItem(key), SAVE_KEY)) { await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bme3d-tour', '1'); }); await openApp(page); }
  await giveTranscript(page, text);
  await page.locator('#modal').getByRole('button', { name: /^Build my panels/ }).click();
  await expect(page.locator('#modal')).toContainText('Your past semesters are in');
  return page.evaluate(() => [...document.querySelectorAll('#modal .reg p')].map(e => e.textContent));
}

test('3.12 on January 5, right after the upload, the screen names each registered class that needs the failed one, with the facts under them once', async ({ page }) => {
  const RULE5 = 'https://catalog.gatech.edu/rules/5/', DROPS = 'https://registrar.gatech.edu/registration/withdrawal-and-dropping-courses';
  const said = await afterUpload(page, '2027-01-05T12:00:00-05:00', FAILED_THEN_REGISTERED);
  // MATH 2551 4, BMED 2110 3 and BMED 3600 3 are what the transcript shows for spring, so 10 hours. The MATH 1552 this page plans beside them is not counted.
  expect.soft(said).toEqual([SPRING_SAYS.bmed, SPRING_SAYS.math, SPRING_SAYS.r14, SPRING_SAYS.r17, SPRING_SAYS.r12]);
  expect.soft(await page.evaluate(() => [...document.querySelectorAll('#modal .reg a')].map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel]))).toEqual([['has to be taken again', RULE5, '_blank', 'noopener'], ['does not show on your record', DROPS, '_blank', 'noopener'], ['12 hours or more is full time', DROPS, '_blank', 'noopener']]);
  // It states facts. It never tells the student to drop anything.
  expect.soft(said.join(' ')).not.toMatch(/you should|you must|you need to|drop it|drop this|take it this summer|withdraw from it/i);
  // It sits between the hours line and the two choices, and the choices still work.
  expect.soft(await page.evaluate(() => { const k = [...document.querySelector('#modal .sheet').children], i = k.findIndex(e => e.classList.contains('reg')); return [k[i - 1].textContent, k[i + 1].className]; })).toEqual(['You have 99 hours left. How do you want to plan them?', 'pick3']);
  await page.locator('#modal').getByRole('button', { name: 'Decide later' }).click();
  await expect(page.locator('#modal')).toBeHidden();
  // The class card goes on saying it after the screen is gone.
  expect.soft(await classCard(page, 'MATH 2551')).toContain('It needs MATH 1552, and your transcript shows an F in Fall 2026.');
});

test('3.12b each fact under it is only there while it is true: before January 4, after January 15 and after March 23', async ({ page }) => {
  // Before registration opens nothing can be dropped yet, so the line about January 15 waits.
  expect.soft(await afterUpload(page, '2027-01-03T12:00:00-05:00', FAILED_THEN_REGISTERED)).toEqual([SPRING_SAYS.bmed, SPRING_SAYS.math, SPRING_SAYS.r14, SPRING_SAYS.r12]);
  expect.soft(await afterUpload(page, '2027-01-15T23:59:00-05:00', FAILED_THEN_REGISTERED)).toEqual([SPRING_SAYS.bmed, SPRING_SAYS.math, SPRING_SAYS.r14, SPRING_SAYS.r17, SPRING_SAYS.r12]);
  // From January 16 spring is under way, so the classes are being taken and a drop shows as a W.
  const taking = c => `You are taking ${c} now. It needs MATH 1552, and your transcript shows an F in Fall 2026.`;
  expect.soft(await afterUpload(page, '2027-01-16T00:00:00-05:00', FAILED_THEN_REGISTERED)).toEqual([taking('BMED 2110'), taking('MATH 2551'), SPRING_SAYS.r14, SPRING_SAYS.r12, SPRING_SAYS.r18]);
  expect.soft(await page.evaluate(() => [...document.querySelectorAll('#modal .reg a')].map(a => [a.textContent, a.getAttribute('href')]).pop())).toEqual(['shows as a W', 'https://registrar.gatech.edu/registration/withdrawal-and-dropping-courses']);
  expect.soft(await afterUpload(page, '2027-03-23T23:59:00-04:00', FAILED_THEN_REGISTERED)).toEqual([taking('BMED 2110'), taking('MATH 2551'), SPRING_SAYS.r14, SPRING_SAYS.r12, SPRING_SAYS.r18]);
  expect.soft(await afterUpload(page, '2027-03-24T00:00:00-04:00', FAILED_THEN_REGISTERED)).toEqual([taking('BMED 2110'), taking('MATH 2551'), SPRING_SAYS.r14, SPRING_SAYS.r12]);
});

test('3.12c the block is only there when it is true, and each line only for the student it is true for', async ({ page }) => {
  // Nothing failed: the screen is as it always was.
  expect.soft(await afterUpload(page, '2027-01-05T12:00:00-05:00', SOPHOMORE)).toEqual([]);
  await expect(page.locator('#modal .reg')).toHaveCount(0);
  await expect(page.locator('#modal')).toContainText('How do you want to plan them?');
  // A W is not an F, so nothing is said about taking a class again.
  const withdrew = FAILED_THEN_REGISTERED.replace(/(MATH 1552[^\n]*?)\bF\b/, '$1W');
  expect(withdrew, 'the made up transcript did not change').not.toBe(FAILED_THEN_REGISTERED);
  const w = await afterUpload(page, '2027-01-05T12:00:00-05:00', withdrew);
  expect.soft(w.slice(0, 2).join(' ')).toMatch(/You are registered for BMED 2110\. It needs MATH 1552, and your transcript shows (a W|you withdrew from it) in Fall 2026\..*You are registered for MATH 2551\./);
  expect.soft(w.slice(2)).toEqual([SPRING_SAYS.r17, SPRING_SAYS.r12]);
  // Registered for 16 hours: without either one of the two classes the student is still at 12 or more, so full time is not brought up.
  const full = transcript({
    terms: [
      ['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A'], ['POL 1101', 3, 'B']]],
      ['S', 2026, [['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['APPH 1040', 2, 'A']]],
      ['F', 2026, [['MATH 1552', 4, 'F'], ['PSYC 1101', 3, 'B'], ['CHEM 1315', 3, 'B']]],
    ],
    now: ['S', 2027, [['MATH 2551', 4], ['BMED 2110', 3], ['BMED 3600', 3], ['ECON 2100', 3], ['HTS 2100', 3]]],
  });
  expect.soft(await afterUpload(page, '2027-01-05T12:00:00-05:00', full)).toEqual([SPRING_SAYS.bmed, SPRING_SAYS.math, SPRING_SAYS.r14, SPRING_SAYS.r17]);
});

test('1.16 search finds classes that are not in the plan', async ({ page }) => {
  await openQuiet(page);
  const missed = [];
  for (const [typed, want] of [['machine learning', /machine learning/i], ['orgo', /CHEM (1315|231[12])/], ['biology', /BIOS \d{4}/], ['psychology', /PSYC \d{4}/], ['CS 1371', /CS 1371|1301\/1371/], ['chem 1212', /CHEM 1212/]]) {
    await step('the search box was not found', () => page.locator('header input[type=search]').first().fill(typed, { timeout: 5000 }));
    await page.waitForTimeout(200);
    const said = await words(page, '#res');
    if (!said) stop('the list under the search box was not found');
    if (!want.test(said)) missed.push(`"${typed}" gives "${flat(said).slice(0, 60)}"`);
  }
  expect(missed).toEqual([]);
});

// Item 16, the rest of it. A class that is not in the plan says so in the list, and choosing it opens its own page. A class in the plan opens its card as before.
// Changed on purpose on December 25, 2026, with the cut list (29): choosing it used to bring the message "PSYC 1101, General Psychology, is not in your plan yet." with "Add it",
// which opened the Build card on the box that adds a class, filled in. The message and that jump are gone. The class's own page opens, the one Classes uses.
test('1.16b a class that is not in the plan says so in the list, and choosing it opens its own page', async ({ page }) => {
  await openQuiet(page);
  const box = page.locator('header input[type=search]').first();
  await box.fill('psychology');
  const rows = page.locator('#res li');
  await expect(rows.first()).toContainText('PSYC 1101');
  await expect(rows.first()).toContainText('not in your plan');
  await expect(rows.first()).toContainText('General Psychology');
  // A class that is in the plan still shows its semester and opens its card.
  await box.fill('CS 1371');
  await expect(rows.first()).toContainText('CS 1301/1371');
  await expect(rows.first()).not.toContainText('not in your plan');
  await box.press('Enter');
  await expect(page.locator('#side h2').first()).toHaveText('CS 1301/1371');
  // Choosing one that is not in the plan changes nothing by itself. Its own page opens, with its name and hours, and no message comes with it.
  const before = await page.evaluate(() => window.__t.m().cs.length);
  await box.fill('psychology');
  await box.press('Enter');
  await expect(page.locator('#side h2').first()).toHaveText('PSYC 1101');
  await expect(page.locator('#side .sub')).toHaveText('General Psychology. 3 hrs.');
  await expect(page.locator('#toast')).toBeHidden();
  expect.soft(await page.evaluate(() => window.__t.m().cs.length), 'nothing is added until a button on the page is pressed').toBe(before);
  // It is on the social science list and the plan has an open social science spot, so the page offers that spot. The student picks.
  await page.locator('#side').getByRole('button', { name: 'Add as social science' }).click();
  expect.soft(await page.evaluate(() => window.__t.m().cs.filter(c => c.code === 'PSYC 1101').map(c => [c.title, c.hrs, Plan.kindOf(c)]))).toEqual([['General Psychology', 3, 'soc']]);
  // Now it is in the plan, so the search says where.
  await box.fill('psyc 1101');
  await expect(rows.first()).toContainText('PSYC 1101');
  await expect(rows.first()).not.toContainText('not in your plan');
});

test('1.16c the search understands a few words students say, skips AP placeholders, and still says when nothing matches', async ({ page }) => {
  await openQuiet(page);
  const box = page.locator('header input[type=search]').first(), list = page.locator('#res');
  for (const [typed, want] of [['orgo', 'CHEM 1315'], ['calc', 'MATH 1551'], ['diff eq', 'MATH 2552'], ['4699', 'BMED 4699'], ['ece 2026', 'ECE 2026']]) { await box.fill(typed); await expect(list, `"${typed}"`).toContainText(want); }
  // "HTS 1XXX" and the like are names for AP credit, not classes to sign up for.
  await box.fill('hts');
  await expect(list.locator('li').first()).toBeVisible();
  expect.soft(await list.innerText()).not.toMatch(/\dXX|1XXX|2XXX/);
  await box.fill('zzzz');
  await expect(list).toHaveText('No class by that name');
  // BMED 4699 is on none of the elective lists, so its page offers it as an extra class and nothing else.
  // Changed on purpose on December 25, 2026, with the cut list (29): this went through "Add it" and read the box on Build, which started on "Extra".
  await box.fill('4699');
  await box.press('Enter');
  await expect(page.locator('#side h2').first()).toHaveText('BMED 4699');
  await expect(page.locator('#side [data-put], #side [data-bput]')).toHaveText(['Add as an extra']);
  // Escape still clears the box and closes the list.
  await box.fill('bmed');
  await box.press('Escape');
  await expect(list).toBeHidden();
});

test("1.3 no card says Heavy and about what Georgia Tech's own plans look like", async ({ page }) => {
  // Calc 3, Diff Eq, Physics 2, Statics and BMED 2110 at once. Georgia Tech's plan spreads these five over two semesters.
  const five = ['MATH 2551', 'MATH 2552', 'PHYS 2212', 'COE 2001', 'BMED 2110'];
  await openQuiet(page);
  const away = await page.evaluate(ids => window.__t.m().cs.filter(c => c.t === 3 && !ids.includes(c.id)).map(c => c.id), five);
  await openWithPlan(page, { sem: { ...Object.fromEntries(five.map(id => [id, 3])), ...Object.fromEntries(away.map(id => [id, 4])) } });
  const said = await card(page, { side: null, focus: 3 }, 'the card of semester 3');
  if (!/semester 3/i.test(said) || !/\b(heavy|normal|light)\b/i.test(said)) stop('the card of semester 3 does not say how heavy it is');
  expect(/\bheavy\b/i.test(said) && /own plans look like/i.test(said), `the card says "${flat(said).slice(-90)}"`).toBe(false);
});

test("1.3b How it works says the heavy scale is the site's own estimate", async ({ page }) => {
  await openQuiet(page);
  expect(await card(page, { side: 'help' }, 'How it works'), 'nothing says who decided what heavy means').toMatch(/heavy[^\n]*estimate|estimate[^\n]*heavy/i);
});

test('1.17 the card of a failed class leads to the second try', async ({ page }) => {
  await openWithPlan(page, { ...FAILED });
  const said = await classCard(page, 'hfail', 'MATH 1551');
  if (!/did not pass/i.test(said)) stop('the card of the failed try did not open');
  expect.soft(said, 'that another college cannot count for it').toMatch(/another college cannot count/i);
  expect.soft(said, 'that a required class has to be taken again').toMatch(/has to be taken again/i);
  const link = page.locator('#side').locator('button, a').filter({ hasText: /again|second try|next try|semester 2|MATH 1551/i }).first();
  expect(await link.count(), `no way to the second try. The card says only "${flat(said).slice(-60)}"`).toBeGreaterThan(0);
  await link.click();
  await expect(page.locator('#side'), 'the link does not open the second try').toContainText(/semester 2/i, { timeout: 5000 });
  await expect(page.locator('#side')).not.toContainText(/this attempt did not pass/i);
});

test('1.20 the tab has the right name and the leftover tag is gone', async ({ page }) => {
  await step('the page did not open', () => openApp(page));
  // Both are checked, so one run shows everything that is left.
  expect.soft(await page.title(), 'the name on the tab').toBe('BME course planner');
  expect.soft(await page.evaluate(() => [...document.querySelectorAll('meta[name]')].map(m => m.name).filter(n => n.startsWith('claude'))), 'leftover tags').toEqual([]);
});

for (const [name, width, height] of [['a small laptop or half a screen', 1024, 768], ['a laptop', 1360, 820], ['a phone', 390, 844]]) {
  test(`1.21 the message after building does not cover the card's title on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openQuiet(page);
    await openQuestions(page);
    await build(page);
    await page.waitForTimeout(700);
    const title = page.locator('#side h2').first();
    await step('no card opened after building', () => expect(title).toBeVisible({ timeout: 5000 }));
    const hidden = await title.evaluate(h => {
      const r = document.createRange(); r.selectNodeContents(h);
      const b = r.getBoundingClientRect(), side = document.querySelector('#side'), covered = [];
      for (const f of [.02, .25, .5, .75, .98]) {
        const top = document.elementFromPoint(b.left + b.width * f, b.top + b.height / 2);
        if (!top || !side.contains(top)) covered.push(top ? top.closest('[id]')?.id || top.tagName : 'off the screen');
      }
      return covered;
    });
    expect(hidden, `what sits on top of "${await title.innerText()}"`).toEqual([]);
  });
}

// Item 17, the rest of it: the way back, the facts that go with each kind of past try, and where the links lead.
test('1.17b the second try points back to the failed one, and a withdrawn class has its own facts', async ({ page }) => {
  const RULE5 = 'https://catalog.gatech.edu/rules/5/', TRANSFER = 'https://registrar.gatech.edu/transfer-credit';
  const links = () => page.evaluate(() => [...document.querySelectorAll('#side a')].map(a => [a.textContent, a.getAttribute('href'), a.target]));
  await openWithPlan(page, { ...FAILED });
  // The failed try: the sentence with the link, then the two facts with theirs.
  const failed = await classCard(page, 'hfail', 'MATH 1551');
  expect.soft(failed).toContain('You take it again in semester 2, Spring 2027.');
  expect.soft(failed).toContain('Another college cannot count for a class you took here, unless you got a W.');
  expect.soft(failed).toContain('A required class with an F has to be taken again.');
  expect.soft(await links()).toEqual([['Another college cannot count', TRANSFER, '_blank'], ['has to be taken again', RULE5, '_blank']]);
  // On to the second try, and its card has the way back.
  await page.locator('#side').getByRole('button', { name: 'semester 2, Spring 2027' }).click();
  await expect(page.locator('#side h2').first()).toHaveText('MATH 1551');
  await expect(page.locator('#side')).toContainText('You did not pass it in semester 1, Fall 2026.');
  await page.locator('#side').getByRole('button', { name: 'semester 1, Fall 2026' }).click();
  await expect(page.locator('#side')).toContainText('This attempt did not pass.');
  // A U from a pass or fail class is not an F, so the sentence about an F is left out.
  await openWithPlan(page, { now: 2, sem: { 'MATH 1551': 2 }, hist: [{ id: 'hfail', code: 'MATH 1551', title: 'Differential Calculus', hrs: 2, t: 1, why: 'F', g: 'U' }] });
  const marked = await classCard(page, 'hfail', 'MATH 1551');
  expect.soft(marked).toContain('This attempt did not pass.');
  expect.soft(marked).not.toMatch(/has to be taken again/);
  expect.soft(await links()).toEqual([['Another college cannot count', TRANSFER, '_blank']]);
  // A withdrawn class: no F sentence, and the fact about the GPA.
  await openWithPlan(page, { now: 2, sem: { 'MATH 1551': 2 }, hist: [{ id: 'hw', code: 'MATH 1551', title: 'Differential Calculus', hrs: 2, t: 1, why: 'W', g: 'W' }] });
  const w = await classCard(page, 'hw', 'MATH 1551');
  expect.soft(w).toContain('You withdrew from this one.');
  expect.soft(w).toContain('You take it again in semester 2, Spring 2027.');
  expect.soft(w).toContain('A W is not counted in your GPA.');
  expect.soft(w).not.toMatch(/has to be taken again/);
  expect.soft(await links()).toEqual([['Another college cannot count', TRANSFER, '_blank'], ['is not counted in your GPA', RULE5, '_blank']]);
  await page.locator('#side').getByRole('button', { name: 'semester 2, Spring 2027' }).click();
  await expect(page.locator('#side')).toContainText('You withdrew from it in semester 1, Fall 2026.');
  // A class with no past try has no such line.
  expect.soft(await classCard(page, 'BMED 2110')).not.toMatch(/did not pass it in|withdrew from it in|also took it in|no grade yet from/);
});

// Item 57: How it works names the two keys, and they do what it says.
test('1.57 How it works says "Press / to find a class, then a number to move it.", and both keys work', async ({ page }) => {
  await openQuiet(page);
  expect(await card(page, { side: 'help' }, 'How it works')).toContain('Press / to find a class, then a number to move it.');
  await page.evaluate(() => window.__t.go({ side: null }));
  await page.keyboard.press('/');
  await expect(page.locator('header input[type=search]').first()).toBeFocused();
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await expect(page.locator('#side h2').first()).toHaveText('APPH 1040');
  const from = await page.evaluate(() => window.__t.m().by['APPH 1040'].t);
  await page.keyboard.press(from === 3 ? '4' : '3');
  expect(await page.evaluate(() => window.__t.m().by['APPH 1040'].t)).toBe(from === 3 ? 4 : 3);
});

// Item 21, the rest of it: any message, not only the one after a build, and a wide window is left as it was.
test('1.21b in a narrow window the message box sits beside an open card, and in a wide one it stays in the middle', async ({ page }) => {
  const boxes = () => page.evaluate(() => { const t = document.getElementById('toast').getBoundingClientRect(), s = document.getElementById('side').getBoundingClientRect(); return { toast: [Math.round(t.left), Math.round(t.right)], side: Math.round(s.left), mid: Math.round((t.left + t.right) / 2), w: innerWidth }; });
  await page.setViewportSize({ width: 1024, height: 768 });
  await openQuiet(page);
  // Changed on purpose on December 25, 2026, with the cut list (32): this moved APPH 1040 three times to bring the message box up. A move is read out and not shown now,
  // so the box is brought up by a move the site refuses, MATH 1552 into semester 1. Where the box sits is what this test holds, and that is as it was.
  await page.evaluate(() => { window.__t.go({ sel: 'BMED 2110' }); window.__t.move('MATH 1552', 1); });
  await expect(page.locator('#toast')).toBeVisible();
  await expect(page.locator('#side')).toBeVisible();
  let b = await boxes();
  expect(b.toast[1], 'the message box runs under the card').toBeLessThanOrEqual(b.side);
  expect(b.toast[0], 'the message box runs off the left edge').toBeGreaterThanOrEqual(0);
  // With no card open the message is in the middle of the window, as before.
  await page.evaluate(() => window.__t.go({ sel: null, side: null }));
  await page.evaluate(() => window.__t.move('MATH 1552', 1));
  await expect(page.locator('#toast')).toBeVisible();
  b = await boxes();
  expect(Math.abs(b.mid - b.w / 2), 'the message box is off center with no card open').toBeLessThanOrEqual(2);
  // A wide window has room for both, so nothing moves there.
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.evaluate(() => { window.__t.go({ sel: 'BMED 2110' }); window.__t.move('MATH 1552', 1); });
  await expect(page.locator('#toast')).toBeVisible();
  b = await boxes();
  expect(Math.abs(b.mid - b.w / 2), 'the message box moved in a wide window').toBeLessThanOrEqual(2);
  expect(b.toast[1]).toBeLessThanOrEqual(b.side);
});

// ---------- Three of the small calls from 4-your-call.png. He agreed to them on December 23, 2026, and they were built on December 24.
test.describe('on a phone', () => {
  // 430 wide is still a phone to the page, and it has the search box, which is one of the ways a class gets picked.
  test.use({ viewport: { width: 430, height: 900 }, hasTouch: true, isMobile: true });

  test('small call 1: a picked class brings its own semester to the front, even from the whole plan', async ({ page }) => {
    await openQuiet(page);
    const view = () => page.evaluate(() => [window.__t.ui.focus, window.__t.ui.sel]);
    // Put the view on the whole plan, which is where the name of a picked class was too small to read.
    await page.evaluate(() => window.__t.go({ focus: null, sel: null, side: null }));
    expect(await view()).toEqual([null, null]);
    const t = await page.evaluate(() => window.__t.m().by['BMED 2110'].t);
    await page.locator('header input[type=search]').first().fill('BMED 2110');
    await page.keyboard.press('Enter');
    await expect(page.locator('#side h2').first()).toHaveText('BMED 2110');
    expect(await view(), 'the semester of the picked class is in front').toEqual([t, 'BMED 2110']);
    // Closing the card leaves that semester in front, with the row that steps through semesters.
    await page.locator('#side').getByRole('button', { name: 'Close' }).first().click();
    expect(await view()).toEqual([t, null]);
    await expect(page.locator('#side').getByRole('button', { name: 'Previous semester' })).toBeVisible();
    // Picking a class in another semester moves the front to that one, as before.
    const t2 = await page.evaluate(() => window.__t.m().by['BMED 4000'].t);
    await page.locator('header input[type=search]').first().fill('BMED 4000');
    await page.keyboard.press('Enter');
    expect(await view()).toEqual([t2, 'BMED 4000']);
  });

  test('small call 6: the row under a semester says Close, and Close puts the semester back', async ({ page }) => {
    await openQuiet(page);
    await page.evaluate(() => window.__t.go({ focus: 2, sel: null, side: null }));
    const row = page.locator('#side .row').first();
    await expect(row.getByRole('button')).toHaveText(['Previous', 'Next', 'Close']);
    await expect(page.locator('#side')).not.toContainText('Put it back');
    await row.getByRole('button', { name: 'Close' }).click();
    expect(await page.evaluate(() => window.__t.ui.focus)).toBeNull();
  });
});

// Changed on purpose on December 24, 2026, with the cut list (5 and 6): small call 3 was about the list in the box "How do you want to start?", which did not offer "I already go to Georgia Tech" a second time.
// The box is gone, and so is the button in Set up that opened it. What is left of the call: nothing after "I am new to Tech" offers the upload again, and Set up still has it.
test('small call 3: after "I am new to Tech" nothing offers the transcript upload again, and Set up still does', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'I am new to Tech' }).click();
  const box = page.locator('#modal');
  await expect(box).toContainText('What do you already have credit for?');
  await expect(box.getByRole('button', { name: /transcript|I already go/i })).toHaveCount(0);
  await box.getByRole('button', { name: 'Cancel' }).click();
  // Set up is for someone who already has a plan open, so the upload is still there.
  await page.evaluate(() => window.__t.go({ side: 'setup' }));
  await expect(page.locator('#side').getByRole('button', { name: 'Upload transcript' })).toBeVisible();
});

test('1.28 a fall or spring under 12 hours says what full time is', async ({ page }) => {
  await openWithPlan(page, { sem: { 'Social Science 2': 7, 'Breadth Elective 1': 7 } });
  const hours = (await semesters(page))[5].hours;
  if (hours >= 12) stop(`semester 5 has ${hours} hours, so this plan has nothing under 12`);
  const said = (await card(page, { side: 'check' }, 'the hours card')) + '\n' + (await card(page, { side: null, focus: 5 }, 'the card of semester 5'));
  expect(said, `semester 5 has ${hours} hours`).toMatch(/12 hours or more is full time/i);
});

// Item 28, the rest of it: the link, the exact words, and a semester at 12 or more says nothing about full time.
test('1.28b the line about a semester under 12 hours links to the registrar and gives that semester its own number', async ({ page }) => {
  await openWithPlan(page, { sem: { 'Social Science 2': 7, 'Breadth Elective 1': 7 } });
  const hours = (await semesters(page))[5].hours;
  expect(hours, 'the made up plan has a semester under 12').toBeLessThan(12);
  const said = await card(page, { side: 'check' }, 'the hours card');
  await unfold(page);
  const line = page.locator('#side p.s').filter({ hasText: 'Semester 5' }).first();
  await expect(line).toContainText(`12 hours or more is full time. This semester has ${hours}.`);
  await expect(line.getByRole('link', { name: '12 hours or more is full time' })).toHaveAttribute('href', 'https://registrar.gatech.edu/registration/withdrawal-and-dropping-courses');
  expect.soft(said + (await words(page, '#side'))).not.toMatch(/less than full time/);
  // The standard plan has no fall or spring under 12, so the words are nowhere on its hours card.
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bme3d-tour', '1'); });
  await openApp(page);
  expect(Object.entries(await semesters(page)).filter(([t]) => +t >= 1 && +t % 1 === 0).every(([, x]) => x.hours >= 12), 'the standard plan has a semester under 12').toBe(true);
  const std = await card(page, { side: 'check' }, 'the hours card');
  await unfold(page);
  expect.soft(std + (await words(page, '#side'))).not.toMatch(/12 hours or more is full time/);
});

test('1.5 the card and the list agree when BMED 2110 waits a semester', async ({ page }) => {
  await openQuiet(page);
  const said = await classCard(page, 'BMED 2110');
  const fine = said.split('\n').find(l => /still finish/i.test(l) && /semester 4/i.test(l));
  const late = (await spot(page, 4, 'Semester 4')).filter(s => /too late/i.test(s.text)).map(s => s.text);
  expect(fine && late.length ? [fine, ...late] : [], 'two answers about the same move').toEqual([]);
});

// Item 5, the rest of it. Idea C from interface-ideas-to-pick.png, his yes on December 24, 2026: a third answer on the bottom row.
test('1.5b a semester that works if other classes move says how many, in amber, and pressing it offers that move', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.go({ sel: 'BMED 2110' }));
  const box = t => page.locator(`#rail button[data-t="${t}"]`);
  // Too early is still red, a free semester is still green, and one the plan cannot stretch to is still too late.
  await expect(box(2)).toHaveClass(/\bno\b/);
  await expect(box(2)).toHaveAttribute('title', 'too early');
  await expect(box(2.5)).toHaveClass(/\bok\b/);
  await expect(box(6)).toHaveClass(/\bno\b/);
  await expect(box(6)).toHaveAttribute('title', 'too late');
  // Semester 4 is the one the card talks about.
  await expect(box(4)).toHaveClass(/\bmv\b/);
  await expect(box(4)).toHaveAttribute('title', 'In this plan, 2 classes move');
  await expect(box(4)).toHaveAccessibleName(/^Semester 4, .*\d+ hours, In this plan, 2 classes move$/);
  // The amber is the one the page already has, not a new color.
  expect.soft(await page.evaluate(() => { const b = document.querySelector('#rail button[data-t="4"]'), probe = document.createElement('i'); probe.style.color = 'var(--warn)'; document.body.appendChild(probe); const want = getComputedStyle(probe).color; probe.remove(); return [getComputedStyle(b).borderTopColor === want, getComputedStyle(b).borderTopColor !== getComputedStyle(document.querySelector('#rail button[data-t="6"]')).borderTopColor]; })).toEqual([true, true]);
  // Pressing it does not move anything yet. It says why and offers the move with the classes that go along.
  const before = await page.evaluate(() => [window.__t.plan().end, window.__t.m().by['BMED 2110'].t]);
  await box(4).click();
  await expect(page.locator('#toast')).toContainText('BMED 2250 needs BMED 2110 first. With BMED 2110 in semester 4, BMED 2250 and BMED 2310 move later.');
  expect.soft(await page.evaluate(() => window.__t.m().by['BMED 2110'].t)).toBe(before[1]);
  await page.locator('#toast').getByRole('button', { name: 'Move it and 2 others' }).click();
  const after = await page.evaluate(() => { const m = window.__t.m(); return { end: window.__t.plan().end, at: m.by['BMED 2110'].t, red: m.red.n }; });
  expect.soft(after.at).toBe(4);
  expect.soft(after.end, 'the plan ends when it did').toBe(before[0]);
  expect.soft((await status(page)).text).toMatch(/all set/i);
  expect.soft(await page.evaluate(() => { const m = window.__t.m(); return [m.by['BMED 2250'].t, m.by['BMED 2310'].t]; }), 'the two it named are the two that moved').toEqual([5, 6]);
  // One class along is said as one, and three or more as the first and how many more.
  await page.evaluate(() => { localStorage.clear(); });
  await openQuiet(page);
  await page.evaluate(() => window.__t.go({ sel: 'ENGL 1101' }));
  await expect(box(2)).toHaveAttribute('title', 'In this plan, 1 class moves');
  await box(2).click();
  await expect(page.locator('#toast')).toContainText('ENGL 1102 needs ENGL 1101 first. With ENGL 1101 in semester 2, ENGL 1102 moves later.');
  await expect(page.locator('#toast').getByRole('button', { name: 'Move it and 1 other', exact: true })).toBeVisible();
});

test('1.5c while a class is dragged, the panel it could go in if others move is amber and says how many', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.scene.open(1));
  await page.waitForTimeout(900);
  const from = await page.evaluate(() => window.__t.scene.screen('BMED 2110'));
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(from[0] + 12, from[1] - 8, { steps: 3 });
  await page.waitForTimeout(500);
  // The left edge of each header, where its ground color shows: amber for semester 4 and 5, red for 2 (too early) and 6 (too late).
  const ground = t => page.evaluate(async t => { const url = window.__t.scene.headPic(t); if (!url) return null; const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(8, Math.round(img.height * .75), 1, 1).data; return [d[0], d[1], d[2]]; }, t);
  expect.soft(await ground(4), 'semester 4').toEqual([0xb8, 0x5c, 0x00]);
  expect.soft(await ground(5), 'semester 5').toEqual([0xb8, 0x5c, 0x00]);
  expect.soft(await ground(6), 'semester 6').toEqual([0xb3, 0x20, 0x2d]);
  expect.soft(await ground(2), 'semester 2').toEqual([0xb3, 0x20, 0x2d]);
  // The header's second line names the classes that move. It used to say "before BMED 2250", which read as the two moving before it.
  expect.soft(await page.evaluate(() => { const d = window.__t.m().view3.drop; return [d[4].v, Object.keys(d[4].shift || {}).length, d[4].also, d[6].v, !!d[6].shift, d[6].also]; })).toEqual(['late', 2, 'BMED 2250 and BMED 2310', 'late', false, null]);
  // Let go where it started, so nothing moves.
  await page.mouse.move(from[0], from[1], { steps: 3 });
  await page.mouse.up();
  expect.soft(await page.evaluate(() => window.__t.m().by['BMED 2110'].t)).toBe(3);
});

// His yes on December 24, 2026 to rewording the last line of "What to take next" the way the sections row was.
test('the line under "What to take next" says where the open seats are and no longer tells the student to check', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openWithPlan(page, { start: 2026, now: 2 });
  await page.evaluate(() => window.__t.go({ side: 'next', sel: null, focus: null }));
  const line = page.locator('#side p.s').filter({ hasText: 'Times were saved' });
  await expect(line).toHaveText(/^Times were saved \w+ \d+, \d{4}\. OSCAR has the open seats as they are today\.$/);
  await expect(line.getByRole('link', { name: 'OSCAR', exact: true })).toHaveAttribute('href', 'https://oscar.gatech.edu/');
  await expect(page.locator('#side')).not.toContainText(/Check OSCAR/i);
});

// The notes about what a class is like. The owner gave the board's two guides on December 24, 2026: "these are the only two that exist", "use this information to help you".
test('a class the board\'s guide covers has a note that names the guide, and a class it does not cover has none', async ({ page }) => {
  await openQuiet(page);
  const about = async id => { const said = await classCard(page, id); return said; };
  for (const id of ['BMED 2110', 'BMED 3110', 'BMED 3610', 'BMED 4000']) expect.soft(await about(id), id).toMatch(/From the bmedSAB Course Guide 2026-2027\./);
  // How much time a class takes is the board's Time rating in the rings now, so the note no longer opens with this site's own reading of it.
  for (const id of ['BMED 2110', 'BMED 3110', 'BMED 3610']) expect.soft(await about(id), id).not.toMatch(/Takes a lot of time\.|Steady work\.|Light work\./);
  // The guide says the opposite of what the old note said here, so the words have to be the guide's.
  // Changed on purpose on December 25, 2026 (About this class as short bullets, at the owner's word): this is a bullet of its own now, so it starts with a capital.
  expect.soft(await about('BMED 3110')).toContain('Little work outside lab if the lab time is used well');
  expect.soft(await about('BMED 3110')).not.toContain('spill outside the lab time');
  // In neither guide: no note, and nothing credited to the board.
  for (const id of ['CHEM 1211K', 'PHYS 2211', 'ECE 3741', 'MATH 1551', 'ENGL 1101']) expect.soft(await about(id), id).not.toMatch(/Course Guide|Advisory Board|Lecture plus a weekly lab/);
});

// The GPA ring. The owner, December 24, 2026: "it would be better if it was an average of GPAs for the class from the three most recent non summer semesters", the all time
// average kept "in the message that says it is all pulled from course critique", and "it has to be somewhat explicitly said". He picked label A, Recent GPA, and kept the tier color on all time.
test('the ring is the last three fall and spring semesters and says Recent GPA, and the tier color still goes by all semesters', async ({ page }) => {
  await openQuiet(page);
  await page.evaluate(() => window.__t.go({ sel: 'BMED 3100' }));
  const side = page.locator('#side'), ring = side.locator('.prof .pr').first();
  // BMED 3100 is 3.02 over all semesters and 3.42 over Fall 2024, Spring 2025 and Fall 2025.
  await expect(ring).toHaveText('3.42Recent GPA');
  await expect(ring).toHaveAccessibleName('Recent GPA 3.42');
  expect(await ring.locator('circle.a').evaluate(c => { const [on, all] = c.getAttribute('stroke-dasharray').split(' ').map(Number); return on / all; }), 'the ring is drawn as far round as 3.42 of 4').toBeCloseTo(3.42 / 4, 2);
  // The bar beside the name is still the hardest tier, red, for 3.02 over all semesters.
  await expect(side.locator('h2 .td')).toHaveAttribute('title', 'Hardest tier, 3.02 average GPA');
  await expect(side.locator('h2 .td')).toHaveClass(/\bt1\b/);
  expect(await page.evaluate(() => [Plan.tier('BMED 3100'), window.__t.m().tiers['BMED 3100']])).toEqual([1, 1]);
  const said = await classCard(page, 'BMED 3100');
  expect(said).toContain('Recent GPA is the average of Fall 2024, Spring 2025 and Fall 2025. Over all semesters it is 3.02. Both are on Course Critique, read December 25, 2026.');
  // The Tiers card and its list still show the average over all semesters.
  expect(await card(page, { side: 'tiers' }, 'the Tiers card')).toMatch(/BMED 3100\s*3\.02/);
  // How it works says once whose the three scores are, now that the card does not.
  expect(await card(page, { side: 'help' }, 'How it works')).toContain('Time, Complexity and Useful on a class card are student ratings from 1 to 5, by bmedSAB, December 2026.');
  expect(await classCard(page, 'BMED 3100')).not.toMatch(/student ratings|Hard ideas/);
});

// ---------- Part 1 item 7: a D and the 2.0 averages. The first three are the audit's own tests. They were red until the fix.
// A D is a pass in every required class, so the screen that shows what was read no longer says "Some classes need a C in the one before them". What a D in a math class
// does bear on is BME's 2.0 average across the five math classes, and that is what the screen says, with the link to the catalog.
test('1.7a a D in MATH 1551 is a pass, and no line says the next class needs a C', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, firstFall('D'));
  const said = await words(page, '#modal');
  if (!/MATH 1551/.test(said) && !/1551/.test(await page.locator('#modal').textContent())) stop('MATH 1551 is not on the screen that shows what was read');
  expect.soft(said, 'no required class needs a C in MATH 1551').not.toMatch(/needs? a C in the one before/i);
  expect.soft(said, 'a D is a pass').not.toMatch(/MATH 1551, did not pass/i);
  // Written with the fix: the one true thing about that D, in the words of the facts sheet (row 21), linked to the catalog.
  const line = page.locator('#modal p.s', { hasText: 'is a D' });
  await expect(line).toHaveText('MATH 1551 is a D. BME asks for a 2.0 average across MATH 1551, 1552, 1553, 2551 and 2552.');
  await expect(line.locator('a')).toHaveAttribute('href', 'https://catalog.gatech.edu/programs/biomedical-engineering-bs/#requirementstext');
  expect.soft(said).not.toMatch(/advisor|I do not check grades/i);
});

test('1.7a a D in a class that is not one of the five math classes gets no line at all', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, firstFall('B', { 'CHEM 1211K': 'D' }));
  // The full list is folded, so read every word of the screen, shown or not.
  const said = await words(page, '#modal') + '\n' + await page.locator('#modal').textContent();
  if (!/CHEM 1211K/.test(said)) stop('CHEM 1211K is not on the screen that shows what was read');
  expect(said, 'a blanket line about a D').not.toMatch(/is a D|are Ds|needs? a C|advisor|did not pass/i);
});

test('1.7b the GPA card shows the average across the core math classes', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, firstFall('D'));
  const box = page.locator('#modal').getByLabel(/grades/i).first();
  if (await box.count()) await box.check();
  await acceptTranscript(page);
  if (!(await page.evaluate(() => Object.keys(window.__t.plan().grades || {}).length))) stop('the plan has no grades, so there is no average to show');
  const said = await card(page, { side: 'gpa' }, 'the GPA card');
  // Two hours of D and two hours of B make 2.00.
  expect(said, 'the BMED average is there, but no math average').toMatch(new RegExp(`2\\.00[^\\n]{0,60}\\bmath\\b|\\bmath\\b[^\\n]{0,60}2\\.00`, 'i'));
  // Written with the fix: each average sits beside its rule, in the words of the facts sheet (rows 20 and 21), and each rule is a link to the catalog.
  const lines = page.locator('#side p.s', { hasText: 'BME asks for a 2.0 average' });
  await expect(lines).toHaveText(['4.00 in your required BMED classes. BME asks for a 2.0 average in its required BMED classes.', '2.00 in core math. BME asks for a 2.0 average across MATH 1551, 1552, 1553, 2551 and 2552.']);
  for (const n of [0, 1]) await expect(lines.nth(n).locator('a')).toHaveAttribute('href', 'https://catalog.gatech.edu/programs/biomedical-engineering-bs/#requirementstext');
  // The old line counted every class with a BMED code. It is gone from a BME plan.
  expect(said).not.toMatch(/in your BMED classes\./);
});

test('1.7c with a D in MATH 1552, ECE 2026 never shows as ready', async ({ page }) => {
  // A D is a pass, but ECE 2026 wants a C in this one.
  const ready = async grades => {
    await openWithPlan(page, { now: 3, grades });
    await step('the card of an open depth spot did not open', async () => { await page.evaluate(() => window.__t.go({ sel: 'Depth Elective 3', side: null, focus: null })); await expect(page.locator('#side h2').first()).toBeVisible({ timeout: 5000 }); });
    await unfold(page);
    return page.evaluate(() => [...document.querySelectorAll('#side optgroup, #side .idea')].filter(e => e.matches('.idea') || /ready/i.test(e.label) && !/not ready/i.test(e.label)).some(e => /ECE 2026/.test(e.textContent)));
  };
  if (!(await ready({ 'MATH 1552': { c: 'MATH 1552', p: [['A', 4]] } }))) stop('ECE 2026 does not show as ready even with an A, so this proves nothing');
  expect(await ready({ 'MATH 1552': { c: 'MATH 1552', p: [['D', 4]] } }), 'ECE 2026 is in the list of classes you will be ready for').toBe(false);
  // Written with the fix. It is still in the picker, under the classes that need something else first, so a student can see it is there.
  expect(await page.evaluate(() => [...document.querySelectorAll('#side optgroup')].filter(g => /need something else first/i.test(g.label)).some(g => /ECE 2026/.test(g.textContent)))).toBe(true);
  // Its own page gives the reason where the Add button would be, and putting it in from the list of all classes is refused with the same reason.
  await page.evaluate(() => { const p = window.__t.plan(); window.__t.go({ side: 'offer', open: 'ECE 2026', sel: null }); });
  const add = page.locator('#side [data-put]').first();
  if (await add.count()) { await add.click(); await expect(page.locator('#toast')).toContainText('ECE 2026 needs a C in MATH 1552.'); }
  expect(await page.evaluate(() => window.__t.m().cs.some(c => c.code === 'ECE 2026'))).toBe(false);
  // MATH 1552 itself is a finished class, and nothing in the plan is red because of the D.
  expect(await page.evaluate(() => [window.__t.m().cs.find(c => c.code === 'MATH 1552').done, Object.keys(window.__t.m().bad).length])).toEqual([true, 0]);
});

// The same for a minor. CS 1332 wants a C in CS 1331, and CS 2340 wants one in CS 1332. Adding the whole minor leaves both out and says which class and why.
test('1.7d adding a whole minor leaves out the class that wants a C after a D, and says so', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, transcript({ terms: [['F', 2025, [['CS 1371', 3, 'B'], ['MATH 1551', 2, 'B'], ['MATH 1553', 2, 'B'], ['BMED 1000', 1, 'A'], ['ENGL 1101', 3, 'A']]], ['S', 2026, [['CS 1331', 3, 'D'], ['MATH 1552', 4, 'B'], ['ENGL 1102', 3, 'A']]]] }));
  const box = page.locator('#modal').getByLabel(/grades/i).first();
  if (await box.count()) await box.check();
  await acceptTranscript(page);
  if (!(await page.evaluate(() => Object.values(window.__t.plan().grades || {}).some(g => g.c === 'CS 1331')))) stop('the plan did not keep the grade for CS 1331');
  await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'cspe', sel: null }));
  await page.locator('#side [data-act="fill"]').click();
  await expect(page.locator('#toast')).toContainText(/Added 3 classes/);
  await expect(page.locator('#toast')).toContainText('CS 1332 needs a C in CS 1331, so it and 1 after it were left out.');
  expect(await page.evaluate(() => ['CS 1332', 'CS 2340', 'CS 3750'].map(c => window.__t.m().cs.some(x => x.code === c)))).toEqual([false, false, true]);
  // One class at a time is refused the same way, with the class that stands between them named.
  expect(await page.evaluate(() => [Plan.lowSay(window.__t.plan(), 'CS 1332'), Plan.lowSay(window.__t.plan(), 'CS 2340')])).toEqual(['needs a C in CS 1331', 'after CS 1332, which needs a C in CS 1331']);
});

// ---------- Part 1 items 43 to 46: what a transcript holds besides plain classes (built December 25, 2026)
// The rule checks are 1.43 to 1.46 in tests/test-audit.js. These hold the words a student reads.

test('1.43a transfer math is offered as the matching class with a question, and its card links what the School of Mathematics says', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, transcript({ ap: [['MATH 1X51', 3], ['MATH 1X52', 3]], terms: [['F', 2026, [['CHEM 1211K', 4, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]]] }));
  const asked = page.locator('#modal section', { hasText: 'What did these count toward?' });
  await expect(asked).toContainText('These are my best guesses. DegreeWorks has the real answer.');
  for (const [x, c] of [['MATH 1X51', 'MATH 1551'], ['MATH 1X52', 'MATH 1552']]) await expect(asked.locator('li', { hasText: x }).locator('select option:checked')).toHaveText('Required, ' + c);
  expect(await words(page, '#modal'), 'calculus is not listed as still to take').not.toMatch(/Still to take[\s\S]*MATH 155[12]/);
  await acceptTranscript(page);
  const said = await classCard(page, 'MATH 1552', 'MATH 1X52');
  expect(said).toContain('Transfer math. 3 hrs.');
  expect(said).toContain('You already have credit for this.');
  expect(said).toContain('It fills the MATH 1552 spot. Transfer math covers what the Tech class covers, and can be worth fewer hours.');
  await expect(page.locator('#side a', { hasText: 'Transfer math' })).toHaveAttribute('href', 'https://math.gatech.edu/mathematics-course-equivalencies');
  // The School of Mathematics names no Tech class for MATH 1X51, and its card says that in place of the sentence about what it covers.
  const first = await classCard(page, 'MATH 1551', 'MATH 1X51');
  expect(first).toContain('It fills the MATH 1551 spot. The School of Mathematics lists it as transfer math and names no Tech class for it.');
  expect(first).not.toContain('covers what the Tech class covers');
  await expect(page.locator('#side a', { hasText: 'The School of Mathematics' })).toHaveAttribute('href', 'https://math.gatech.edu/mathematics-course-equivalencies');
  // MATH 2551 comes after MATH 1552, and the transfer class stands for it.
  expect(await page.evaluate(() => Object.keys(window.__t.m().bad))).toEqual([]);
});

test('1.44a the card names the class the student took, with its hours: MATH 1554 is 4 hours in the spot of MATH 1553, and CHEM 1310 is not called CHEM 1211K', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, transcript({ terms: [['F', 2026, [['CHEM 1310', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1554', 4, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]]] }));
  await acceptTranscript(page);
  const lin = await classCard(page, 'MATH 1553', 'MATH 1554');
  expect(lin).toContain('Linear Algebra. 4 hrs.');
  expect(lin).not.toContain('Introduction to Linear Algebra');
  expect(lin).toContain('You took it in Fall 2026.');
  expect(lin).toContain('It fills the MATH 1553 spot.');
  expect(lin).not.toContain('Transfer math');
  // What MATH 1553 asks for before it is not said about MATH 1554.
  expect(lin).not.toMatch(/SAT Math|Needs /);
  const chem = await classCard(page, 'CHEM 1211K', 'CHEM 1310');
  expect(chem).toContain('You took it in Fall 2026.');
  expect(chem).toContain('It fills the CHEM 1211K spot.');
  // That fall was 14 hours, the ones on the transcript, and nothing after it is out of order.
  expect(await page.evaluate(() => { const m = window.__t.m(); return [m.cs.filter(c => c.t === 1 && !c.gone).reduce((a, c) => a + c.hrs, 0), Object.keys(m.bad).length]; })).toEqual([14, 0]);
  // A class that was not swapped says nothing about a spot.
  expect(await classCard(page, 'MATH 1551')).not.toContain('It fills');
});

test('1.45a the review asks about research and special topics, and a third research class is offered as breadth', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T12:00:00-05:00'));
  await openQuiet(page);
  await giveTranscript(page, transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['BMED 4699', 3, 'A']]], ['S', 2026, [['MATH 1552', 4, 'B'], ['BMED 4699', 3, 'A'], ['BMED 2699', 3, 'A']]], ['F', 2026, [['ENGL 1102', 3, 'A'], ['BMED 4803', 3, 'A']]]] }));
  const asked = page.locator('#modal section', { hasText: 'What did these count toward?' });
  expect(await asked.locator('li', { hasText: /BMED [24]699/ }).locator('select option:checked').allTextContents()).toEqual(['Depth elective', 'Depth elective', 'Breadth elective']);
  await expect(asked.locator('li', { hasText: 'BMED 4803' }).locator('select option:checked')).toHaveText('Depth elective');
  await acceptTranscript(page);
  expect(await page.evaluate(() => { const m = window.__t.m(); return [m.cs.filter(c => c.id.startsWith('Depth') && Plan.isRes(c.code)).reduce((a, c) => a + c.hrs, 0), Plan.resOver(m.cs).length]; })).toEqual([6, 0]);
});

test('1.45b a plan that already has research in all nine depth hours keeps its classes, the card of the third says so, and research is never offered as depth and breadth both', async ({ page }) => {
  const custom = { 'BMED 4699': { title: '', hrs: 3 }, 'BMED 4699 (2)': { title: '', hrs: 3 }, 'BMED 4699 (3)': { title: '', hrs: 3 } };
  const good = await openWithPlan(page, { sem: { 'Depth Elective 1': 6, 'Depth Elective 2': 7, 'Depth Elective 3': 8 }, pick: { 'Depth Elective 1': 'BMED 4699', 'Depth Elective 2': 'BMED 4699 (2)', 'Depth Elective 3': 'BMED 4699 (3)' }, custom });
  // His answer of December 25, 2026: turn red. The header counts one problem, and the hours card names the class and the rule.
  const now = await status(page);
  expect(isGreen(now, good), GREEN(now)).toBe(false);
  expect(now.text).toBe('1 problem');
  await page.evaluate(() => window.__t.go({ side: 'check', sel: null, focus: null }));
  const box = page.locator('#side div', { has: page.locator('h3', { hasText: 'Research in depth electives' }) }).last();
  await expect(box).toContainText('Research fills 6 of the 9 depth hours at most. This plan has 9.');
  await expect(box.locator('button.k.bad')).toHaveText(/BMED 4699 \(3\).*past 6 hours/);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.id.startsWith('Depth')).map(c => c.code))).toEqual(['BMED 4699', 'BMED 4699 (2)', 'BMED 4699 (3)']);
  const third = await classCard(page, 'Depth Elective 3', 'BMED 4699');
  expect(third).toContain('Research fills 6 of the 9 depth hours at most. This one is past 6.');
  await expect(page.locator('#side a', { hasText: 'Research fills 6 of the 9 depth hours at most' })).toHaveAttribute('href', /^https:\/\/catalog\.gatech\.edu\/programs\/biomedical-engineering-bs\//);
  const first = await classCard(page, 'Depth Elective 1', 'BMED 4699');
  expect(first).not.toContain('This one is past 6.');
  // "Does it count for something else too?" never offers a research class in a depth spot a breadth spot as well.
  expect((await page.locator('#twice option').allTextContents()).filter(t => /Breadth|Depth/.test(t))).toEqual([]);
  // Moved to breadth, it cannot be sent back to depth while the other two hold the 6 hours.
  await page.locator('#cast').selectOption('breadth');
  await expect(page.locator('#side h2').first()).toContainText('BMED 4699');
  await expect(page.locator('#cast option[value=depth]')).toHaveText('Depth elective, research is at 6 hours');
  await expect(page.locator('#cast option[value=depth]')).toBeDisabled();
  expect((await page.locator('#twice option').allTextContents()).filter(t => /Breadth|Depth/.test(t))).toEqual([]);
});

test('1.46a a D and then a B in one class gives no warning about missing hours, and an audited class is listed', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-01T12:00:00-04:00'));
  await openQuiet(page);
  await giveTranscript(page, transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A'], ['MATH 1552', 4, 'D', 'A'], ['ENGL 1101', 3, 'A']]], ['S', 2026, [['MATH 1552', 4, 'B', 'I'], ['ENGL 1102', 3, 'A'], ['BMED 3100', 3, 'V']]]], earned: 16 }));
  const said = await words(page, '#modal');
  expect(said).toContain('I found 16 hours passed at Tech');
  expect(said).not.toMatch(/may have missed something/);
  const kept = page.locator('#modal section', { hasText: 'On your record but not counted' });
  await expect(kept).toContainText('MATH 1552, retook later');
  await expect(kept).toContainText('BMED 3100, audited');
  await acceptTranscript(page);
  // The audit is no class of the plan: BMED 3100 is still to take, and there is no tile for a try at it.
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.code === 'BMED 3100').map(c => [!!c.gone, c.done]))).toEqual([[false, false]]);
});

// ---------- Part 1 item 10: the hours a student asked for (built December 25, 2026)
// The audit's own check, with the words of the fix. With no credit and no minor the first year holds BME's own two 17 hour semesters, so a limit of 16 is passed.
// The message does not say 16 cannot be done, because it can: the audit found eight semesters of exactly 16.
test('1.10 a built plan that goes over the hours asked for says so, and one that does not says nothing of it', async ({ page }) => {
  await openQuiet(page);
  // Changed on purpose on December 26, 2026: 16 was set on the hours slider in the questions before the plan was built. Optimize asks nothing now, and 16 is what it
  // uses until somebody changes it, so the first press is the build at 16.
  await build(page);
  const full = over(await semesters(page), 16);
  if (!full.length) stop('at 16 no semester went over any more, so the sentence was not tried');
  await expect(page.locator('#toast')).toContainText(/^Done\. This plan ends in (Spring|Fall) \d{4}, with 17 hours at most\. You asked for 16\./);
  expect(await words(page, '#toast')).not.toMatch(/cannot|can't|could not/i);
  // Asked for 18, on the sheet behind Change, the same plan is under the limit. Nothing has to move for that, and the message says so.
  await setHours(page, 18);
  await build(page);
  expect(over(await semesters(page), 18)).toEqual([]);
  await expect(page.locator('#toast')).toContainText(/^(Done|Nothing had to move)\. This plan ends in (Spring|Fall) \d{4}, with \d+ hours at most\./);
  await expect(page.locator('#toast')).not.toContainText('You asked for');
});

// 1.51. A minor that leaves the list is marked off in minors.js and never deleted. The page here is given a minors.js with the Engineering and Business minor marked off.
// A student who does not have it is not offered it in the Minors card, and Optimize does not add it. A saved plan that has it opens with it, and its card still opens.
// Changed on purpose on December 26, 2026: the questions before Optimize were the second place a minor was offered. They are gone, and Optimize adds no minor by itself.
test('1.51 a minor that is marked off is not offered, and a saved plan that has it keeps it', async ({ page, baseURL }) => {
  const src = fs.readFileSync(require('path').join(__dirname, '..', '..', 'app', 'minors.js'), 'utf8');
  expect(src.split('"key": "engbus",').length).toBe(2);
  await page.route(baseURL + '/minors.js', route => route.fulfill({ contentType: 'text/javascript', body: src.replace('"key": "engbus",', '"key": "engbus", "off": true,') }));
  const names = () => page.locator('#side .list button').allInnerTexts().then(L => L.join(' | '));
  await openQuiet(page);
  expect(await page.evaluate(() => Plan.minorList.find(x => x.key === 'engbus').off)).toBe(true);
  await page.evaluate(() => window.__t.go({ side: 'minors' })); await settle(page);
  await expect(page.locator('#side')).toContainText('Common in BME');
  expect(await names()).not.toContain('Engineering and Business');
  await page.locator('#opt').click(); await settle(page);
  expect(await page.evaluate(() => window.__t.plan().minors)).toEqual([]);

  // The same page with a plan that was saved while the minor was on the list.
  await openWithPlan(page, { minors: ['engbus'] });
  expect(await page.evaluate(() => window.__t.plan().minors)).toEqual(['engbus']);
  await page.evaluate(() => window.__t.go({ side: 'minors' })); await settle(page);
  await expect(page.locator('#side')).toContainText('Yours');
  expect(await names()).toContain('Engineering and Business');
  await page.locator('#opt').click(); await settle(page);
  expect(await page.evaluate(() => window.__t.plan().minors)).toEqual(['engbus']);
});

// 1.53. Two tabs of one browser on the same plans. Every test here runs on a fixed day, so the clock of a tab is moved on by hand before each change:
// a plan remembers when it last changed, and the later change is the one that stays.
const DAY = new Date('2026-12-23T12:00:00-05:00').getTime(), tick = (tab, s) => tab.clock.setFixedTime(new Date(DAY + s * 1000));
const secondTab = async page => { const b = await page.context().newPage(); await tick(b, 0); await openQuiet(b); return b; };
const kept = tab => tab.evaluate(() => JSON.parse(localStorage.getItem('bme3d-v2')).plans.map(x => ({ name: x.name, del: !!x.del, sem: x.p.sem })));
const CAUGHT = 'This plan was changed in another tab, so this one caught up.';

test('1.53a a change in one tab reaches the other, so both changes and a copy survive', async ({ page }) => {
  await openQuiet(page); const b = await secondTab(page);
  // The first tab moves a class. The second tab is on the same plan, so it catches up and says so.
  await tick(page, 1); await page.evaluate(() => window.__t.move('APPH 1040', 3)); await settle(page);
  await expect(b.locator('#toast')).toContainText(CAUGHT);
  expect(await b.evaluate(() => window.__t.plan().sem['APPH 1040'])).toBe(3);
  // The first tab makes a copy, which puts the copy on its own screen. The second tab stays on My plan and only its list of plans grows.
  await tick(page, 2); await page.evaluate(() => window.__t.ACT.dup()); await settle(page);
  await expect(page.locator('#pname')).toHaveText('My plan copy');
  // The message goes away by itself after nine seconds. With two tabs drawing in 3D on a slow machine that can be before this line, and the test then waited for a
  // button that was gone (it failed that way one time in four on December 26, 2026, on the version before as well). Ok is pressed only if it is still there.
  { const ok = b.locator('#toast').getByRole('button', { name: 'Ok' }); if (await ok.isVisible().catch(() => false)) await ok.click({ timeout: 3000 }).catch(() => {}); }
  await expect.poll(() => b.locator('#plans').click().then(() => b.locator('button[data-plan]').count())).toBe(2);
  await b.keyboard.press('Escape'); await expect(b.locator('#pname')).toHaveText('My plan');
  // The second tab moves another class. This is where it used to write its older copies over the first tab's work.
  await tick(b, 3); await b.evaluate(() => window.__t.move('ENGL 1102', 3)); await settle(b);
  for (const tab of [page, b]) {
    const s = await kept(tab), mine = s.find(x => x.name === 'My plan'), copy = s.find(x => x.name === 'My plan copy');
    expect(s.length).toBe(2); expect([mine.sem['APPH 1040'], mine.sem['ENGL 1102']]).toEqual([3, 3]); expect([copy.sem['APPH 1040'], copy.sem['ENGL 1102']]).toEqual([3, 2]);
  }
  // The first tab has the copy on screen, which did not change, so it says nothing. Opened again, each tab has both plans and both moves.
  await expect(page.locator('#toast')).not.toContainText('another tab');
  await b.reload(); await settle(b);
  expect(await b.evaluate(() => [window.__t.plan().sem['APPH 1040'], window.__t.plan().sem['ENGL 1102']])).toEqual([3, 3]);
});

test('1.53b a plan deleted in one tab stays deleted in the other, and a tab that had it on screen says so', async ({ page }) => {
  await openQuiet(page); const b = await secondTab(page);
  await tick(page, 1); await page.evaluate(() => window.__t.ACT.dup()); await settle(page);
  await b.locator('#plans').click(); await b.locator('button[data-plan]', { hasText: 'My plan copy' }).click(); await settle(b);
  await expect(b.locator('#pname')).toHaveText('My plan copy');
  // The first tab deletes the copy while the second tab has it on screen.
  await tick(page, 2); await page.evaluate(() => window.__t.ACT.delplan()); await settle(page);
  await expect(b.locator('#toast')).toContainText('My plan copy was deleted in another tab.');
  await expect(b.locator('#pname')).toHaveText('My plan');
  // A little later the first tab clears the deleted plan out of the browser for good. A change in the second tab does not bring it back.
  await expect.poll(() => kept(page).then(s => s.length), { timeout: 20000 }).toBe(1);
  await tick(b, 20); await b.evaluate(() => window.__t.move('APPH 1040', 3)); await settle(b);
  const s = await kept(b); expect(s.map(x => x.name)).toEqual(['My plan']); expect(s[0].sem['APPH 1040']).toBe(3);
  await expect(page.locator('#toast')).toContainText(CAUGHT);
  expect(await page.evaluate(() => window.__t.plan().sem['APPH 1040'])).toBe(3);
});

// 1.54. Saved text that cannot be read, the way a crash in the middle of a save leaves it. The page used to open a new plan without a word and write over the old text
// at the first change. Now the text is kept under a second name and the page says the plan could not be read.
test('1.54 saved text that cannot be read is kept, and the page says the plan could not be read', async ({ page }) => {
  const cut = '{"plans":[{"id":"main","name":"My plan","p":{"sem":{"APPH 1040":3', UNREAD = 'The plan saved in this browser could not be read, so this is a new plan. What was saved is still in this browser.';
  await page.addInitScript(v => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('bme3d-v2', v); } } catch (e) {} }, cut);
  await openQuiet(page);
  await expect(page.locator('#toast')).toContainText(UNREAD);
  expect(await page.evaluate(() => localStorage.getItem('bme3d-v2-unread'))).toBe(cut);
  // The first change saves the new plan, and the old text is still there.
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();
  await page.evaluate(() => window.__t.move('APPH 1040', 3)); await settle(page);
  expect(await page.evaluate(() => [JSON.parse(localStorage.getItem('bme3d-v2')).plans.length, localStorage.getItem('bme3d-v2-unread')])).toEqual([1, cut]);
  // Opened again, the new plan is read and there is nothing to say.
  await page.reload(); await settle(page);
  await expect(page.locator('#toast')).toBeHidden();
  expect(await page.evaluate(() => window.__t.plan().sem['APPH 1040'])).toBe(3);
  // Text that can be read but holds no list of plans is kept the same way.
  await page.evaluate(() => localStorage.setItem('bme3d-v2', '{"note":"not a plan"}'));
  await page.reload(); await settle(page);
  await expect(page.locator('#toast')).toContainText(UNREAD);
  expect(await page.evaluate(() => localStorage.getItem('bme3d-v2-unread'))).toBe('{"note":"not a plan"}');
});

// 1.15. The sections on a class card. A BME card shows them when the class is in the semester the saved class list is for, Spring 2027, which is semester 2 here.
// So the plan has BMED 2110 and BMED 3600 there too, whatever else that breaks: this reads the list, not the plan.
test('1.15 the class card shows every section that carries hours with all its times, and counts the labs and studios', async ({ page }) => {
  await openWithPlan(page, { sem: { 'BMED 2110': 2, 'BMED 3600': 2 } });
  const part = async id => { const t = await classCard(page, id); const at = t.indexOf('Spring 2027 sections'); if (at < 0) stop(`the ${id} card shows no sections`); return flat(t.slice(at)); };
  // BMED 2110. Section A carries the 3 hours and has no time. The four studios have the times and are still listed.
  const a = await part('BMED 2110');
  expect(a).toContain('Time not posted Mason Borzin. Section A, CRN 26810');
  for (const w of ['Tue, Thu 8:10 to 10:05 am Mason Borzin. Section A01, CRN 26862', 'Section A04, CRN 28973']) expect(a).toContain(w);
  expect(a).not.toContain('It also has');
  // BMED 3600. One lecture, and a line that counts its three studios.
  const b = await part('BMED 3600');
  expect(b).toContain('Mon, Wed 2:00 to 2:50 pm Laura Christian. Section A, CRN 35067');
  expect(b).toContain('It also has 3 lab or studio sections.');
  // PHYS 2211. Both meeting times of a lecture, six lectures and a count of the seventh, and a count of the labs.
  const c = await part('PHYS 2211');
  expect(c).toContain('Mon, Wed 9:30 to 10:45 am and Mon 6:30 to 7:45 pm Emily Alicea-Munoz. Section A, CRN 20590');
  expect(c).toContain('And 1 more.');
  expect(c).toContain('It also has 50 lab or studio sections.');
  // The line that says when the list was saved stays under every one.
  for (const t of [a, b, c]) expect(t).toMatch(/Saved \w+ \d+, \d{4}\. OSCAR has the list as it is today\./);
});

// 1.23 and 1.24, the audit's own tests, moved here from tests-audit with the fix. The Robotics minor: one 2000 level class at most, and electives from two of its
// four areas. Sharing: four minors say none of their classes can count toward another minor, and pre-med is not a minor. All read on December 25, 2026.
test('1.23a Robotics with two 2000 level classes never says Done', async ({ page }) => {
  await roboticsWorks(page);
  expect(await robotics(page, ['BMED 4739', 'BMED 4783', 'ECE 2026', 'ECE 3550', 'ME 2202']), 'ECE 2026 and ME 2202 both counted, and only one 2000 level class may').not.toMatch(DONE);
});

test('1.23b Robotics never says Done until its electives cover two areas', async ({ page }) => {
  await roboticsWorks(page);
  const said = await robotics(page, ['BMED 4739', 'BMED 4781', 'BMED 4783', 'ECE 4271', 'ECE 4180']);
  expect.soft(said, 'all four electives are in perception').not.toMatch(DONE);
  expect.soft(said, 'the card does not say what is missing').toMatch(/two of its four areas/i);
  // Added with the fix: the group of electives has its 12 hours and is still not called done, on the card or in Your degree.
  expect.soft(flat(said), 'the group of electives').toContain('Electives in two areas 1 of 2 areas');
  await page.evaluate(() => window.__t.go({ build: true, side: null, sel: null })); await page.waitForTimeout(500);
  const col = page.locator('#need section.lm');
  await expect(col.locator('.mpart', { hasText: 'Electives in two areas' })).toHaveClass(/wait/);
  await expect(col.locator('.mpart', { hasText: 'Core robotics class' })).toHaveClass(/done/);
});

test('1.24a AI and machine learning with Robotics says neither one can share a class', async ({ page }) => {
  // Both minors count BMED 4783.
  const minors = ['aiml', 'robo'];
  await openWithPlan(page, { minors, pick: { 'Depth Elective 3': 'BMED 4783' } });
  const silent = [];
  for (const k of minors) if (!/cannot share a class with another minor/i.test(await card(page, { side: 'minor', minor: k }, `the minor card (${k})`))) silent.push(k);
  expect(silent, 'minor cards that do not say so').toEqual([]);
});

test('1.24b pre-med plus the chemistry minor brings up no warning', async ({ page }) => {
  // Pre-med is not a minor, so organic chemistry and biochemistry are not shared with anything.
  const pick = { 'CHEM 1315': 'CHEM 2311', 'Breadth Elective 1': 'CHEM 2312', 'Breadth Elective 2': 'CHEM 3511' };
  await openWithPlan(page, { minors: ['chem'], pick });
  const before = await sharing(page, ['chem']);
  await openWithPlan(page, { minors: ['premed', 'chem'], pick });
  const said = fresh(await sharing(page, ['chem']), before);
  expect(said, 'a warning about sharing with something that is not a minor').toEqual([]);
});

// 1.24c. The other side of the sharing rule: two minors that have no rule of their own can share 3 hours, and more than that brings up the catalog's sentence.
test('1.24c two ordinary minors can share one class, and a second shared class brings up the 3 hour rule with its link', async ({ page }) => {
  const minors = ['csai', 'cspe'], RULE = 'Two minors can share at most 3 hours.';
  await openWithPlan(page, { minors, pick: { 'Breadth Elective 1': 'CS 1332' } });
  expect(await card(page, { side: 'minors' }, 'the list of minors')).not.toMatch(/count toward more than one minor|cannot share a class|share at most/);
  await openWithPlan(page, { minors, pick: { 'Breadth Elective 1': 'CS 1332', 'Breadth Elective 2': 'CS 3790' } });
  expect(await card(page, { side: 'minors' }, 'the list of minors')).toContain('6 hours count toward more than one minor. ' + RULE);
  await expect(page.locator('#side').getByRole('link', { name: RULE })).toHaveAttribute('href', 'https://catalog.gatech.edu/academics/minors/');
  // A minor with a rule of its own names the classes and links its own page, and the 3 hour sentence is not said beside it.
  await openWithPlan(page, { minors: ['hmed', 'chem'], pick: { 'Breadth Elective 1': 'CHEM 2311', 'Breadth Elective 2': 'CHEM 2312' } });
  const list = await card(page, { side: 'minors' }, 'the list of minors');
  expect(list).toContain('Health and Medical Sciences cannot share a class with another minor. CHEM 2311 and CHEM 2312 count toward two.');
  expect(list).not.toContain(RULE);
  await expect(page.locator('#side').getByRole('link', { name: 'Health and Medical Sciences cannot share a class with another minor.' })).toHaveAttribute('href', 'https://hmed.cos.gatech.edu/');
  expect(await card(page, { side: 'minor', minor: 'chem' }, 'the Chemistry card')).not.toMatch(/cannot share a class/);
});

// ---------- Part 1 item 19: "Save my grades" starts off (built December 26, 2026)
// The rule check is 1.19 in tests/test-audit.js. 1.19a and 1.19b are the audit's own, moved here from tests-audit when the item was fixed.
// 1.19c and 1.19d are for what the box does when it is ticked, and what it costs when it is not.

test('1.19a "Save my grades" starts off', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, SOPHOMORE);
  const box = page.locator('#modal').getByLabel(/grades/i).first();
  // No box at all is fine only if no grades are kept.
  if (!(await box.count())) { await acceptTranscript(page); expect(await page.evaluate(() => Object.keys(window.__t.plan().grades || {})), 'grades kept without asking').toEqual([]); return; }
  expect(await box.isChecked(), 'the box is already ticked').toBe(false);
});

test('1.19b a plan saved to a file has no grades in it unless the student asked', async ({ page }) => {
  // This student ticks nothing and asks for nothing.
  await openQuiet(page);
  await giveTranscript(page, SOPHOMORE);
  await acceptTranscript(page);
  // The audit opened a card called plans here. This site has none: Save to a file is in the list under the plan's name, so that is what opens.
  await page.locator('#plans').click();
  const file = await step('the plan could not be saved to a file', async () => {
    const download = page.waitForEvent('download', { timeout: 10000 });
    await page.getByRole('button', { name: /save.*file/i }).first().click({ timeout: 5000 });
    // If the page now asks, take the choice without grades.
    await page.getByRole('button', { name: /(without|no|leave out)\b.*grades/i }).first().click({ timeout: 1500 }).catch(() => {});
    return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
  });
  if (!file.plan) stop('the saved file has no plan in it');
  expect(Object.values(file.plan.grades || {}).map(g => `${g.c} ${JSON.stringify(g.p)}`), 'grades inside the saved file').toEqual([]);
});

const saveFile = page => step('the plan could not be saved to a file', async () => {
  await page.locator('#plans').click();
  const download = page.waitForEvent('download', { timeout: 10000 });
  await page.getByRole('button', { name: /save.*file/i }).first().click({ timeout: 5000 });
  return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
});

test('1.19c with the box ticked the plan keeps the grades, the saved file has them, and the message about the file says so', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, SOPHOMORE);
  await page.locator('#modal').getByLabel(/grades/i).first().check();
  await acceptTranscript(page);
  expect(await page.evaluate(() => Object.keys(window.__t.plan().grades).length)).toBe(8);
  const file = await saveFile(page);
  expect(Object.keys(file.plan.grades).length).toBe(8);
  await expect(page.locator('#toast')).toContainText('Your grades are in it, so share it with care.');
  // Left off, the same student's file says nothing about grades, and neither does the message.
  await page.evaluate(() => window.__t.go({ side: null, sel: null, focus: null }));
  await giveTranscript(page, SOPHOMORE);
  await acceptTranscript(page);
  expect(await page.evaluate(() => Object.keys(window.__t.plan().grades).length)).toBe(0);
  const bare = await saveFile(page);
  expect(bare.plan.grades).toEqual({});
  expect(JSON.stringify(bare)).not.toMatch(/\[\s*\[\s*"[A-DF]"\s*,/);
  await expect(page.locator('#toast')).not.toContainText('grades');
});

// What the box costs while it is off, which the owner was told and said "sure thats fine" to on December 26, 2026: with no grades kept, the site cannot hold back
// a class that needs a C in one the transcript has a D in. The student that is true for reads it beside the box. Nobody else gets the sentence.
test('1.19d a student with a D in a class that another class needs a C in is told what the box is for, and nobody else is', async ({ page }) => {
  await openQuiet(page);
  await giveTranscript(page, SOPHOMORE);
  await expect(page.locator('#modal')).toContainText('Only you can see them.');
  await expect(page.locator('#modal [data-needc]')).toHaveCount(0);
  await page.locator('#modal').getByRole('button', { name: 'Cancel' }).click();

  const D = transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'B'], ['MATH 1553', 2, 'B'], ['CHEM 1211K', 4, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]], ['S', 2026, [['MATH 1552', 4, 'D'], ['ENGL 1102', 3, 'A']]]] });
  await giveTranscript(page, D);
  await expect(page.locator('#modal [data-needc]')).toHaveText('ECE 2026 needs a C in MATH 1552, and this transcript has a D there. The site only knows that while your grades are saved.');
  // It sits right under the box it is about.
  const box = await page.locator('#modal #kg').boundingBox(), line = await page.locator('#modal [data-needc]').boundingBox();
  expect(line.y).toBeGreaterThan(box.y); expect(line.y - box.y).toBeLessThan(90);
  // Left off: no grade is in the plan, so nothing holds ECE 2026 back.
  await acceptTranscript(page);
  expect(await page.evaluate(() => [Object.keys(window.__t.plan().grades).length, Plan.lowSay(window.__t.plan(), 'ECE 2026')])).toEqual([0, '']);
  // Ticked: the grade is kept, and ECE 2026 is held back by name.
  await giveTranscript(page, D);
  await page.locator('#modal #kg').check();
  await acceptTranscript(page);
  expect(await page.evaluate(() => Plan.lowSay(window.__t.plan(), 'ECE 2026'))).toBe('needs a C in MATH 1552');
});
