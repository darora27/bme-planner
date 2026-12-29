// The plan survives everything (rule 4 in CLAUDE.md). Reloads, old saved plans, and broken saved data.
const { test, expect, openApp, header, problems, plan, saved, degreeHours, SAVE_KEY } = require('./app');

// Put something in the browser's storage before the app loads, the way an earlier visit would have left it.
// The marker makes sure it happens once, so a reload during the test keeps what the app saved since.
const leaveBehind = (page, value) => page.addInitScript(([key, v]) => {
  if (sessionStorage.getItem('left-behind')) return;
  sessionStorage.setItem('left-behind', '1');
  localStorage.setItem(key, v);
}, [SAVE_KEY, value]);

test('the plan is still there after a reload', async ({ page }) => {
  await openApp(page);

  // Change something, so there is a plan worth keeping.
  await page.keyboard.press('/');
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await page.keyboard.press('3');
  // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  const before = await plan(page);
  expect(before.sem['APPH 1040']).toBe(3);

  await page.reload();
  await page.waitForFunction(() => window.__t);

  expect(await plan(page)).toEqual(before);
  await expect(page.locator('#pname')).toHaveText('My plan');
  await expect(header(page).status).toHaveText('Prereqs all set');
});

test('a plan saved by an older version still opens and gets repaired', async ({ page }) => {
  // An early save: only three fields, a class that no longer exists, and most of the degree missing.
  const old = { cur: 'main', plans: [{ id: 'main', name: 'Sophomore year idea', p: { sem: { 'BMED 1000': 1, 'CHEM 1211K': 1, 'MATH 1551': 2, 'GONE 9999': 3 }, pick: {}, extra: [] } }] };
  await leaveBehind(page, JSON.stringify(old));
  await openApp(page);

  await expect(page.locator('#pname')).toHaveText('Sophomore year idea');
  const p = await plan(page);
  expect(p.sem['MATH 1551'], 'what the student chose is kept').toBe(2);
  expect(p.sem['GONE 9999'], 'a class that is not in the catalog is dropped').toBeUndefined();

  // Every class in the degree is somewhere again, either in a semester or on the list to place.
  const required = await page.evaluate(() => window.BME_DATA.required.map(c => c.code));
  const somewhere = new Set([...Object.keys(p.sem), ...Object.keys(p.out)]);
  expect(required.filter(code => !somewhere.has(code))).toEqual([]);
  await expect(header(page).hours).toHaveText(String(await degreeHours(page)));

  // The old plan had MATH 1551 in the same semester as MATH 1552, and the app says so instead of hiding it.
  expect(await problems(page)).toEqual(['MATH 1552']);
  await expect(header(page).status).toHaveText('1 problem');
});

for (const [what, value] of [
  ['text that is not a plan at all', 'not json {{{'],
  ['a save with no plans in it', JSON.stringify({ plans: [] })],
  ['a save whose plan is empty', JSON.stringify({ cur: 'x', plans: [{ id: 'x', name: 'Mine', p: null }] })],
]) {
  test(`broken saved data does not break the page: ${what}`, async ({ page }) => {
    await leaveBehind(page, value);
    await openApp(page);

    // The student gets a whole, working plan to start from.
    await expect(header(page).hours).toHaveText(String(await degreeHours(page)));
    await expect(header(page).status).toHaveText('Prereqs all set');

    // And the app still saves from here on.
    await page.keyboard.press('/');
    await page.keyboard.type('APPH 1040');
    await page.keyboard.press('Enter');
    await page.keyboard.press('3');
    // Changed on purpose on December 25, 2026, with the cut list (32): this message is read out by a screen reader and no longer shown, so the test reads the line it is read from.
    await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
    expect((await saved(page)).plans.find(x => !x.del).p.sem['APPH 1040']).toBe(3);
  });
}

// ---------- a plan as a file: a backup that does not depend on this browser, and the way to another device
const fs = require('fs');
const moveAndSave = async page => {
  await page.keyboard.press('/');
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await page.keyboard.press('3');
  await expect(page.locator('#said')).toHaveText('APPH 1040 moved to semester 3.');
  await page.keyboard.press('Escape');
  await page.locator('#plans').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save to a file' }).click();
  return download;
};
const openFile = async (page, file) => {
  await page.locator('#plans').click();
  const picker = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (await picker).setFiles(file);
};

test('a plan saved to a file opens on another device', async ({ page, browser, baseURL }) => {
  await openApp(page);
  const download = await moveAndSave(page);
  expect(download.suggestedFilename()).toBe('My plan.bmeplan.json');
  const text = fs.readFileSync(await download.path(), 'utf8'), file = JSON.parse(text);
  expect(file).toMatchObject({ app: 'bme-planner', version: 1, name: 'My plan' });
  expect(file.plan.sem['APPH 1040']).toBe(3);
  await expect(page.locator('#toast')).toContainText('Saved as My plan.bmeplan.json.');

  // Another device is a browser that has never seen this plan. It needs the same guard, so it is set up the same way.
  const other = await browser.newContext({ baseURL }), there = await other.newPage(), outside = [];
  await other.route('**/*', route => { const url = route.request().url(); if (url.startsWith(baseURL + '/') || /^(data|blob):/.test(url)) return route.continue(); outside.push(url); return route.abort(); });
  await openApp(there);
  expect((await plan(there)).sem['APPH 1040'], 'the other device starts on the official plan').toBe(2);
  await openFile(there, { name: 'My plan.bmeplan.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(there.locator('#toast')).toContainText('My plan is open.');
  expect(await plan(there)).toEqual(await plan(page));
  // It is kept there from now on, and the plan that was already there is not lost.
  const kept = await saved(there);
  expect(kept.plans.filter(x => !x.del).length).toBe(2);
  expect(kept.plans.find(x => x.id === kept.cur).p.sem['APPH 1040']).toBe(3);
  expect(outside, 'the other device asked no outside site for anything').toEqual([]);
  await other.close();
});

for (const [what, body, message] of [
  ['some other JSON', '{"hello": 1}', 'That file is not a plan saved from this planner.'],
  ['a plan file with nothing usable in it', '{"app": "bme-planner", "version": 1, "plan": []}', 'That file is not a plan saved from this planner.'],
  ['a file cut off halfway', '{"app": "bme-planner", "version": 1, "plan": {"sem": {"BMED 10', 'That file is not a plan saved from this planner.'],
]) {
  test(`a file that is not a plan is turned away: ${what}`, async ({ page }) => {
    await openApp(page);
    const before = await plan(page);
    await openFile(page, { name: 'something.json', mimeType: 'application/json', buffer: Buffer.from(body) });
    await expect(page.locator('#toast')).toContainText(message);
    expect(await plan(page)).toEqual(before);
    await expect(page.locator('#pname')).toHaveText('My plan');
  });
}

test('a plan file with odd things in it is repaired, not trusted', async ({ page }) => {
  await openApp(page);
  // Someone edits the file by hand: a class that does not exist, a semester that makes no sense, and a field of the wrong kind.
  const odd = { app: 'bme-planner', version: 1, name: '<b>Edited</b> by hand', plan: { sem: { 'BMED 1000': 1, 'GONE 9999': 2, 'CHEM 1211K': 'soon' }, pick: 7, extra: 'x', rules: null } };
  await openFile(page, { name: 'edited.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(odd)) });
  await expect(page.locator('#pname')).toHaveText('<b>Edited</b> by hand'); // shown as plain words, never run as markup
  const p = await plan(page);
  expect(p.sem['GONE 9999']).toBeUndefined();
  const required = await page.evaluate(() => window.BME_DATA.required.map(c => c.code)), somewhere = new Set([...Object.keys(p.sem), ...Object.keys(p.out)]);
  expect(required.filter(code => !somewhere.has(code)), 'every class in the degree is somewhere').toEqual([]);
  for (const t of Object.values(p.sem)) expect(typeof t).toBe('number');
});
