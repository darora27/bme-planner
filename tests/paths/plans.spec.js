// The list under the plan name at the top left: every plan, a way to start a new one, and everything for the plan that is open.
// It took the place of the Your plans card on December 22, 2026, and Set up moved into it from More, where the owner found it hard to find.
const { test, expect, openApp, settle, plan, saved } = require('./app');

const name = page => page.locator('#plans');
const list = page => page.locator('#pm');
const row = (page, text) => list(page).getByRole('button', { name: text });
// Put the welcome card away, so nothing sits over the middle of the page.
async function start(page) {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await settle(page);
}

test('the plan name opens a list with the plans, New plan and everything for the open plan', async ({ page }) => {
  await start(page);
  await expect(list(page)).toBeHidden();
  await expect(name(page)).toHaveAttribute('aria-expanded', 'false');

  await name(page).click();
  await expect(list(page)).toBeVisible();
  await expect(name(page)).toHaveAttribute('aria-expanded', 'true');
  // The open plan comes first, marked, with one line on how it stands. Then New plan, then what can be done with the open plan.
  await expect(list(page).getByRole('button')).toHaveText([/^My plan(All clear|\d+ to fix), done (Spring|Fall|Summer) \d{4}$/, /^\+ New planStart fresh or from your transcript$/, 'See an example', 'Set up', 'Rename', 'Make a copy', 'Plan a masters', 'Print', 'Save to a file', 'Open a file']);
  await expect(row(page, /^My plan/)).toHaveAttribute('aria-current', 'true');
  // With one plan there is nothing to delete.
  await expect(row(page, 'Delete this plan')).toHaveCount(0);

  // It sits right under the name.
  const a = await name(page).boundingBox(), b = await list(page).boundingBox();
  expect(Math.abs(b.x - (a.x - 6))).toBeLessThan(2);
  expect(Math.abs(b.y - (a.y + a.height + 6))).toBeLessThan(2);

  // Escape puts it away and hands the keyboard back to the name. So does a click anywhere else.
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await expect(name(page)).toBeFocused();
  await name(page).click();
  await expect(list(page)).toBeVisible();
  await page.mouse.click(40, 420);
  await expect(list(page)).toBeHidden();

  // Opening More shuts it, and opening it shuts More. Only one list is ever open.
  await name(page).click();
  await page.locator('#morebtn').click();
  await expect(list(page)).toBeHidden();
  await expect(page.locator('#more')).toBeVisible();
  await name(page).click();
  await expect(page.locator('#more')).toBeHidden();
  await expect(list(page)).toBeVisible();

  // Set up lives here now, and it opens the same card it always did.
  await row(page, 'Set up').click();
  await expect(list(page)).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Set up your plan' })).toBeVisible();
  await page.locator('#morebtn').click();
  await expect(page.locator('#more').getByRole('button', { name: /^Set up/ })).toHaveCount(0);
});

test('New plan starts another plan, goes to Set up, and leaves the first plan as it was', async ({ page }) => {
  await start(page);
  // Change the first plan, so it is plainly not the standard one.
  await page.keyboard.press('/');
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await page.keyboard.press('3');
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  await page.keyboard.press('Escape');
  const first = await plan(page);

  await name(page).click();
  await row(page, /^\+ New plan/).click();
  await expect(page.locator('#pname')).toHaveText('New plan');
  await expect(page.getByRole('heading', { name: 'Set up your plan' })).toBeVisible();
  await expect(page.locator('#toast')).toContainText('New plan is open. Your other plans are under the plan name.');
  // The new one is the standard plan with the same first fall. The first one is untouched.
  const fresh = await plan(page);
  expect(fresh.sem['APPH 1040']).not.toBe(3);
  expect(fresh.start).toBe(first.start);
  let store = await saved(page);
  expect(store.plans.filter(x => !x.del).map(x => x.name)).toEqual(['My plan', 'New plan']);
  expect(store.plans[0].p.sem).toEqual(first.sem);

  // Both are in the list, the new one marked. Now there is one to delete.
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();
  await name(page).click();
  await expect(list(page).locator('[data-plan]')).toHaveText([/^My plan/, /^New plan/]);
  await expect(row(page, /^New plan/)).toHaveAttribute('aria-current', 'true');
  await expect(row(page, 'Delete this plan')).toBeVisible();

  // Pressing a plan switches to it.
  await row(page, /^My plan/).click();
  await expect(page.locator('#pname')).toHaveText('My plan');
  expect((await plan(page)).sem['APPH 1040']).toBe(3);

  // A second new plan gets a name of its own.
  await name(page).click();
  await row(page, /^\+ New plan/).click();
  await expect(page.locator('#pname')).toHaveText('New plan 2');
  store = await saved(page);
  expect(store.plans.filter(x => !x.del).map(x => x.name)).toEqual(['My plan', 'New plan', 'New plan 2']);

  // All three are still there after a reload.
  await page.reload();
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  await name(page).click();
  await expect(list(page).locator('[data-plan]')).toHaveCount(3);
});

test('Rename, Make a copy and Delete this plan work from the list', async ({ page }) => {
  await start(page);

  // Rename turns its row into a box with the name in it, ready to type over. The list stays open while typing.
  await name(page).click();
  await row(page, 'Rename').click();
  const box = page.getByLabel('Rename this plan');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('My plan');
  await expect(list(page)).toBeVisible();
  await box.fill('Pre med try');
  await page.keyboard.press('Enter');
  await expect(list(page)).toBeHidden();
  await expect(page.locator('#pname')).toHaveText('Pre med try');
  expect((await saved(page)).plans[0].name).toBe('Pre med try');

  // Escape while typing leaves the name as it was.
  await name(page).click();
  await row(page, 'Rename').click();
  await page.getByLabel('Rename this plan').fill('Never mind');
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await expect(page.locator('#pname')).toHaveText('Pre med try');
  expect((await saved(page)).plans[0].name).toBe('Pre med try');

  // Make a copy opens the copy.
  await name(page).click();
  await row(page, 'Make a copy').click();
  await expect(page.locator('#pname')).toHaveText('Pre med try copy');
  expect((await saved(page)).plans.filter(x => !x.del).map(x => x.name)).toEqual(['Pre med try', 'Pre med try copy']);

  // Delete this plan takes the open one away, says so, and can be undone.
  await name(page).click();
  await row(page, 'Delete this plan').click();
  await expect(page.locator('#toast')).toContainText('Pre med try copy was deleted.');
  await expect(page.locator('#pname')).toHaveText('Pre med try');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#pname')).toHaveText('Pre med try copy');

  // Plan a masters still asks which one.
  await name(page).click();
  await row(page, 'Plan a masters').click();
  await expect(page.getByRole('heading', { name: 'Which masters?' })).toBeVisible();
});

test('a blank schedule started from Set up fills the new plan, and does not make a third', async ({ page }) => {
  await start(page);
  await page.keyboard.press('/');
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await page.keyboard.press('3');
  await page.keyboard.press('Escape');
  const first = await plan(page);

  await name(page).click();
  await row(page, /^\+ New plan/).click();
  // Changed on purpose on December 24, 2026, with the cut list (5 and 6): this pressed "Start a new schedule" in Set up and then "Give me a blank schedule". Both are gone.
  // On a plan nobody has touched, the credit button opens the box a new student gets, and with no credit added "Place classes myself" gives the same blank schedule.
  await page.locator('#side').getByRole('button', { name: 'Add my AP and other credit' }).click();
  await page.getByRole('button', { name: 'Place classes myself' }).click();
  await expect(page.locator('#pname')).toHaveText('New plan');
  // Every class of the new plan is waiting to be placed, and the first plan still has all of its own.
  await expect.poll(async () => (await saved(page)).plans.filter(x => !x.del).map(x => [x.name, Object.keys(x.p.out || {}).length > 0])).toEqual([['My plan', false], ['New plan', true]]);
  expect((await saved(page)).plans[0].p.sem).toEqual(first.sem);
});

// Found on December 25, 2026, on the walk after the cut list. A new student adds AP credit and places classes by hand, so the plan holds credit and nothing else yet.
// Planning a masters from there read a year off the name of the credit panel, and every card of the masters said "Fall NaN" and "Summer NaN".
test('a masters planned from a schedule that only has AP credit placed still gets a real first fall', async ({ page }) => {
  await openApp(page);
  // AP credit for MATH 1551, and every other class still on the list to place.
  await page.evaluate(() => { const p = window.__t.plan(); p.sem['MATH 1551'] = 0; window.__t.ACT.buildrest(); });
  expect(await page.evaluate(() => window.__t.m().cs.map(c => [c.code, c.t, !!c.done]))).toEqual([['MATH 1551', 0, true]]);
  await page.evaluate(() => { window.__t.ACT.mprog('bmems'); window.__t.ACT.shut(); });
  const made = await page.evaluate(() => { const p = window.__t.plan(); return { prog: p.prog, start: p.start, first: PROGS.bmems.fresh().start }; });
  expect(made.prog).toBe('bmems');
  expect(made.start, 'the masters keeps its own first fall').toBe(made.first);
  await page.evaluate(() => window.__t.go({ side: 'setup', sel: null, focus: null }));
  await expect(page.locator('#side')).toContainText(/You would finish in Summer \d{4}\./);
  await expect(page.locator('body')).not.toContainText('NaN');
  // A plan with classes in its semesters still sends the masters to the fall after its last one.
  await page.evaluate(() => { localStorage.clear(); });
  await openApp(page);
  await page.evaluate(() => { window.__t.plan().sem['MATH 1551'] = 0; window.__t.go({ sel: null }); });
  const last = await page.evaluate(() => { const p = window.__t.plan(), t = Math.max(...window.__t.m().cs.map(c => c.t)); return Plan.termName(p, t); });
  await page.evaluate(() => { window.__t.ACT.mprog('bmems'); window.__t.ACT.shut(); });
  expect(await page.evaluate(() => window.__t.plan().start)).toBe(+last.slice(-4) + (last[0] === 'F' ? 1 : 0));
});
