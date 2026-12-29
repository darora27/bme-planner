// The board's page, clicked through in a real browser the way a board member would use it.
//
// It is not the planner, so it does not use the planner's shared setup. Each test gets its own copy of the whole project in a folder of its own and
// its own board page on top of that copy, so nothing here can touch the real records and the tests cannot get in each other's way.
// A save in the real page runs every rule test on a copy first. Here a few quick ones stand in, so a test takes seconds. tests/test-board.js holds the rest.
//
// No class, name, bullet or rating is typed into this file. A board member will change those with this very page, and a test that held today's
// words would then fail for a change that was right. Each test reads what the copy's records hold and works from that.
const base = require('@playwright/test'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), B = require('../../tools/board.js'), { expect } = base;
const QUICK = ['test-catalog.js', 'test-data.js', 'test-live.js', 'test-old-plans.js', 'test-ratings.js'];
const LINK = 'https://bme.gatech.edu/current-students-faculty/undergrad-resources/prerequisite-charts';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const test = base.test.extend({
  board: async ({ page }, use) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-board-spec-')); require('../board-copy.js')(ROOT, dir);
    const b = await B.open(dir, { port: 0, tests: QUICK }), outside = [], errors = [], read = f => fs.readFileSync(path.join(dir, f), 'utf8');
    // What the copy's records hold, and from them: a class to change, a class it could be told to need, a note, a rating.
    const s = b.state(), req = code => s.bme.required.find(c => c.code === code);
    // A class that could name one more class it already needs by way of another, so the change is true to the catalog and no rule has a reason to object.
    const far = c => c.before.flatMap(x => (req(x) || { before: [] }).before).find(x => !c.before.includes(x) && !c.with.includes(x));
    const cls = s.bme.required.find(c => c.title && far(c)), other = req(far(cls));
    const noted = Object.keys(s.notes.classes).find(c => (s.notes.classes[c].d || []).length >= 2 && (s.notes.classes[c].d || []).length <= 3), rated = s.ratings.rows.find(r => r.time !== '');
    // The same guard the planner's tests have: the page may ask no other site for anything, and may report no error.
    page.on('request', r => { if (!r.url().startsWith(b.url + '/')) outside.push(r.url()); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(b.url);
    await expect(page.getByRole('heading', { name: 'What do you want to change?' })).toBeVisible();
    await use({ dir, url: b.url, read, s, cls, other, depth: s.bme.depth[0], noted, note: s.notes.classes[noted], rated, up: rated.time === '5' ? '4' : String(+rated.time + 1), today: s.today });
    await b.close(); fs.rmSync(dir, { recursive: true, force: true });
    expect(outside, 'the board page asked another site for something').toEqual([]);
    expect(errors, 'the board page reported an error').toEqual([]);
  },
});
// From the list of classes, find one and open it. openClass starts from the first screen.
const pickClass = async (page, code) => { await page.getByPlaceholder('Find a class').fill(code); await page.getByRole('button', { name: new RegExp('^' + esc(code)) }).click(); await expect(page.getByRole('heading', { name: code })).toBeVisible(); };
const openClass = async (page, code) => { await page.getByRole('button', { name: /^Classes/ }).click(); await pickClass(page, code); };
const openNote = async (page, code) => { await page.getByRole('button', { name: /^Notes/ }).click(); await page.getByRole('button', { name: new RegExp('^' + esc(code)) }).click(); await expect(page.getByRole('heading', { name: code })).toBeVisible(); };
// A row of the first screen, by the name at its left.
const row = (page, name) => page.locator('.bd-row', { has: page.locator('b', { hasText: new RegExp('^' + name + '$') }) });
const saved = page => expect(page.getByText('Saved to your folder.').first()).toBeVisible({ timeout: 60_000 });

test('the first screen says what can be changed here, what cannot yet, and that nothing goes online', async ({ page, board }) => {
  for (const name of ['Classes', 'Notes', 'Ratings']) await expect(page.getByRole('button', { name: new RegExp('^' + name) })).toContainText('Open');
  for (const name of ['Minors', 'Dates', 'Rule numbers']) { await expect(page.getByRole('button', { name: new RegExp('^' + name) })).toHaveCount(0); await expect(row(page, name)).toContainText('Not yet'); }
  await expect(row(page, 'Classes')).toContainText(`${board.s.bme.required.length} required classes and spots, ${board.s.bme.depth.length} depth electives`);
  await expect(row(page, 'Class times')).toContainText(/Last read [A-Z][a-z]+ \d+, \d{4}/);
  await expect(page.locator('.bd-note')).toContainText('It is not on the website until the project is published.');
  await expect(page.locator('.bd-top')).toContainText('On this computer');
  // Nothing is waiting, so there is nothing to review and nothing to undo.
  await expect(page.getByRole('button', { name: 'Review' })).toHaveCount(0); await expect(page.getByRole('button', { name: 'Undo the last save' })).toHaveCount(0);
});

test('a class is told to need one more class first: the review says it back, asks for the official page, and save writes the record and the page\'s file', async ({ page, board }) => {
  const { cls, other } = board, was = { rec: board.read('data/2026/bme.json'), app: board.read('app/data.js'), lock: board.read('tests/catalog.lock.json') };
  await openClass(page, cls.code);
  await expect(page.getByLabel('Name')).toHaveValue(cls.title);
  for (const code of cls.before) await expect(page.locator('.bd-chip', { hasText: code })).toBeVisible();
  await expect(page.getByLabel('Semester in the official plan')).toHaveValue(String(cls.std));
  // Typed in small letters, the way a person might.
  const add = page.getByLabel('Add a class to has to be finished first'); await add.fill(other.code.toLowerCase()); await add.press('Enter');
  await expect(page.locator('.bd-chip.bd-new')).toHaveText(new RegExp(esc(other.code) + ', new'));
  await page.getByRole('button', { name: 'Review' }).click();
  // No link yet: the change is said back, and it cannot be saved.
  await expect(page.locator('.bd-chg')).toHaveText(`${cls.code} now needs ${other.code} first.`);
  await expect(page.locator('.bd-need')).toContainText(`${cls.code}: give the link to the official page you read this on.`);
  await expect(page.getByText('This cannot be saved yet.').first()).toBeVisible(); await expect(page.getByRole('button', { name: 'Save to my folder' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.locator('.bd-chip.bd-new')).toBeVisible(); // the change is still in the form
  await page.getByLabel('Where you read this').fill(LINK);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByText('1 change, not saved yet.').first()).toBeVisible();
  await expect(page.locator('.bd-chg small')).toContainText('Read at bme.gatech.edu, on ');
  for (const line of ['The official plan still works in order', 'No class needs itself in a circle', `The degree adds up to ${board.s.bme.hours} hours`, 'Every old saved plan still opens the way it did', 'The plan a new student opens with, and the one Optimize makes, have nothing the site would mark']) await expect(page.locator('.bd-ok', { hasText: line })).toBeVisible();
  expect(board.read('data/2026/bme.json'), 'review wrote to the folder').toBe(was.rec);
  await page.getByRole('button', { name: 'Save to my folder' }).click();
  await saved(page);
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  await expect(page.locator('.bd-s', { hasText: 'rule tests passed on a copy first' })).toContainText('3 files changed: data/2026/bme.json, app/data.js, tests/catalog.lock.json.');
  await expect(page.locator('.bd-note')).toContainText('It is not on the website yet.');
  const rec = JSON.parse(board.read('data/2026/bme.json')).required.find(c => c.code === cls.code);
  expect(rec.before).toEqual([...cls.before, other.code]); expect(rec.source).toBe(LINK); expect(rec.checked).toBe(board.today);
  expect(board.read('app/data.js')).toMatch(new RegExp(`"code": "${esc(cls.code)}".*"before": \\[.*"${esc(other.code)}"\\]`));
  expect(board.read('app/data.js'), 'where a fact was read should stay out of the file the page loads').not.toContain('prerequisite-charts');
  // Undo says what the last save was and asks first. Then it puts all three files back to the letter.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'Undo the last save' })).toBeVisible(); await expect(page.locator('.bd-chg')).toHaveText(`${cls.code} now needs ${other.code} first.`);
  expect(board.read('data/2026/bme.json'), 'nothing is put back before the person says so').not.toBe(was.rec);
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.getByText('Put back the way it was before the last save.').first()).toBeVisible();
  expect([board.read('data/2026/bme.json'), board.read('app/data.js'), board.read('tests/catalog.lock.json')]).toEqual([was.rec, was.app, was.lock]);
});

test('a slip is refused in plain words that name the class, in the form\'s own words, and Cancel puts the class back', async ({ page, board }) => {
  const was = board.read('data/2026/bme.json'), d = board.depth;
  await openClass(page, d.code);
  const add = page.getByLabel('Add a class to has to be finished first'); await add.fill('BMED 9999'); await add.press('Enter');
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no').first()).toContainText(`${d.code} needs BMED 9999, and the planner has no class by that code.`);
  await expect(page.getByRole('button', { name: 'Save to my folder' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  // Something that is not a class code at all: the refusal names the list the way the form does.
  await page.locator('.bd-chip.bd-new button').click(); await add.fill('not a class'); await add.press('Enter'); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no').first()).toContainText('under "Has to be finished first"'); await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Classes' })).toBeVisible(); await expect(page.locator('.bd-row em')).toHaveCount(0); // nothing is marked changed
  expect(board.read('data/2026/bme.json')).toBe(was);
});

test('a note about a class: a bullet is reworded, the review says it, and save writes the notes', async ({ page, board }) => {
  const { noted, note } = board, words = 'A quiz every week, and homework too';
  await openNote(page, noted);
  await expect(page.getByLabel('Bullet 1', { exact: true })).toHaveValue(note.d[0]);
  await expect(page.getByLabel('Which guide it is from')).toHaveValue(note.g); await expect(page.getByRole('button', { name: ['Little', 'Some', 'A lot'][note.h], exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Bullet 1', { exact: true }).fill(words);
  // A bullet that ends in a period is a slip, and the review says so with the class.
  await page.getByLabel('Bullet 2', { exact: true }).fill(note.d[1] + '.'); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no').first()).toContainText(`${noted}: the note is two to four short bullets.`);
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByLabel('Bullet 2', { exact: true }).fill(note.d[1]); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByText('1 change, not saved yet.').first()).toBeVisible();
  await expect(page.locator('.bd-chg')).toHaveText(`${noted}, bullet 1 now reads "${words}". It read "${note.d[0]}".`);
  await expect(page.locator('.bd-need')).toHaveCount(0); // an opinion needs no link
  await page.getByRole('button', { name: 'Save to my folder' }).click();
  await saved(page);
  expect(JSON.parse(board.read('data/2026/notes.json')).classes[noted]).toEqual({ ...note, d: [words, ...note.d.slice(1)] });
  expect(board.read('app/notes.js')).toContain(words);
  // Back on the first screen the save can be undone from the last line.
  await page.getByRole('button', { name: 'Done' }).click(); await expect(page.getByRole('button', { name: 'Undo the last save' })).toBeVisible();
});

// Hours are shown and not changed here. The owner, December 29, 2026: a corrected hour should count "only in new plans and new semesters", and the
// planner cannot keep the old hours in a plan that is already saved. For one day, in version 78, there was a box.
test('hours are shown with no box to change them, and a change of the official semester that puts a semester over the limit is stopped', async ({ page, board }) => {
  const { cls } = board;
  await openClass(page, cls.code); await expect(page.getByLabel('Hours')).toHaveCount(0); await expect(page.locator('#bd-f-hrs')).toHaveCount(0);
  await expect(page.locator('.bd-fixed')).toHaveText(`${cls.hrs}. A plan a student already saved has to keep its hours, so changing them takes someone who codes.`);
  await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /Everything/ }).click();
  // An elective spot shows its hours and offers no box for them: the class a student puts in the spot shows the spot's hours.
  { const spot = board.s.bme.required.find(c => !c.title); await openClass(page, spot.code); await expect(page.getByLabel('Hours')).toHaveCount(0);
    await expect(page.locator('.bd-fixed')).toHaveText(`${spot.hrs}. The class a student picks shows these hours, so changing them takes someone who codes.`); await expect(page.getByLabel('Semester in the official plan')).toHaveValue(String(spot.std));
    await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /Everything/ }).click(); }
  // The official semester. Elective spots are moved into the fullest semester until it is over the limit. Every class is still in order, so the
  // record makes sense, and the page still says no, because the site would greet a new student with a red semester.
  const load = {}; for (const c of board.s.bme.required) load[c.std] = (load[c.std] || 0) + c.hrs; const full = +Object.keys(load).sort((a, b) => load[b] - load[a])[0];
  for (const c of board.s.bme.required.filter(c => !c.title && c.std !== full)) { if (load[full] > 21) break; load[full] += c.hrs;
    await openClass(page, c.code); await page.getByLabel('Semester in the official plan').fill(String(full)); await page.getByLabel('Where you read this').fill(LINK); await page.getByRole('button', { name: /Classes/ }).first().click(); await page.getByRole('button', { name: /Everything/ }).click(); }
  expect(load[full]).toBeGreaterThan(21);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no', { hasText: 'The site is not ready for this change.' })).toBeVisible(); await expect(page.locator('.bd-why li').first()).toHaveText(`In the plan a new student opens with, semester ${full} has ${load[full]} hours, and the limit is 21.`);
  await expect(page.getByRole('button', { name: 'Save to my folder' })).toHaveCount(0);
});

test('a note: the work mark and the guide change, a note is taken away and written again', async ({ page, board }) => {
  // A guide the board could have: 2024-2025 is the oldest, and one for a school year that has not started cannot be out.
  const { noted, note } = board, WORK = ['Little', 'Some', 'A lot'], to = (note.h + 1) % 3, Y = +board.today.slice(0, 4), next = [...Array(Y - 2023).keys()].map(i => `${2024 + i}-${2025 + i}`).find(g => g !== note.g);
  // A guide for a year that has not started is refused, and so is one older than any the board has.
  await openNote(page, noted); await page.getByLabel('Which guide it is from').fill(`${Y + 1}-${Y + 2}`); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no')).toContainText(`${noted}: the note says it is from the ${Y + 1}-${Y + 2} guide, and a guide for a year that has not started cannot be out yet.`); await expect(page.getByRole('button', { name: 'Save to my folder' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /Everything/ }).click();
  await openNote(page, noted); await page.getByRole('button', { name: WORK[to], exact: true }).click(); await page.getByLabel('Which guide it is from').fill(next);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-chg')).toHaveText([`The note on ${noted} is now from the ${next} guide. It was from ${note.g}.`, `The work ${noted} takes outside class is now marked ${WORK[to].toLowerCase()}. It was ${WORK[note.h].toLowerCase()}.`]);
  await page.getByRole('button', { name: 'Save to my folder' }).click(); await saved(page);
  expect(JSON.parse(board.read('data/2026/notes.json')).classes[noted]).toMatchObject({ g: next, h: to }); await page.getByRole('button', { name: 'Done' }).click();
  // Every bullet taken out: the class has no note any more, and its guide goes with it.
  await openNote(page, noted); for (let i = note.d.length; i >= 1; i--) await page.getByRole('button', { name: `Take bullet ${i} out` }).click();
  await expect(page.getByText('This class has no note. Write one only if the course guide has this class.')).toBeVisible(); await expect(page.getByLabel('Which guide it is from')).toBeHidden();
  await page.getByRole('button', { name: 'Review' }).click(); await expect(page.locator('.bd-chg')).toContainText(`${noted} has no note any more.`);
  await page.getByRole('button', { name: 'Save to my folder' }).click(); await saved(page); expect(JSON.parse(board.read('data/2026/notes.json')).classes[noted].d).toBeUndefined(); await page.getByRole('button', { name: 'Done' }).click();
  // And written again. The class has no note in the folder now, so the box for the guide starts empty: the card credits a note to its guide by name,
  // and nobody has said which guide this one is from. One bullet is not a note yet either, and the review says both with the class.
  await openNote(page, noted); await page.getByRole('button', { name: 'Write a note' }).click(); await page.getByLabel('Bullet 1', { exact: true }).fill('Weekly problem sets that take a few hours');
  await expect(page.getByLabel('Which guide it is from')).toHaveValue('');
  await page.getByRole('button', { name: 'Review' }).click(); await expect(page.locator('.bd-no')).toContainText([`${noted}: a note has to say which guide it is from, written like 2026-2027.`, `${noted}: the note is two to four short bullets.`]); await page.getByRole('button', { name: 'Back' }).click();
  await page.getByLabel('Which guide it is from').fill(next); await page.getByRole('button', { name: 'Add a bullet' }).click(); await page.getByLabel('Bullet 2', { exact: true }).fill('Two exams and a final');
  await page.getByRole('button', { name: 'Review' }).click(); await expect(page.locator('.bd-chg')).toHaveText([`${noted} has a note now: "Weekly problem sets that take a few hours", "Two exams and a final".`, /^The note on .* is now from the \d{4}-\d{4} guide\.$/]);
  await page.getByRole('button', { name: 'Save to my folder' }).click(); await saved(page);
  expect(JSON.parse(board.read('data/2026/notes.json')).classes[noted].d).toEqual(['Weekly problem sets that take a few hours', 'Two exams and a final']);
});

test('a rating: one number is changed, the review says which, and the sheet keeps every other row as it was', async ({ page, board }) => {
  const { rated, up } = board, was = board.read('docs/class-ratings.csv');
  await page.getByRole('button', { name: /^Ratings/ }).click();
  await expect(page.getByLabel('Rated by')).toHaveValue(board.s.ratings.by);
  await expect(page.getByLabel(`Time for ${rated.code}`)).toHaveValue(rated.time);
  await page.getByLabel(`Time for ${rated.code}`).selectOption(up);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-chg')).toHaveText(`${rated.code}: Time is now ${up}. It was ${rated.time}.`);
  await page.getByRole('button', { name: 'Save to my folder' }).click();
  await saved(page);
  const now = board.read('docs/class-ratings.csv'), a = was.split(/\r?\n/), b = now.split(/\r?\n/), changed = b.filter((l, i) => l !== a[i]);
  expect(b.length).toBe(a.length); expect(changed.length).toBe(1); expect(changed[0].startsWith(rated.code + ',')).toBe(true); expect(changed[0].endsWith(`,${up},${rated.ideas},${rated.use}`)).toBe(true);
  expect(board.read('app/ratings.js')).toContain(`"${rated.code}":{"time":${up},"ideas":${rated.ideas},"use":${rated.use}}`);
});

test('changes wait on the first screen until they are reviewed, and Start over drops them', async ({ page, board }) => {
  const { cls } = board, name = cls.title + ' Two';
  await openClass(page, cls.code); await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: /Classes/ }).first().click(); // back to the list, keeping the change
  await page.getByPlaceholder('Find a class').fill(cls.code); await expect(page.locator('.bd-row em')).toHaveText('changed');
  await page.getByRole('button', { name: /Everything/ }).click();
  await expect(page.getByText('You have changes that are not saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-chg')).toHaveText(`${cls.code} is now called "${name}". It was "${cls.title}".`);
  await expect(page.locator('.bd-need')).toContainText(`${cls.code}: give the link to the official page you read this on.`); // a name is read as fact, so it needs its link too
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('You have changes that are not saved.')).toHaveCount(0);
  await openClass(page, cls.code); await expect(page.getByLabel('Name')).toHaveValue(cls.title);
});

test('the small things a person trips on: Cancel after a look at the review, an empty bullet, a link typed alone, and Undo while changes wait', async ({ page, board }) => {
  const { cls, noted, rated, up } = board, time = page.getByLabel(`Time for ${rated.code}`);
  // Ratings: change one, look at the review, come back, Cancel. Nothing is left waiting.
  await page.getByRole('button', { name: /^Ratings/ }).click(); await time.selectOption(up);
  await page.getByRole('button', { name: 'Review' }).click(); await expect(page.locator('.bd-chg')).toHaveCount(1); await page.getByRole('button', { name: 'Back' }).click();
  await expect(time).toHaveValue(up); await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'What do you want to change?' })).toBeVisible(); await expect(page.getByText('You have changes that are not saved.')).toHaveCount(0);
  // A class: change it, go back to the list by the link, open it again, Cancel. It is back to what is in the folder, not to the half made change.
  await openClass(page, cls.code); await page.getByLabel('Name').fill('Zzz'); await page.getByRole('button', { name: /Classes/ }).first().click();
  await page.getByPlaceholder('Find a class').fill(cls.code); await expect(page.locator('.bd-row em')).toHaveText('changed'); await page.getByRole('button', { name: new RegExp('^' + esc(cls.code)) }).click();
  await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByPlaceholder('Find a class').fill(cls.code); await expect(page.getByRole('button', { name: new RegExp('^' + esc(cls.code)) })).toContainText(cls.title); await expect(page.locator('.bd-row em')).toHaveCount(0);
  // What has to come first: a class taken out and put back is where it was, so nothing is marked changed.
  await pickClass(page, cls.code); await page.getByRole('button', { name: `Take ${cls.before[0]} out` }).click(); await expect(page.locator('.bd-chip', { hasText: cls.before[0] })).toHaveCount(0);
  const again = page.getByLabel('Add a class to has to be finished first'); await again.fill(cls.before[0]); await again.press('Enter'); await expect(page.locator('.bd-chip').first()).toContainText(cls.before[0]); await expect(page.locator('.bd-chip.bd-new')).toHaveCount(0);
  await page.getByRole('button', { name: /Classes/ }).first().click(); await page.getByPlaceholder('Find a class').fill(cls.code); await expect(page.locator('.bd-row em')).toHaveCount(0);
  await page.getByRole('button', { name: /Everything/ }).click();
  // A note: Add a bullet, type nothing, leave. No empty bullet stays behind, so nothing is marked changed.
  await openNote(page, noted); await page.getByRole('button', { name: 'Add a bullet' }).click();
  await expect(page.getByLabel(`Bullet ${board.note.d.length + 1}`, { exact: true })).toBeFocused(); await page.getByRole('button', { name: /Notes/ }).first().click(); await expect(page.locator('.bd-row em')).toHaveCount(0);
  await page.getByRole('button', { name: /Everything/ }).click(); await expect(page.getByText('You have changes that are not saved.')).toHaveCount(0);
  // The group of choices on a note has a name a screen reader can say, and the screen has one top heading.
  await openNote(page, noted);
  await expect(page.getByRole('group', { name: 'Work outside class' })).toBeVisible(); await expect(page.getByRole('group', { name: 'It has' })).toBeVisible(); await expect(page.locator('h1')).toHaveText(noted);
  await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /Everything/ }).click();
  // A link typed on a class with nothing else changed is said back as a change, and can be saved. One that is not on gatech.edu is refused.
  await openClass(page, cls.code); await page.getByLabel('Where you read this').fill('https://example.org/not-official'); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-no').first()).toContainText(`${cls.code}: the link has to be to a page on gatech.edu`); await page.getByRole('button', { name: 'Back' }).click();
  await page.getByLabel('Where you read this').fill(LINK); await expect(page.getByLabel('Read on')).toHaveAttribute('max', board.today); await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.bd-chg')).toContainText(`${cls.code}: where it was read is now ${LINK}`); await page.getByRole('button', { name: 'Save to my folder' }).click();
  await saved(page); await page.getByRole('button', { name: 'Done' }).click();
  // Undo reads the folder again, which would drop a change that is still waiting. So it is only offered when nothing is.
  await expect(page.getByRole('button', { name: 'Undo the last save' })).toBeVisible();
  await page.getByRole('button', { name: /^Ratings/ }).click(); await time.selectOption(up); await page.getByRole('button', { name: /Everything/ }).click();
  await expect(page.getByText('You have changes that are not saved.')).toBeVisible(); await expect(page.getByRole('button', { name: 'Undo the last save' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Start over' }).click(); await page.getByRole('button', { name: 'Undo the last save' }).click();
  // Undo asks first, and Cancel there leaves the save alone.
  await page.getByRole('button', { name: 'Cancel' }).click(); expect(JSON.parse(board.read('data/2026/bme.json')).required.find(c => c.code === cls.code).source).toBe(LINK);
  await page.getByRole('button', { name: 'Undo the last save' }).click(); await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.getByText('Put back the way it was before the last save.').first()).toBeVisible(); expect(JSON.parse(board.read('data/2026/bme.json')).required.find(c => c.code === cls.code).source).toBe(cls.source);
});

test('it reads in the dark and on a narrow window, with nothing spilling off the side', async ({ page, board }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); await page.setViewportSize({ width: 390, height: 800 });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await wide(), 'the first screen is wider than the window').toBeLessThanOrEqual(0);
  await openClass(page, board.cls.code); expect(await wide(), 'the class form is wider than the window').toBeLessThanOrEqual(0);
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); expect(dark).not.toBe('rgb(236, 237, 237)');
  await expect(page.getByRole('button', { name: 'Review' })).toBeVisible();
  // The widest screen is the table of ratings. Its column of names steps aside, since the code beside it says which class.
  await page.getByRole('button', { name: 'Cancel' }).click(); await page.getByRole('button', { name: /Everything/ }).click(); await page.getByRole('button', { name: /^Ratings/ }).click();
  await expect(page.getByLabel(`Time for ${board.rated.code}`)).toBeVisible(); expect(await wide(), 'the ratings are wider than the window').toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Cancel' }).click(); await openNote(page, board.noted); expect(await wide(), 'the note form is wider than the window').toBeLessThanOrEqual(0);
});
