// Building from nothing, the part students found hardest: seeing what is left, why a class goes where it does,
// and what happens if it waits. The rules behind these are checked in tests/test-left.js. These check the screen.
const { test, expect, openApp, header, plan, classesIn, settle, saved, openPart } = require('./app');

// Start as a new student with nothing placed.
async function blankSchedule(page) {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'I am new' }).click();
  // Changed on purpose on December 24, 2026, with the cut list (6): this pressed "Give me a blank schedule" in the box "How do you want to start?". The box is gone. With no credit added, "Place classes myself" gives the same blank schedule.
  await page.getByRole('button', { name: 'Place classes myself' }).click();
  await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
  await settle(page);
}
const shelf = page => page.locator('#need');
const onShelf = (page, code) => shelf(page).locator(`.lk:has-text("${code}")`).first();
// What the app's own rules say, so these tests follow the catalog instead of repeating it.
const reasonFor = (page, id, t) => page.evaluate(([i, s]) => Guide.why(Guide.reason(Plan, window.__t.plan(), i), s), [id, t]);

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
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('CHEM 1211K is in semester 1.');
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
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('ENGL 1101 is in semester 2.');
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

  // The same from the shelf, and from another card such as Classes.
  // Changed on purpose on December 24, 2026, with the cut list (1): the other card was GPA. A blank schedule has no finished semester and no grade, so More has no GPA row to press.
  await onShelf(page, 'MATH 1552').click();
  await expect(page.locator('#side h2')).toHaveText('MATH 1552');
  await page.keyboard.press('Escape');
  await expect(buildCard(page)).toBeVisible();
  await page.locator('#morebtn').click();
  await expect(page.locator('#gpa')).toBeHidden();
  await page.locator('#classes').click();
  await expect(page.getByRole('heading', { name: 'Classes', exact: true })).toBeVisible();
  await page.locator('#side').getByRole('button', { name: 'Close', exact: true }).click();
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

// The owner, looking at this card on December 23, 2026: "back and next not necessary most people would know to tap", "Do not think the Chem 1211K and Math1551 detail is necessary",
// and of the classes under it, "it should be some sort of ranking showing which ones are hard and which ones are easier".
test('the Build card has no Back or Next, and lists the classes in the semester hardest first', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await buildButton(page).click();
  await expect(buildCard(page)).toBeVisible();
  await expect(page.locator('#side .bsem b')).toHaveText(/^Semester 1,/);

  // The name of the semester stands alone. The bars above it go to any semester with one tap.
  await expect(page.locator('#side .bsem button')).toHaveCount(0);
  await expect(page.locator('#side').getByRole('button', { name: /^(Back|Next|Earlier semester|Later semester)$/ })).toHaveCount(0);
  await page.locator('#side .ov [data-bt="3"]').click();
  await expect(page.locator('#side .bsem b')).toHaveText(/^Semester 3,/);
  await page.locator('#side .ov [data-bt="1"]').click();
  await expect(page.locator('#side .bsem b')).toHaveText(/^Semester 1,/);

  // How the semester feels is still there, without the sentence that named the hard classes. The semester does have one to say.
  const size = await page.evaluate(() => Guide.size(Plan, window.__t.m().cs, 1));
  expect(size.why.length).toBeGreaterThan(0);
  await expect(page.locator('#side .feel b')).toHaveText(size.word);
  // Changed on purpose on December 25, 2026: this read "hardest tier", and the sentence under "How is this decided?" has those two words since the hour bands.
  // What must stay off the Build card is the sentence that names the classes, which ends "in the hardest tier."
  await expect(page.locator('#side .feel')).not.toContainText('in the hardest tier.');
  await expect(page.locator('#side .feel')).not.toContainText(size.why[0]);

  // The classes under it run from the lowest average GPA to the highest, each with its colored bar. A spot with no class chosen has no GPA and comes last.
  const want = await page.evaluate(() => { const m = window.__t.m(); return m.cs.filter(c => c.t === 1 && !c.gone).sort((a, b) => (Plan.gpa(a.code) || 9) - (Plan.gpa(b.code) || 9) || m.rows[a.id] - m.rows[b.id]).map(c => ({ code: c.code, tier: m.tiers[c.id] || 0, gpa: Plan.gpa(c.code) || 0 })); });
  const chips = page.locator('#side .chips.rank button');
  await expect(chips).toHaveText(want.map(c => c.code));
  expect(want.map(c => c.gpa || 9)).toEqual(want.map(c => c.gpa || 9).slice().sort((a, b) => a - b));
  expect(want[0].tier).toBe(1);
  for (const [i, c] of want.entries()) {
    const bar = chips.nth(i).locator('.td');
    if (c.tier) await expect(bar).toHaveAttribute('title', `${['', 'Hardest', 'Middle', 'Easiest'][c.tier]} tier, ${c.gpa.toFixed(2)} average GPA`); else await expect(bar).toHaveCount(0);
  }
  await expect(page.locator('#side .rk')).toHaveText('Hardest first, by average GPA.');
  // A chip still opens its class.
  await chips.first().click();
  await expect(page.locator('#side h2')).toHaveText(want[0].code);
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
  // The narrow slot after semester 4 on the card is the summer. An empty summer has no panel of its own, so it gets one while it is the one being built.
  await page.locator('#side .ov [data-bt="4.5"]').click();
  await expect(page.locator('#side .bsem b')).toHaveText('Summer 2028');
  expect(await page.evaluate(() => window.__t.m().terms)).toContain(4.5);
  expect(await page.evaluate(() => window.__t.ui.focus), 'the pulled out panel follows').toBe(4.5);
  // The bar for semester 5 pulls that one out, and the summer that was left empty goes away again.
  await page.locator('#side .ov [data-bt="5"]').click();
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
  // The row along the bottom of the window has a box for each summer as well, so these look inside the card.
  const first = page.locator('#side').getByRole('button', { name: /^Summer \d{4}, 0 hours$/ }).first();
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
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toContainText(`is in ${name}.`);
  expect((await plan(page)).sem[id]).toBe(2.5);
  await expect(page.locator('#side').getByRole('button', { name: new RegExp(`^${name}, [1-9]\\d* hours$`) })).toBeVisible();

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

// Changed on purpose on December 25, 2026. This test held the line about waiting under Why here: nothing for APPH 1040, the classes that move with BMED 2110, and a
// later graduation for BMED 4000. The owner found the Why here part unnecessary ("i think for the most part the why here section is unnecesary") and, asked which of
// its lines to keep, said "nothing is necessary". So no class card has that part, the line about waiting, or the line about where the class can go.
test('a class card has no Why here part and says nothing about waiting', async ({ page }) => {
  await openApp(page);
  const pick = async code => { await page.keyboard.press('Escape'); await page.keyboard.press('/'); await page.keyboard.type(code); await page.keyboard.press('Enter'); await expect(page.locator('#side h2')).toHaveText(code); };
  for (const code of ['APPH 1040', 'BMED 2110', 'BMED 4000']) {
    await pick(code);
    await expect(page.locator('#side summary', { hasText: 'Why here' }), code).toHaveCount(0);
    await expect(page.locator('#wait'), code).toHaveCount(0);
    await page.evaluate(() => document.querySelectorAll('#side details').forEach(d => { d.open = true; }));
    await expect(page.locator('#side'), code).not.toContainText(/If it waits|It can wait|Anywhere from|four year plan has it|comes to \d+ hours/);
    // The first line still says where the class is.
    await expect(page.locator('#side'), code).toContainText(/You take it in semester \d\./);
  }
  // The parts that name the classes around it are still there.
  await pick('BMED 2110');
  await openPart(page, 'Take these first');
  await openPart(page, 'This opens up');
});

test('in a half built plan a class card counts the classes still on the list', async ({ page }) => {
  await blankSchedule(page);
  await onShelf(page, 'CHEM 1211K').click();
  await onShelf(page, 'CHEM 1211K').click(); // placed now, so this opens its card
  await expect(page.locator('#side h2')).toHaveText('CHEM 1211K');
  // Changed on purpose on December 25, 2026: this also read "Anywhere from semester 1 to semester 4 works." under Why here. That part is off the card.
  await expect(page.locator('#side summary', { hasText: 'Why here' })).toHaveCount(0);
  await expect(await openPart(page, 'This opens up')).toContainText('BMED 2110, CHEM 1315 and MSE 2001 need it, and are still on your list to place.');
  await expect(page.locator('#side')).not.toContainText('No other class needs it');
  // Changed on purpose on December 24, 2026, with the cut list (21): it used to say "It can wait until semester 2. Nothing else has to move."
  await expect(page.locator('#wait')).toHaveCount(0);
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
