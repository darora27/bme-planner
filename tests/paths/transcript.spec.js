// A student already at Georgia Tech uploads a transcript. The files here are made up (see made-up.js).
// The guard in app.js fails these tests if the page sends anything anywhere, so they also prove the transcript stays on the device.
const { test, expect, openApp, header, problems, classesIn, plan, saved } = require('./app');
const { SOPHOMORE, pdf } = require('./made-up');

// Click Upload on the welcome prompt and hand the file picker a file.
async function upload(page, file) {
  // "I already go to Tech" opens a small screen with two ways in, and the first one opens the file picker.
  await page.locator('#tour').getByRole('button', { name: 'I already go to Tech' }).click();
  const picker = page.waitForEvent('filechooser');
  await page.locator('#tour').getByRole('button', { name: 'Upload my transcript' }).click();
  await (await picker).setFiles(file);
}

// What every good upload should end with, whichever kind of file it came from.
async function expectSophomorePlan(page) {
  // First the student checks what was read. 24 hours passed at Tech, 2 from AP, and the withdrawal is called out.
  await expect(page.getByRole('heading', { name: 'Check what I read' })).toBeVisible();
  await expect(page.locator('#modal')).toContainText('I found 24 hours passed at Tech and 2 hours of credit from before or elsewhere.');
  await expect(page.locator('#modal')).not.toContainText('I may have missed something');
  await expect(page.locator('#modal')).toContainText('MATH 2551, withdrew');
  await page.getByRole('button', { name: 'Build my panels' }).click();

  await expect(page.getByRole('heading', { name: 'Your past semesters are in' })).toBeVisible();
  await page.getByRole('button', { name: 'Decide later' }).click();
  await expect(page.locator('#modal')).toBeHidden();

  // Past classes sit in the semester the transcript says, and AP credit sits in the credit panel.
  expect(await classesIn(page, 0)).toEqual(['MATH 1551']);
  expect((await classesIn(page, 1)).sort()).toEqual(['BMED 1000', 'CHEM 1211K', 'ENGL 1101', 'MATH 1552', 'MATH 1553']);
  expect((await classesIn(page, 2)).sort()).toEqual(['CS 1301/1371', 'ENGL 1102', 'PHYS 2211']);

  const p = await plan(page);
  expect(p.start, 'first fall').toBe(2025);
  expect(p.now, 'the semester under way is the third').toBe(3);
  expect(p.live, 'that semester is marked as under way').toBe(true);
  // The withdrawn class stays on the record for semester 2, counts for nothing, and is planned again.
  expect(p.hist).toEqual([expect.objectContaining({ code: 'MATH 2551', t: 2, why: 'W' })]);
  expect(p.sem['MATH 2551']).toBe(3);
  expect(p.sem['BMED 2110']).toBe(3);

  // The rest of the degree is laid out after it, in an order that works.
  await expect(header(page).status).toHaveText('Prereqs all set');
  expect(await problems(page)).toEqual([]);
  expect(Object.keys(p.out)).toEqual([]);
}

test('a made up transcript fills in the past semesters', async ({ page }) => {
  await openApp(page);
  await upload(page, { name: 'made-up-transcript.txt', mimeType: 'text/plain', buffer: Buffer.from(SOPHOMORE) });
  await expectSophomorePlan(page);

  // Changed on purpose on December 26, 2026 (audit, Part 1 item 19): this expected the eight grades to be kept, because the box on the review screen started ticked.
  // It starts off now. Nothing was asked for here, so nothing is kept. 1.19c in audit.spec.js ticks the box and finds the eight.
  const kept = (await saved(page)).plans[0].p.grades;
  expect(Object.keys(kept).length).toBe(0);
});

test('the same transcript as a PDF reads the same way', async ({ page }) => {
  await openApp(page);
  await upload(page, { name: 'made-up-transcript.pdf', mimeType: 'application/pdf', buffer: pdf(SOPHOMORE) });
  await expectSophomorePlan(page);
});

test('a file that is not a transcript is turned away and the plan is untouched', async ({ page }) => {
  await openApp(page);
  const before = await plan(page);
  await upload(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Grocery list. Eggs, rice, BMED 1000 flash cards.') });

  await expect(page.getByRole('heading', { name: 'That does not look like a Georgia Tech transcript' })).toBeVisible();
  expect(await plan(page)).toEqual(before);
  expect(await saved(page), 'nothing was saved').toBeNull();
});
