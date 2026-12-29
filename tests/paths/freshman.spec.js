// A student who has never been to Georgia Tech. This is the path the planner exists for.
const { test, expect, openApp, header, problems, classesIn, hoursBySemester, plan, degreeHours } = require('./app');

// Go from the welcome prompt to the "What do you already have credit for?" sheet.
async function startAsFreshman(page) {
  await openApp(page);
  // Changed on purpose on December 24, 2026, with the cut list (6): there was a box in between, "How do you want to start?", with "I am starting as a freshman" on it. "I am new to Tech" opens the credit sheet straight away now.
  await page.locator('#tour').getByRole('button', { name: 'I am new' }).click();
  await expect(page.getByRole('heading', { name: 'What do you already have credit for?' })).toBeVisible();
}

test('a freshman with AP credit builds all eight semesters by hand', async ({ page }) => {
  await startAsFreshman(page);
  const total = await degreeHours(page);

  // A 5 on AP Calculus BC covers the first two math classes.
  await page.getByRole('button', { name: 'Calculus BC', exact: true }).click();
  await page.locator('[data-fr=score][data-k=calcbc][data-v="5"]').click();
  await expect(page.locator('#frsum')).toContainText(`of ${total} hours done before you start`);
  await page.getByRole('button', { name: 'Place classes myself' }).click();

  // The credit sits in the first panel, and everything else waits to be placed.
  expect(await classesIn(page, 0)).toEqual(['MATH 1551', 'MATH 1552']);
  await expect(header(page).status).toHaveText(/^\d+ left to place$/);
  await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();

  // Take the suggested set for each semester, then go to the next one.
  for (let semester = 1; semester <= 8; semester++) {
    await page.getByRole('button', { name: /^Add all \d+$/ }).click();
    expect((await classesIn(page, semester)).length, `semester ${semester} got classes`).toBeGreaterThan(0);
    expect(await problems(page), `nothing is out of order after semester ${semester}`).toEqual([]);
    if (semester < 8) await page.getByRole('button', { name: `On to semester ${semester + 1}` }).click();
  }

  // Every class has a semester, the whole degree is there, and it is in a working order.
  await expect(header(page).status).toHaveText('Prereqs all set');
  await expect(header(page).hours).toHaveText(String(total));
  expect(Object.keys((await plan(page)).out)).toEqual([]);

  // No suggested semester is heavier than what the app itself calls heavy (over 18 hours).
  const hours = await hoursBySemester(page);
  for (let semester = 1; semester <= 8; semester++) expect(hours[semester], `semester ${semester} hours`).toBeLessThanOrEqual(18);
});

test('Build it for me makes a full four year plan that works', async ({ page }) => {
  await startAsFreshman(page);
  const total = await degreeHours(page);

  await page.getByRole('button', { name: 'Build it for me' }).click();
  // Changed on purpose on December 26, 2026: three questions came first, under "Fill in the rest of my plan". Optimize asks nothing now, so the plan is built at once,
  // and Build opens, where pre-med, a minor and what sounds interesting are.
  await expect(page.getByRole('heading', { name: 'Fill in the rest of my plan' })).toHaveCount(0);
  await expect(page.locator('#side h2')).toHaveText('Build your schedule');
  await expect(page.locator('#side .bmn span')).toHaveText('Minors and pre-medNone yet');

  // It says when the plan ends, and offers a way back. The words changed on purpose on December 23, 2026 (audit, Part 1 item 4).
  await expect(page.locator('#toast')).toContainText('This plan ends in');
  await expect(page.locator('#toast').getByRole('button', { name: 'Undo' })).toBeVisible();

  await expect(header(page).status).toHaveText('Prereqs all set');
  await expect(header(page).hours).toHaveText(String(total));
  expect(await problems(page)).toEqual([]);

  const p = await plan(page);
  expect(Object.keys(p.out), 'nothing left to place').toEqual([]);
  // Four years means the last class is in semester 8 or sooner.
  expect(Math.max(...Object.values(p.sem))).toBeLessThanOrEqual(8);
  // Every elective spot got a real class picked for it.
  const open = await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled).map(c => c.id));
  expect(open).toEqual([]);
  const hours = await hoursBySemester(page);
  for (let semester = 1; semester <= 8; semester++) expect(hours[semester], `semester ${semester} hours`).toBeLessThanOrEqual(18);
});
