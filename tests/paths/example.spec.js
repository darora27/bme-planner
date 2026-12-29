// An example plan. A tester asked for "a sample walk through", to see what each decision does and what a finished plan looks like.
// It is a plan for a made up student, built by Optimize from answers kept in ui.js. It is its own plan in the list and never touches the student's.
const { test, expect, openApp, plan, saved, settle, problems, header, openPart } = require('./app');

const card = page => page.locator('#side');
const list = page => page.locator('#pm');
const names = async page => (await saved(page)).plans.filter(x => !x.del).map(x => x.name);
async function look(page) {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await settle(page);
}
const fromMenu = async page => { await page.locator('#plans').click(); await list(page).getByRole('button', { name: /^See an example/ }).click(); await settle(page); };

test('the welcome card can open an example, and the student\u2019s own plan is not touched', async ({ page }) => {
  await openApp(page);
  const mine = JSON.stringify(await plan(page));
  await page.locator('#tour').getByRole('button', { name: 'See an example plan' }).click();
  await settle(page);

  // The example is open as its own plan, and the welcome card is out of the way.
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('#pname')).toHaveText('Example plan');
  await expect(card(page).locator('h2')).toHaveText('An example plan');
  await expect(card(page)).toContainText('For a made up student.');

  // It is a whole plan with nothing wrong in it.
  expect(await problems(page)).toEqual([]);
  await expect(header(page).status).toHaveText('Prereqs all set');
  const p = await plan(page);
  expect(Object.keys(p.out)).toEqual([]);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled).length)).toBe(0);
  // Nothing in it comes from a person: no transcript, no grades.
  expect([Object.keys(p.real).length, p.hist.length, Object.keys(p.grades).length, p.base]).toEqual([0, 0, 0, null]);

  // The card reads the answers and the outcome off the plan itself.
  const facts = await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(); return { credit: m.cs.filter(c => c.t === 0).map(c => c.code), likes: [...p.pref.likes].map(k => Optimize.LIKES[k]), max: p.pref.max,
    last: Plan.termName(p, Math.max(...m.cs.map(c => c.t))), top: Math.max(...m.all.filter(t => t >= 1 && t % 1 === 0).map(t => m.hrs(t))), sug: Object.keys(p.sug).length }; });
  expect(facts.credit.length).toBeGreaterThan(0);
  await expect(card(page).locator('.ex li')).toHaveText([`Credit coming in. ${facts.credit.join(' and ')}.`, `Interested in. ${facts.likes.join(', ')}.`, `Most hours in a semester. ${facts.max}.`, 'Minor. None.', 'Goal. Finish in four years.']);
  await expect(card(page)).toContainText(`What came out. Done in ${facts.last}, with ${facts.top} hours in the busiest semester and ${facts.sug} electives picked.`);
  expect(facts.top).toBeLessThanOrEqual(facts.max);
  const picked = await openPart(page, 'Electives it picked');
  await expect(picked.getByRole('button')).toHaveCount(facts.sug);

  // The plan that was there first is still in the list, exactly as it was, and still not saved as changed.
  const store = await saved(page);
  expect(store.plans.map(x => [x.name, !!x.ex])).toEqual([['My plan', false], ['Example plan', true]]);
  expect(JSON.stringify(store.plans[0].p)).toBe(mine);
  expect(store.plans[0].at).toBe(0);

  // Start my own plan goes back to it and opens Set up, since nothing has been done to it yet.
  await card(page).getByRole('button', { name: 'Start my own plan' }).click();
  await expect(page.locator('#pname')).toHaveText('My plan');
  await expect(card(page).locator('h2')).toHaveText('Set up your plan');
  expect(JSON.stringify(await plan(page))).toBe(mine);
});

test('See an example is in the list under the plan name, and opens the same example each time', async ({ page }) => {
  await look(page);
  // Move one class, so there is a plan of the student's own to come back to.
  await page.evaluate(() => window.__t.move('APPH 1040', 3));
  const mine = JSON.stringify(await plan(page));

  await fromMenu(page);
  await expect(page.locator('#pname')).toHaveText('Example plan');
  const first = JSON.stringify(await plan(page));
  // Shut the card and ask again. It is the same plan, not a second one.
  await card(page).getByRole('button', { name: 'Close' }).click();
  await fromMenu(page);
  await expect(card(page).locator('h2')).toHaveText('An example plan');
  expect(await names(page)).toEqual(['My plan', 'Example plan']);
  expect(JSON.stringify(await plan(page))).toBe(first);

  // With a plan of their own that has changes, the way out is named for what it does.
  await card(page).getByRole('button', { name: 'Back to my plan' }).click();
  await expect(page.locator('#pname')).toHaveText('My plan');
  await expect(card(page)).toBeHidden();
  expect(JSON.stringify(await plan(page))).toBe(mine);
});

test('an example that gets changed becomes a plan of the student\u2019s own, and asking again builds a new one', async ({ page }) => {
  await look(page);
  await fromMenu(page);
  // Changed on purpose on December 26, 2026: the card had a button "Change the answers" that opened the questions. Optimize asks nothing now, so the button is gone,
  // and the card says "It was built from these." What the example was built from is changed where it is for any plan, in Build.
  await expect(card(page).getByRole('button', { name: 'Change the answers' })).toHaveCount(0);
  await expect(card(page)).toContainText('It was built from these.');
  await page.locator('#build').click();
  await settle(page);
  await expect(card(page).locator('.bmn span')).toHaveText('Minors and pre-medNone yet');
  const likes = card(page).locator('details[data-fold="likes"]');
  await expect(likes.locator('summary small')).toHaveText('Devices and robots');
  await likes.locator('summary').click();
  await expect(card(page).locator('[data-blike="d"]')).toHaveAttribute('aria-pressed', 'true');
  // Change one and optimize again, to see what moves.
  await card(page).locator('[data-blike="n"]').click();
  await settle(page);
  await page.locator('#opt').click();
  await settle(page);
  expect((await plan(page)).pref.likes).toBe('dn');
  // It is no longer the example. It is a plan the student changed, under the same name, and its card is the usual one.
  await expect(card(page).locator('h2')).toHaveText('Build your schedule');
  expect((await saved(page)).plans.map(x => [x.name, !!x.ex])).toEqual([['My plan', false], ['Example plan', false]]);

  // Asking for the example again builds a fresh one beside it, with the answers it started from.
  await fromMenu(page);
  await expect(page.locator('#pname')).toHaveText('Example plan 2');
  expect((await plan(page)).pref.likes).toBe('d');
  expect((await saved(page)).plans.map(x => [x.name, !!x.ex])).toEqual([['My plan', false], ['Example plan', false], ['Example plan 2', true]]);
});
