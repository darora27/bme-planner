// Building from nothing, the part students found hardest: seeing what is left, why a class goes where it does,
// and what happens if it waits. The rules behind these are checked in tests/test-left.js. These check the screen.
const { test, expect, openApp, header, plan, classesIn, settle, saved, openPart } = require('./app');

// Start as a new student with nothing placed.
async function blankSchedule(page) {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'I am new' }).click();
  await page.getByRole('button', { name: 'Give me a blank schedule' }).click();
  await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
  await settle(page);
}
const shelf = page => page.locator('#need');
const onShelf = (page, code) => shelf(page).locator(`.lk:has-text("${code}")`).first();
// What the app's own rules say, so these tests follow the catalog instead of repeating it.
const reasonFor = (page, id, t) => page.evaluate(([i, s]) => Guide.why(Guide.reason(Plan, window.__t.plan(), i), s), [id, t]);
const waitFor = (page, id) => page.evaluate(i => Guide.waitText(Guide.wait(Plan, window.__t.plan(), i)), id);

test('the What is left shelf shows the whole degree and checks classes off as they get a semester', async ({ page }) => {
  await blankSchedule(page);
  const total = await page.evaluate(() => ({ classes: BME_DATA.required.length, hours: BME_DATA.required.reduce((a, c) => a + c.hrs, 0) }));

  await expect(shelf(page).getByRole('heading', { name: 'What is left' })).toBeVisible();
  await expect(shelf(page)).toContainText(`${total.classes} classes, ${total.hours} hours. Click one to add it to semester 1`);
  await expect(shelf(page).locator('.lg h3')).toHaveText([/^Math0 of 5$/, /^Science and engineering0 of 9$/, /^BMED core0 of 14$/, /^Electives0 of 8$/, /^General requirements0 of 9$/]);
  // Every required class is on it by name, and every kind of open spot.
  for (const code of await page.evaluate(() => BME_DATA.required.filter(c => c.title).map(c => c.code))) await expect(onShelf(page, code), code).toBeVisible();
  for (const spot of ['Depth elective', 'Breadth elective', 'Social science', 'Humanities', 'Poli Sci or US Hist']) await expect(onShelf(page, spot)).toBeVisible();

  // It sits under the semesters and beside the card, covering neither.
  const box = await shelf(page).boundingBox(), card = await page.locator('#side').boundingBox();
  expect(box.x + box.width, 'the shelf ends before the card starts').toBeLessThanOrEqual(card.x);
  expect(await shelf(page).evaluate(e => e.scrollWidth <= e.clientWidth), 'nothing is cut off sideways').toBe(true);
  const lowest = await page.evaluate(() => Math.max(...window.__t.m().terms.map(t => window.__t.scene.panelScreen(t)[1])));
  expect(lowest, 'the middle of every panel is above the shelf').toBeLessThan(box.y);

  // A class that is ready goes into the semester being built with one click, and gets its check.
  await expect(onShelf(page, 'CHEM 1211K')).not.toHaveClass(/wait|done/);
  await onShelf(page, 'CHEM 1211K').click();
  await expect(page.locator('#toast')).toContainText('CHEM 1211K is in semester 1.');
  expect(await classesIn(page, 1)).toEqual(['CHEM 1211K']);
  await expect(onShelf(page, 'CHEM 1211K')).toHaveClass(/done/);
  await expect(shelf(page)).toContainText(`${total.classes - 1} classes, ${total.hours - 4} hours`);
  await expect(shelf(page).locator('.lg h3').nth(1)).toHaveText(/1 of 9$/);

  // A class that is not ready says why and stays on the list.
  await expect(onShelf(page, 'MATH 1552')).toHaveClass(/wait/);
  await expect(onShelf(page, 'BMED 2110')).toHaveClass(/wait/);
  await onShelf(page, 'BMED 2110').click();
  await expect(page.locator('#toast')).toContainText('BMED 2110 cannot go in semester 1 yet.');
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();
  expect((await plan(page)).out['BMED 2110'], 'still waiting to be placed').toBeTruthy();

  // Add all checks off the suggested set, and moving to the next semester changes what is ready.
  await page.getByRole('button', { name: /^Add all \d+$/ }).click();
  await expect(shelf(page).locator('.lk.done')).toHaveCount((await classesIn(page, 1)).length);
  await page.getByRole('button', { name: 'On to semester 2' }).click();
  await expect(shelf(page)).toContainText('Click one to add it to semester 2');
  await expect(onShelf(page, 'MATH 1552'), 'MATH 1551 is in semester 1 now, so MATH 1552 is ready').not.toHaveClass(/wait/);
  await expect(onShelf(page, 'BMED 2110'), 'it also needs MATH 1552, so it still waits').toHaveClass(/wait/);

  // The shelf belongs to building. Close the card and it goes away, open it and it is back.
  await page.locator('#side').getByRole('button', { name: 'Close' }).click();
  await expect(shelf(page)).toBeHidden();
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await expect(shelf(page)).toBeVisible();
});

test('a class can be dragged from the shelf onto a semester', async ({ page }) => {
  await blankSchedule(page);
  const from = await onShelf(page, 'ENGL 1101').boundingBox(), to = await page.evaluate(() => window.__t.scene.panelScreen(2));
  await page.mouse.move(from.x + 30, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 45, from.y - 10, { steps: 3 });
  await page.mouse.move(to[0], to[1], { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#toast')).toContainText('ENGL 1101 is in semester 2.');
  expect((await plan(page)).sem['ENGL 1101']).toBe(2);
  expect((await saved(page)).plans.find(x => !x.del).p.sem['ENGL 1101']).toBe(2);
});

test('once every class has a semester the shelf becomes the list of the whole degree', async ({ page }) => {
  await blankSchedule(page);
  for (let semester = 1; semester <= 8; semester++) {
    await page.getByRole('button', { name: /^Add all \d+$/ }).click();
    if (semester < 8) await page.getByRole('button', { name: `On to semester ${semester + 1}` }).click();
  }
  await expect(header(page).status).toHaveText('Prereqs all set');
  await expect(shelf(page).getByRole('heading', { name: 'Your degree' })).toBeVisible();
  await expect(shelf(page)).toContainText('Every class has a semester. Click one to see it or move it.');
  await expect(shelf(page).locator('.lk:not(.done)')).toHaveCount(0);
  await expect(shelf(page).locator('.lg h3')).toHaveText([/5 of 5$/, /9 of 9$/, /14 of 14$/, /8 of 8$/, /9 of 9$/]);
});

// ---------- Build is a switch. It can be turned on at any time, it stays on while you click around, and off is the plain view.
const buildButton = page => page.getByRole('button', { name: 'Build', exact: true });
const buildCard = page => page.getByRole('heading', { name: 'Build your schedule' });

test('Build switches on for a finished plan and stays on while classes are opened and closed', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await page.locator('#tour').getByRole('button', { name: 'Skip' }).click();
  const before = await plan(page);

  // It is there from the start, switched off, with nothing extra on screen.
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#side')).toBeHidden();
  await expect(shelf(page)).toBeHidden();

  await buildButton(page).click();
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(buildCard(page)).toBeVisible();
  await expect(shelf(page).getByRole('heading', { name: 'Your degree' })).toBeVisible();
  await settle(page);

  // Open a class from the 3D view. Its card shows, the shelf stays, and closing the card goes back to building.
  const tile = await page.evaluate(() => window.__t.scene.screen('BMED 2110'));
  await page.mouse.click(tile[0], tile[1]);
  await expect(page.locator('#side h2')).toHaveText('BMED 2110');
  await expect(shelf(page)).toBeVisible();
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#side').getByRole('button', { name: 'Close' }).click();
  await expect(buildCard(page)).toBeVisible();

  // The same from the shelf, and from another card such as GPA.
  await onShelf(page, 'MATH 1552').click();
  await expect(page.locator('#side h2')).toHaveText('MATH 1552');
  await page.keyboard.press('Escape');
  await expect(buildCard(page)).toBeVisible();
  await page.locator('#morebtn').click();
  await page.locator('#gpa').click();
  await expect(page.getByRole('heading', { name: 'GPA', exact: true })).toBeVisible();
  await page.locator('#side').getByRole('button', { name: 'Close' }).click();
  await expect(buildCard(page)).toBeVisible();

  // A click on the empty background does not throw you out.
  await page.mouse.click(40, 110);
  await expect(buildCard(page)).toBeVisible();
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'true');

  // Switch it off and it is the plain view again, with the plan untouched.
  await buildButton(page).click();
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#side')).toBeHidden();
  await expect(shelf(page)).toBeHidden();
  expect(await page.evaluate(() => [window.__t.ui.sel, window.__t.ui.focus])).toEqual([null, null]);
  expect(await plan(page)).toEqual(before);

  // The X on the build card and Escape switch it off too.
  await buildButton(page).click();
  await page.locator('#side').getByRole('button', { name: 'Close' }).click();
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'false');
  await buildButton(page).click();
  await page.keyboard.press('Escape');
  await expect(buildButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(shelf(page)).toBeHidden();
});

test('while building a finished plan, a class can be taken out, put somewhere else, and a new one added', async ({ page }) => {
  await openApp(page);
  await buildButton(page).click();
  await settle(page);

  // Take a class out. It goes back on the shelf and the build card moves to the semester it came from.
  await onShelf(page, 'APPH 1040').click();
  await page.getByRole('button', { name: 'Take it out for now' }).click();
  await expect(shelf(page)).toContainText('1 class, 2 hours. Click one to add it to semester 2');
  await expect(buildCard(page)).toBeVisible();
  await expect(header(page).status).toHaveText('1 left to place');

  // Go to another semester on the card and place it there from the shelf.
  await page.locator('#side [data-bt="3"]').click();
  await expect(shelf(page)).toContainText('Click one to add it to semester 3');
  await onShelf(page, 'APPH 1040').click();
  expect((await plan(page)).sem['APPH 1040']).toBe(3);
  await expect(shelf(page).getByRole('heading', { name: 'Your degree' })).toBeVisible();
  await expect(buildButton(page), 'placing the last class does not end building').toHaveAttribute('aria-pressed', 'true');

  // Add a class that is on no list, into the semester the card is on.
  await page.locator('#side summary', { hasText: 'Add a class that is not listed' }).click();
  await page.locator('#xn').fill('VIP 3601');
  await page.locator('#xh').fill('1');
  await page.locator('#side').getByRole('button', { name: 'Add', exact: true }).click();
  const p = await plan(page), extra = p.extra.find(x => x.name === 'VIP 3601');
  expect(extra, 'the class was added').toBeTruthy();
  expect(p.sem[extra.id], 'in the semester the build card is on').toBe(3);
  await expect(buildCard(page)).toBeVisible();
});

test('clicking a semester while building makes it the one being built', async ({ page }) => {
  await blankSchedule(page);
  await page.getByRole('button', { name: /^Add all \d+$/ }).click();
  await settle(page);
  // Semester 4 is empty. Click its panel and the card and the shelf both move to it.
  const panel = await page.evaluate(() => window.__t.scene.panelScreen(4));
  await page.mouse.click(panel[0], panel[1] + 30);
  await expect(page.locator('#side .bsem b')).toHaveText(/^Semester 4,/);
  await expect(shelf(page)).toContainText('Click one to add it to semester 4');
  // Next on the card goes to the summer. An empty summer has no panel of its own, so it gets one while it is the one being built.
  await page.locator('#side').getByRole('button', { name: 'Later semester' }).click();
  await expect(page.locator('#side .bsem b')).toHaveText('Summer 2028');
  expect(await page.evaluate(() => window.__t.m().terms)).toContain(4.5);
  expect(await page.evaluate(() => window.__t.ui.focus), 'the pulled out panel follows').toBe(4.5);
  // Next again pulls out semester 5, and the summer that was left empty goes away again.
  await page.locator('#side').getByRole('button', { name: 'Later semester' }).click();
  await expect(page.locator('#side .bsem b')).toHaveText(/^Semester 5,/);
  expect(await page.evaluate(() => window.__t.ui.focus)).toBe(5);
  expect(await page.evaluate(() => window.__t.m().terms)).not.toContain(4.5);
});

test('a summer can be built from the card, and its panel stays once it holds a class', async ({ page }) => {
  await blankSchedule(page);
  const panels = () => page.evaluate(() => window.__t.m().terms);
  expect(await panels(), 'no summer panels to start with').toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

  // The row of bars on the card has a narrow slot for each summer, between the semesters around it.
  const slots = page.locator('#side .ov button');
  await expect(slots).toHaveCount(11);
  await expect(page.locator('#side .ov button.su')).toHaveCount(3);
  const first = page.getByRole('button', { name: /^Summer \d{4}, 0 hours$/ }).first();
  const name = (await first.getAttribute('aria-label')).split(',')[0];
  await first.click();
  await expect(page.locator('#side .bsem b')).toHaveText(name);
  await expect(shelf(page)).toContainText(`Click one to add it to ${name}`);
  expect(await panels(), 'the summer being built has a panel to drop classes on').toEqual([1, 2, 2.5, 3, 4, 5, 6, 7, 8]);

  // Leave it empty and it goes away again.
  await page.locator('#side [data-bt="3"]').click();
  expect(await panels()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

  // Put a class in it. Only classes that run in summer and need nothing first are offered.
  await first.click();
  const ready = shelf(page).locator('.lk[data-place]:not(.wait)').first();
  const id = await ready.getAttribute('data-place');
  await ready.click();
  await expect(page.locator('#toast')).toContainText(`is in ${name}.`);
  expect((await plan(page)).sem[id]).toBe(2.5);
  await expect(page.getByRole('button', { name: new RegExp(`^${name}, [1-9]\\d* hours$`) })).toBeVisible();

  // Now the panel stays, on other semesters and with Build switched off.
  await page.locator('#side [data-bt="3"]').click();
  expect(await panels()).toContain(2.5);
  await page.locator('#build').click();
  await expect(page.locator('#build')).toHaveAttribute('aria-pressed', 'false');
  expect(await panels()).toContain(2.5);
});

test('every suggestion says who needs the class and how long it can wait', async ({ page }) => {
  await blankSchedule(page);
  const rows = page.locator('#side .sug .k.add[data-place]');
  const ids = await rows.evaluateAll(list => list.map(b => b.dataset.place));
  expect(ids.length).toBeGreaterThan(3);
  for (const id of ids) await expect(page.locator(`#side .sug [data-place="${id}"] small`).first(), id).toContainText(await reasonFor(page, id, 1));
  // One of them spelled out, so a change in wording is seen by a person.
  await expect(page.locator('#side .sug [data-place="CHEM 1211K"]')).toContainText('BMED 2110 and 2 more need it first. It can wait until semester 4.');
  // How hard it runs is the colored bar alone. The word is only there on hover and for a screen reader.
  await expect(page.locator('#side .sug [data-place="CHEM 1211K"]')).not.toContainText(/tier/i);
  await expect(page.locator('#side .sug [data-place="CHEM 1211K"] .td')).toHaveAttribute('title', 'Hardest tier');

  // Place a class later than the ones still on the list allow, and the app says so right away.
  await page.locator('#side [data-bt="8"]').click();
  await onShelf(page, 'CHEM 1211K').click();
  await expect(page.locator('#toast')).toContainText('CHEM 1211K is in semester 8. Classes still on your list need it sooner than that, so you would finish late.');
});

test('a class card says what happens if the class waits a semester', async ({ page }) => {
  await openApp(page);
  const pick = async code => { await page.keyboard.press('Escape'); await page.keyboard.press('/'); await page.keyboard.type(code); await page.keyboard.press('Enter'); await expect(page.locator('#side h2')).toHaveText(code); };

  // Nothing depends on it. The answer sits under Move it, which stays open from one class to the next.
  await pick('APPH 1040');
  await expect(page.locator('#wait')).toBeHidden();
  await openPart(page, 'Move it');
  await expect(page.locator('#wait')).toBeVisible();
  await expect(page.locator('#wait')).toHaveText('It can wait until semester 3. Nothing else has to move.');

  // Other classes have to move with it.
  await pick('BMED 2110');
  await expect(page.locator('#wait')).toBeVisible();
  await expect(page.locator('#wait')).toHaveText(await waitFor(page, 'BMED 2110'));
  await expect(page.locator('#wait')).toContainText('If it waits until semester 4, BMED 2250 and BMED 2310 move later too');
  await expect(page.locator('#wait')).not.toHaveClass(/slip/);

  // Graduation moves, and that one is colored as a warning.
  await pick('BMED 4000');
  await expect(page.locator('#wait')).toHaveText('If it waits until semester 9, you finish in Fall 2030 instead of Spring 2030.');
  await expect(page.locator('#wait')).toHaveClass(/slip/);

  // Credit is not a question of waiting.
  await openPart(page, 'Change it');
  await page.getByRole('button', { name: 'I have AP or transfer credit' }).click();
  await expect(page.locator('#wait')).toHaveCount(0);
});

test('in a half built plan a class card counts the classes still on the list', async ({ page }) => {
  await blankSchedule(page);
  await onShelf(page, 'CHEM 1211K').click();
  await onShelf(page, 'CHEM 1211K').click(); // placed now, so this opens its card
  await expect(page.locator('#side h2')).toHaveText('CHEM 1211K');
  await expect(await openPart(page, 'Move it')).toContainText('Anywhere from semester 1 to semester 4 works.');
  await expect(await openPart(page, 'This opens up')).toContainText('BMED 2110, CHEM 1315 and MSE 2001 need it, and are still on your list to place.');
  await expect(page.locator('#side')).not.toContainText('No other class needs it');
  await expect(page.locator('#wait')).toHaveText('It can wait until semester 2. Nothing else has to move.');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the list folds into the build card and still places classes', async ({ page }) => {
    await blankSchedule(page);
    await expect(shelf(page)).toBeHidden();
    const fold = page.locator('#side details.lf');
    await expect(fold.locator('summary')).toHaveText(/^What is left, \d+ classes$/);
    await fold.locator('summary').tap();
    await fold.locator('.lk:has-text("CHEM 1211K")').tap();
    expect(await classesIn(page, 1)).toEqual(['CHEM 1211K']);
    // It stays open, so the student can keep going down the list.
    await expect(fold).toHaveAttribute('open', '');
    await expect(fold.locator('.lk.done:has-text("CHEM 1211K")')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });
});
