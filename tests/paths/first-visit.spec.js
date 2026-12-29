// The first thing anyone sees. If this breaks, nothing else matters.
const { test, expect, openApp, header, problems, degreeHours, colorsDrawn, saved } = require('./app');

test('opens on the official plan with a clear first step', async ({ page }) => {
  await openApp(page);

  // The header says the whole degree is placed and in a working order.
  await expect(header(page).hours).toHaveText(String(await degreeHours(page)));
  await expect(header(page).status).toHaveText('Prereqs all set');
  expect(await problems(page)).toEqual([]);

  // A new visitor is offered the two ways to start.
  await expect(page.locator('#tour')).toBeVisible();
  await expect(page.locator('#tour').getByRole('button', { name: 'I already go to Tech' })).toBeVisible();
  await expect(page.locator('#tour').getByRole('button', { name: 'I am new' })).toBeVisible();

  // The 3D picture really drew. Eight semesters, and far more colors than a blank screen has.
  expect(await page.evaluate(() => window.__t.m().terms.filter(t => t >= 1 && t % 1 === 0))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(await colorsDrawn(page)).toBeGreaterThan(50);

  // Looking is not saving. Nothing is written until the student changes something.
  expect(await saved(page)).toBeNull();
});

test('the welcome card gives two ways in and a way to just look', async ({ page }) => {
  await openApp(page);
  const card = page.locator('#tour');
  await expect(card.getByRole('heading', { name: 'Plan your four years of BME' })).toBeVisible();
  await expect(card).toContainText('Behind this is Georgia Tech\u2019s standard plan.');
  await expect(card.getByRole('button', { name: 'I am new to Tech' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'I already go to Tech' })).toBeVisible();
  // And a way to see a finished plan first. tests/paths/example.spec.js follows that one.
  await expect(card.getByRole('button', { name: 'See an example plan' })).toBeVisible();

  // Changed on purpose on December 24, 2026, with the cut list (16): just looking used to get three short tips, with Next, Got it and Skip. Now it shows the plan and the line at the bottom,
  // and after that the page stays out of the way, even after a reload.
  await card.getByRole('button', { name: 'Just look around' }).click();
  await expect(card).toBeHidden();
  for (const name of ['Next', 'Got it', 'Skip']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(page.locator('#hint')).toHaveCSS('opacity', '1');
  await expect(page.locator('#hint')).toHaveText(/^(Move your cursor to open it up\.|Click a class to see what it needs\. Drag it to move it\.)$/);
  await page.reload();
  await page.waitForFunction(() => window.__t);
  await expect(card).toBeHidden();
});

test('the header keeps the everyday controls and puts the rest under More', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  const more = page.locator('#morebtn'), menu = page.locator('#more');

  // On screen: the plan, its status, search, the two views, lines, tiers, Build, Optimize and More.
  for (const name of ['My plan', 'Stack', 'Flat', 'Tiers', 'Build', 'Optimize', 'More']) await expect(page.locator('header').getByRole('button', { name, exact: name !== 'My plan' }).first(), name).toBeVisible();
  await expect(page.locator('#q')).toBeVisible();
  await expect(menu).toBeHidden();

  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  // Changed on purpose on December 24, 2026, with the cut list (1): GPA was the first row. It stays out of More until the plan has a finished semester or a saved grade, and this plan is new.
  await expect(menu.getByRole('button')).toHaveText([/^Classes/, /^Minors/, /^Work/, /^How it works/, 'Auto', 'Light', 'Dark']);
  // The last three are the light or dark choice, which tests/paths/look.spec.js covers.
  // Set up is not here any more. It is in the list under the plan name, which tests/paths/plans.spec.js covers.

  // Picking one opens it and puts the menu away.
  await menu.getByRole('button', { name: /^Classes/ }).click();
  await expect(page.getByRole('heading', { name: 'Classes', exact: true })).toBeVisible();
  await expect(menu).toBeHidden();

  // Escape closes the menu and leaves the card behind it alone. A click anywhere else closes it too.
  await more.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Classes', exact: true })).toBeVisible();
  await more.click();
  await page.mouse.click(300, 400);
  await expect(menu).toBeHidden();

  // It works from the keyboard. Enter on More opens it and Tab walks into it.
  await more.focus();
  await page.keyboard.press('Enter');
  // Changed on purpose on December 24, 2026, with the cut list (1): the first row was GPA. A plan with no finished semester and no grade has no GPA row,
  // so Tab lands on Classes. Classes is the card that is open, so one more Tab goes on to Minors and Enter opens that.
  await page.keyboard.press('Tab');
  await expect(page.locator('#classes')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#minors')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Minors', exact: true })).toBeVisible();
});

test('a class tile keeps one face, so its words never swap when a panel opens', async ({ page }) => {
  await openApp(page);
  const face = () => page.evaluate(() => ['BMED 2110', 'MATH 2551', 'Social Science 1'].map(id => window.__t.scene.face(id)));
  const atRest = await face();
  expect(atRest.every(Boolean)).toBe(true);

  // Pull the semester out, the way clicking its panel does. The tiles get much bigger and keep the same face.
  await page.evaluate(() => { window.__t.go({ focus: 3 }); });
  await page.waitForTimeout(400);
  expect(await face(), 'pulled out').toEqual(atRest);
  // Same when it goes back, when the stack is spread open, in the flat view, and when Build is switched on.
  await page.evaluate(() => { window.__t.go({ focus: null }); window.__t.scene.open(1); });
  expect(await face(), 'back in the stack').toEqual(atRest);
  await page.getByRole('button', { name: 'Flat', exact: true }).click();
  expect(await face(), 'flat view').toEqual(atRest);
  await page.getByRole('button', { name: 'Stack', exact: true }).click();
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  expect(await face(), 'building').toEqual(atRest);
});
