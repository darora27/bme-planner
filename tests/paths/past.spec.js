// Lock and unlock, for a student who uploaded a transcript.
//
// The lock is a padlock in the header, shut or open. The owner asked for a symbol in place of the words "Past locked" (December 21, 2026).
// Locked is how the app starts: every class from the transcript stays in the semester the transcript has it, finished or under way.
// Unlocked takes every hold off. The owner, December 22, 2026: "if i unlock i want no restraints at all", "i want to be able to
// move around the classes that i am even supposidly in right now". So any class can go in any semester as a "what if".
// Nothing stops a move then, not the calendar and not the order of classes. After the move the app says what is out of order.
// The app keeps where the transcript has each class the whole time, says so on the card, and puts them all back on lock.
// A class that is not on the transcript and was put into a semester that is over goes back on lock too.
// So a locked plan never shows a past that did not happen (rule 1 in CLAUDE.md).
//
// The student here is made up (see made-up.js). Semesters 1 and 2 are finished and semester 3 is under way.
const { test, expect, openApp, settle, plan, saved, classesIn, dragClass, openPart } = require('./app');
const { SOPHOMORE } = require('./made-up');

async function uploadSophomore(page) {
  await openApp(page);
  // "I already go to Tech" opens a small screen with two ways in, and the first one opens the file picker.
  await page.locator('#tour').getByRole('button', { name: 'I already go to Tech' }).click();
  const picker = page.waitForEvent('filechooser');
  await page.locator('#tour').getByRole('button', { name: 'Upload my transcript' }).click();
  await (await picker).setFiles({ name: 'made-up-transcript.txt', mimeType: 'text/plain', buffer: Buffer.from(SOPHOMORE) });
  await page.getByRole('button', { name: 'Build my panels' }).click();
  await page.getByRole('button', { name: 'Decide later' }).click();
  await expect(page.locator('#modal')).toBeHidden();
  await settle(page);
}
const pick = async (page, code) => {
  await page.keyboard.press('Escape');
  await page.keyboard.press('/');
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await expect(page.locator('#side h2')).toContainText(code);
};
const lock = page => page.locator('#lock'), toast = page => page.locator('#toast');

test('a plan with no transcript has no lock', async ({ page }) => {
  await openApp(page);
  await expect(lock(page)).toBeHidden();
});

test('the past starts locked, unlocks to try a what if, and locks back to what really happened', async ({ page }) => {
  await uploadSophomore(page);
  expect((await classesIn(page, 1)).sort()).toEqual(['BMED 1000', 'CHEM 1211K', 'ENGL 1101', 'MATH 1552', 'MATH 1553']);

  // Locked. The padlock in the header is shut and says so to a screen reader, and a finished class will not move.
  await expect(lock(page)).toBeVisible();
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(lock(page)).toHaveAttribute('aria-label', 'Classes from your transcript are locked in place. Press to unlock everything.');
  const bar = () => lock(page).locator('path').getAttribute('d'), shut = await bar();
  await dragClass(page, 'BMED 1000', 2);
  await expect(toast(page)).toContainText('You took BMED 1000 in Fall 2025, so it stays there.');
  expect(await classesIn(page, 1)).toContain('BMED 1000');

  // The message offers to unlock. With the class picked, every other box along the bottom is red and says it stays put,
  // and pressing one brings the same message with the same offer.
  await expect(toast(page).getByRole('button', { name: 'Unlock everything' })).toBeVisible();
  await pick(page, 'BMED 1000');
  await expect(page.locator('#rail .ok')).toHaveCount(0);
  await expect(page.locator('#rail button[data-t="2"]')).toHaveClass(/\bno\b/);
  await expect(page.locator('#rail button[data-t="2"]')).toHaveAccessibleName(/, stays put$/);
  await page.locator('#rail button[data-t="2"]').click();
  await expect(toast(page)).toContainText('You took BMED 1000 in Fall 2025, so it stays there.');
  expect(await classesIn(page, 1)).toContain('BMED 1000');
  await toast(page).getByRole('button', { name: 'Unlock everything' }).click();

  await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(lock(page)).toHaveAttribute('aria-label', 'Everything is unlocked. Press to lock your transcript classes back in place.');
  expect(await bar(), 'the padlock is drawn open').not.toBe(shut);
  await expect(toast(page)).toContainText('Unlocked. Any class can go anywhere now.');

  // Unlocked. The same drag now works, and nothing else moved.
  const others = async () => (await page.evaluate(() => window.__t.m().cs.filter(c => c.id !== 'BMED 1000').map(c => c.id + '@' + c.t))).sort();
  const before = await others();
  await page.keyboard.press('Escape');
  await dragClass(page, 'BMED 1000', 2);
  expect(await classesIn(page, 2)).toContain('BMED 1000');
  expect(await classesIn(page, 1)).not.toContain('BMED 1000');
  expect(await others(), 'every other class held still').toEqual(before);

  // The app still knows where it really was, and the card says which is which.
  expect((await plan(page)).real['BMED 1000'], 'the transcript record is untouched').toBe(1);
  await pick(page, 'BMED 1000');
  await expect(page.locator('#side')).toContainText('What if you took it in Spring 2026? Your transcript has it in Fall 2025.');
  await expect(page.locator('#side')).not.toContainText('You took it in Spring 2026');
  // The semester card marks it too, and so does the plan copied as text.
  await page.evaluate(() => window.__t.go({ sel: null, side: null, focus: 2 }));
  // The first list on the card is the classes in the semester. A second one, further down, holds the classes that could move up into it.
  await expect(page.locator('#side .list').first()).toContainText(/BMED 1000.*1 hr, what if/);
  await page.keyboard.press('Escape');

  // A finished class can go to a semester that has not happened yet. Nothing about the calendar holds it, and nothing about the order of classes either.
  // The class goes where it is put, and the app says what that leaves out of order. It never calls the plan fine when it is not.
  await page.evaluate(() => window.__t.move('BMED 1000', 5));
  expect(await classesIn(page, 5)).toContain('BMED 1000');
  await expect(toast(page)).toContainText(/too early now/);
  await expect(page.locator('#fix')).not.toHaveText('Prereqs all set');
  await toast(page).getByRole('button', { name: 'Leave it' }).click();
  await pick(page, 'BMED 1000');
  await expect(page.locator('#side')).toContainText(/What if you took it in (Fall|Spring) \d{4}\? Your transcript has it in Fall 2025\./);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__t.move('BMED 1000', 2));
  expect(await classesIn(page, 2)).toContain('BMED 1000');
  await expect(page.locator('#fix')).toHaveText('Prereqs all set');

  // While a class is dragged, each panel still says the truth about that spot. Unlocked changes what stops a move, not what the app says about it.
  await pick(page, 'ENGL 1102');
  await expect(page.locator('#rail button[data-t="1"]'), 'the row still says semester 1 is too early for ENGL 1102').toHaveAccessibleName(/, too early$/);
  await expect(page.locator('#rail button[data-t="1"]'), 'and draws it red').toHaveClass(/\bno\b/);
  await expect(page.locator('#rail button[data-t="3"]'), 'and that semester 3 works').toHaveAccessibleName(/, works$/);
  await expect(page.locator('#rail button[data-t="3"]'), 'in green').toHaveClass(/\bok\b/);
  await page.keyboard.press('Escape');

  // The same going the other way. ENGL 1102 needs ENGL 1101 first, and it can still be put beside it. The app says so and offers to undo.
  await page.evaluate(() => window.__t.move('ENGL 1102', 1));
  expect(await classesIn(page, 1)).toContain('ENGL 1102');
  await expect(toast(page)).toContainText('ENGL 1102 is too early now. It needs ENGL 1101 done first.');
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  expect(await classesIn(page, 2)).toContain('ENGL 1102');

  // It stays unlocked after the page is closed and opened again.
  await page.reload();
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await classesIn(page, 2)).toContain('BMED 1000');

  // Lock. The class goes back to where the transcript has it, and the plan is the real record again.
  await lock(page).click();
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await bar(), 'the padlock is drawn shut again').toBe(shut);
  await expect(toast(page)).toContainText('Locked. 1 class is back where it was.');
  expect((await classesIn(page, 1)).sort()).toEqual(['BMED 1000', 'CHEM 1211K', 'ENGL 1101', 'MATH 1552', 'MATH 1553']);
  expect((await plan(page)).free).toBe(false);
  await pick(page, 'BMED 1000');
  await expect(page.locator('#side')).toContainText('You took it in Fall 2025.');

  // Undo brings the what if back, for a student who locked by mistake.
  await page.keyboard.press('Escape');
  await page.locator('#undo').click({ force: true }).catch(() => page.evaluate(() => document.querySelector('#undo').click()));
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await classesIn(page, 2)).toContain('BMED 1000');
});

test('one class can be put back by itself', async ({ page }) => {
  await uploadSophomore(page);
  await lock(page).click();
  await page.evaluate(() => window.__t.move('MATH 1553', 2));
  expect(await classesIn(page, 2)).toContain('MATH 1553');
  await pick(page, 'MATH 1553');
  await page.locator('#side').getByRole('button', { name: 'Put it back' }).click();
  expect(await classesIn(page, 1)).toContain('MATH 1553');
  await expect(toast(page)).toContainText('MATH 1553 is back in Fall 2025, where your transcript has it.');
  await expect(lock(page), 'putting one class back does not lock the rest').toHaveAttribute('aria-pressed', 'true');
});

test('unlocked, a class that is under way moves like any other, and locking puts it back', async ({ page }) => {
  await uploadSophomore(page);
  const now = (await plan(page)).now;
  const underWay = await page.evaluate(n => window.__t.m().cs.find(c => c.t === n && c.was === n && !c.gone).id, now);
  const code = await page.evaluate(id => window.__t.m().by[id].code, underWay);

  // Locked, it stays, and the message offers to unlock.
  await page.evaluate(([id, t]) => window.__t.move(id, t), [underWay, now + 1]);
  await expect(toast(page)).toContainText(`You are taking ${code} in`);
  await expect(toast(page)).toContainText('so it stays there');
  expect(await classesIn(page, now)).toContain(underWay);
  await toast(page).getByRole('button', { name: 'Unlock everything' }).click();
  await expect(lock(page)).toHaveAttribute('aria-pressed', 'true');

  // Unlocked, it goes to a later semester and to an earlier one. The card says where the transcript has it.
  for (const t of [now + 2, 1]) {
    await page.evaluate(([id, to]) => window.__t.move(id, to), [underWay, t]);
    expect(await classesIn(page, t), `in semester ${t}`).toContain(underWay);
    expect(await classesIn(page, now)).not.toContain(underWay);
  }
  expect((await plan(page)).real[underWay], 'the transcript record is untouched').toBe(now);
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), underWay);
  await expect(page.locator('#side')).toContainText('What if you took it in Fall 2025? Your transcript has it in Fall 2026.');
  await expect(page.locator('#side')).not.toContainText('You are taking it now');

  // The same with the mouse, the way he does it: pick the tile up and drop it on another panel.
  await page.keyboard.press('Escape');
  await page.evaluate(([id, to]) => window.__t.move(id, to), [underWay, now]);
  expect(await classesIn(page, now)).toContain(underWay);
  await dragClass(page, underWay, now + 1);
  expect(await classesIn(page, now + 1), 'dragged to the next semester').toContain(underWay);

  // A dropped class is a note on the record, not a class to plan. It still stays.
  const dropped = await page.evaluate(() => window.__t.m().cs.find(c => c.gone === 'W').id);
  await page.evaluate(([id]) => window.__t.move(id, 1), [dropped]);
  await expect(toast(page)).toContainText('is part of your record');

  // Lock, and it is under way again.
  await page.keyboard.press('Escape');
  await lock(page).click();
  await expect(toast(page)).toContainText('Locked. 1 class is back where it was.');
  expect(await classesIn(page, now)).toContain(underWay);
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), underWay);
  await expect(page.locator('#side')).toContainText('You are taking it now');
});

test('unlocked, a class that is not on the transcript can go into a semester that is over, and locking sends it back', async ({ page }) => {
  await uploadSophomore(page);
  const now = (await plan(page)).now;
  // A class still to come, with nothing it needs first, so the order of classes has no say.
  const later = await page.evaluate(n => { const m = window.__t.m(); return m.cs.find(c => c.t > n && c.was === undefined && !c.gone && !c.work && !m.links.some(l => l.b === c.id)).id; }, now);
  const from = await page.evaluate(id => window.__t.m().by[id].t, later), code = await page.evaluate(id => window.__t.m().by[id].code, later);

  // Locked, a semester that is over takes nothing new without being asked twice.
  await page.evaluate(([id]) => window.__t.move(id, 1), [later]);
  await expect(toast(page)).toContainText('Fall 2025 is already over, so nothing new can go there.');
  expect(await classesIn(page, from)).toContain(later);
  await toast(page).getByRole('button', { name: 'Ok' }).click();

  // Unlocked, it goes straight in. The plan remembers where it came from and the card says it is not on the transcript.
  await lock(page).click();
  await page.evaluate(([id]) => window.__t.move(id, 1), [later]);
  expect(await classesIn(page, 1)).toContain(later);
  expect((await plan(page)).back).toEqual({ [later]: from });
  await page.evaluate(id => window.__t.go({ sel: id, side: null, focus: null }), later);
  await expect(page.locator('#side')).toContainText('What if it was in Fall 2025? It is not on your transcript.');
  await expect(page.locator('#side')).not.toContainText('You took it in');
  // Moving it between two semesters that are over keeps the note of where it came from. Moving it out to one still to come drops the note.
  await page.evaluate(([id]) => window.__t.move(id, 2), [later]);
  expect((await plan(page)).back).toEqual({ [later]: from });

  // It stays that way after the page is closed and opened again.
  await page.reload();
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  expect(await classesIn(page, 2)).toContain(later);
  expect((await plan(page)).back).toEqual({ [later]: from });

  // Lock. It is back where it came from, and the past is the real record again.
  await lock(page).click();
  await expect(toast(page)).toContainText('Locked. 1 class is back where it was.');
  expect(await classesIn(page, from)).toContain(later);
  expect((await classesIn(page, 1)).sort()).toEqual(['BMED 1000', 'CHEM 1211K', 'ENGL 1101', 'MATH 1552', 'MATH 1553']);
  expect((await plan(page)).back).toEqual({});

  // Unlock again and put one in, then move it out to a semester still to come. It is an ordinary class again, with nothing to send back.
  await lock(page).click();
  await page.evaluate(([id]) => window.__t.move(id, 1), [later]);
  await page.evaluate(([id, t]) => window.__t.move(id, t), [later, from + 1]);
  expect((await plan(page)).back).toEqual({});
  await lock(page).click();
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('Locked.');
  expect(await classesIn(page, from + 1), `${code} stays where the student put it`).toContain(later);
});
