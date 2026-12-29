// The one browser test that opens the site on today's records.
//
// Every other browser test is handed the kept copy of the three record files, so a class the board really changed cannot fail a test of how the
// page works (tests/kept.js says why). That leaves one question nobody else asks: does the page still open and read right with the records as
// they are today? This asks it, on the second test server, the one that hands out today's files (playwright.config.js).
// It holds no class, name, hour or bullet of its own. It reads the records in data/2026 and checks that the page shows what they say.
const { test, expect, openApp, classesIn, problems, degreeHours } = require('./app');
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', '2026', f), 'utf8')), BME = read('bme.json'), NOTES = read('notes.json').classes;

test.use({ baseURL: `http://127.0.0.1:${(+process.env.PORT || 8123) + 1}` });

test('today\'s records: the page opens on them, lays out BME\'s own plan the way the record gives it, and marks nothing wrong', async ({ page }) => {
  await openApp(page);
  // It really is today's record the page was handed, class for class, and not the kept one.
  expect(await page.evaluate(() => window.BME_DATA.required.map(c => [c.code, c.hrs, c.std]))).toEqual(BME.required.map(c => [c.code, c.hrs, c.std]));
  expect(await page.evaluate(() => window.CLASS_NOTES)).toEqual(NOTES);
  // Each class sits in the semester the record gives it, and the header finds nothing wrong with the plan.
  for (let t = 1; t <= 8; t++) expect((await classesIn(page, t)).sort(), `semester ${t}`).toEqual(BME.required.filter(c => c.std === t).map(c => c.code).sort());
  expect(await problems(page)).toEqual([]);
  expect(await degreeHours(page)).toBe(BME.hours);
  await expect(page.locator('#hrs')).toContainText(String(BME.hours));
});

test('today\'s records: every class opens its card, with the name, the hours and the note the records hold', async ({ page }) => {
  test.setTimeout(240_000);
  await openApp(page);
  for (const c of BME.required.filter(c => c.title)) {
    await page.evaluate(code => window.__t.go({ sel: code, side: null, focus: null }), c.code);
    await expect(page.locator('#side h2'), c.code).toHaveText(c.code);
    await expect(page.locator('#side'), c.code).toContainText(`${c.title}. ${c.hrs} hr`);
    for (const bullet of (NOTES[c.code] || {}).d || []) await expect(page.locator('#side'), c.code).toContainText(bullet);
    if (c.note) await expect(page.locator('#side'), c.code).toContainText(c.note);
  }
});

// A class of the degree shows the record's hours on its own page too: the page a student gets by searching for a class that is not in the plan, or
// from the list of all classes. Until December 29, 2026 that page read its hours from the copy of Georgia Tech's class lists, which can be a term
// behind the record, so a class the board had corrected would have shown the new hours on its tile and the old ones on its own page.
// Here the page is handed today's record with one hour more on one class, the way it would be after such a correction. The class lists are left alone.
test('a class the record gives other hours than the class lists shows the record\'s hours on its tile, its card, in the total and on its own page', async ({ page }) => {
  const c = BME.required.find(c => c.title), text = fs.readFileSync(path.join(ROOT, 'app', 'data.js'), 'utf8'), line = text.split('\n').find(l => l.includes(`{"code": ${JSON.stringify(c.code)},`));
  expect(line, `the line of ${c.code} in app/data.js`).toContain(`"hrs": ${c.hrs},`);
  await page.route('**/data.js', route => route.fulfill({ contentType: 'text/javascript', body: text.replace(line, line.replace(`"hrs": ${c.hrs},`, `"hrs": ${c.hrs + 1},`)) }));
  await openApp(page);
  expect(await page.evaluate(code => window.BME_DATA.required.find(x => x.code === code).hrs, c.code)).toBe(c.hrs + 1);
  await expect(page.locator('#tot')).toHaveText(`of ${BME.hours + 1} hrs`);
  // Its card, from the tile in the plan.
  await page.evaluate(code => window.__t.go({ sel: code, side: null, focus: null }), c.code);
  await expect(page.locator('#side')).toContainText(`${c.title}. ${c.hrs + 1} hr`);
  // Its own page, the one the search and the list of all classes open.
  await page.evaluate(code => window.__t.go({ side: 'offer', open: code, sel: null }), c.code);
  await expect(page.locator('#side h2')).toHaveText(c.code);
  await expect(page.locator('#side .sub')).toContainText(`. ${c.hrs + 1} hrs.`);
  await expect(page.locator('#side .sub')).not.toContainText(`. ${c.hrs} hr`);
});

