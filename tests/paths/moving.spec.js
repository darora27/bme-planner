// Moving classes around: by mouse, by keyboard, and taking it back.
const { test, expect, openApp, header, problems, plan, saved, dragClass, settle, openPart } = require('./app');

test('dragging a class to another semester moves it and nothing else', async ({ page }) => {
  await openApp(page);
  const before = (await plan(page)).sem;
  expect(before['APPH 1040']).toBe(2);

  await dragClass(page, 'APPH 1040', 3);

  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  const after = (await plan(page)).sem;
  expect(after).toEqual({ ...before, 'APPH 1040': 3 }); // when something moves, everything else holds still
  await expect(header(page).status).toHaveText('Prereqs all set');

  // It was saved the moment it happened.
  expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(3);
});

test('a move that cannot work is refused and says why', async ({ page }) => {
  await openApp(page);
  const before = await plan(page);

  // MATH 1552 is in semester 2 and needs MATH 1551 first, so MATH 1551 cannot go to semester 6.
  await dragClass(page, 'MATH 1551', 6);

  await expect(page.locator('#toast')).toContainText('MATH 1551 cannot go in semester 6. MATH 1552 needs it first.');
  expect(await plan(page)).toEqual(before);
  expect(await problems(page)).toEqual([]);
});

test('undo and redo work from the buttons and from the keyboard', async ({ page }) => {
  await openApp(page);
  const at = async () => (await plan(page)).sem['APPH 1040'];
  const undo = page.getByRole('button', { name: 'Undo' }), redo = page.getByRole('button', { name: 'Redo' });
  // With nothing to take back yet, the header does not show the buttons at all.
  await expect(undo).toBeHidden();
  await expect(redo).toBeHidden();

  await dragClass(page, 'APPH 1040', 3);
  expect(await at()).toBe(3);
  await expect(undo).toBeEnabled();

  await undo.click();
  expect(await at()).toBe(2);
  await expect(redo).toBeEnabled();

  await redo.click();
  expect(await at()).toBe(3);

  await page.keyboard.press('Escape'); // put the keyboard back on the page, away from the buttons
  await page.keyboard.press('Control+z');
  expect(await at()).toBe(2);
  await page.keyboard.press('Control+Shift+z');
  expect(await at()).toBe(3);

  // Whatever was undone and redone, the saved copy matches what is on screen.
  expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(3);
});

test('a class can be found, moved and put back with the keyboard alone', async ({ page }) => {
  await openApp(page);

  // Slash jumps to the search box. Enter picks the first match and opens its card.
  await page.keyboard.press('/');
  await expect(page.locator('#q')).toBeFocused();
  await page.keyboard.type('APPH 1040');
  await expect(page.locator('#res')).toContainText('Foundations of Health');
  await page.keyboard.press('Enter');
  await expect(page.locator('#side')).toContainText('APPH 1040');

  // With a class picked, a number key sends it to that semester.
  await page.keyboard.press('3');
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  expect((await plan(page)).sem['APPH 1040']).toBe(3);

  // The row along the bottom can be reached with Tab. Each box says where the class works, and Enter on one moves the class there.
  await settle(page);
  const four = page.locator('#rail button[data-t="4"]');
  await expect(page.locator('#rail button[data-t="3"]')).toHaveAccessibleName(/^Semester 3, .*, here now$/);
  await expect(four).toHaveAccessibleName(/^Semester 4, .*, works$/);
  for (let i = 0; i < 60 && !(await four.evaluate(b => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(four).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 4.');
  expect((await plan(page)).sem['APPH 1040']).toBe(4);
  await expect(four, 'the keyboard stays on the box after the move').toBeFocused();
  await expect(four).toHaveAccessibleName(/^Semester 4, .*, here now$/);

  // Escape closes the card.
  await page.keyboard.press('Escape');
  await expect(page.locator('#side')).toBeHidden();
});
