// The plan on paper, for an advising meeting. The owner, December 23, 2026: "we need to focus on making this application actually helpful not just fun".
// A plan that cannot leave the screen is hard to talk over with an advisor, so Print in the list under the plan name puts a plain list of every semester on the page.
// The sheet is written just before printing and shows only on paper. What is out of order says so there too, so the paper never looks finished when the plan is not.
const { test, expect, openApp, settle } = require('./app');

// The test browser has no printer. This stands in for the print window and counts how often it was asked for.
const noPrinter = page => page.addInitScript(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
const start = async page => { await noPrinter(page); await openApp(page); await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click(); };
const print = async page => { await page.locator('#plans').click(); await page.locator('#pm').getByRole('button', { name: 'Print', exact: true }).click(); };
const sheet = page => page.locator('#sheet');
// What the sheet says, and what the plan holds, in the same shape.
const onPaper = page => sheet(page).locator('table').evaluateAll(L => L.map(t => ({ name: t.caption.firstChild.textContent, hrs: t.caption.querySelector('span').textContent, rows: [...t.rows].map(r => [r.cells[0].textContent, +r.cells[2].textContent]) })));
const inPlan = page => page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(); return m.terms.filter(t => m.cs.some(c => c.t === t)).map(t => ({ name: t === 0 ? 'AP or transfer credit' : t % 1 ? Plan.termName(p, t) : `Semester ${t}, ${Plan.termName(p, t)}`,
  hrs: m.hrs(t) + (m.hrs(t) === 1 ? ' hr' : ' hrs'), rows: m.cs.filter(c => c.t === t).sort((a, b) => m.rows[a.id] - m.rows[b.id]).map(c => [c.code, c.hrs]) })); });

test('Print writes every semester and every class as a plain list, and nothing on screen changes', async ({ page }) => {
  await start(page);
  await expect(sheet(page)).toBeHidden();
  await print(page);
  expect(await page.evaluate(() => window.__printed), 'the print window was asked for once').toBe(1);
  // Still not on screen, and the list under the plan name has closed.
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('#pm')).toBeHidden();

  // Every semester is there with its hours, and every class in it, in the order the panel shows them.
  const paper = await onPaper(page), plan = await inPlan(page);
  expect(plan.length).toBeGreaterThan(7);
  expect(paper).toEqual(plan);
  // The top says the same thing as the header of the page.
  const top = await page.evaluate(() => [document.querySelector('#hrs').textContent, document.querySelector('#tot').textContent, document.querySelector('#fix').textContent]);
  expect(top[2]).toBe('Prereqs all set');
  expect(await sheet(page).locator('h1').textContent()).toBe('My plan');
  // The sentence is the one the check card uses, so the paper and the page say the same thing.
  await expect(sheet(page).locator('p').first()).toHaveText(`${top[0]} ${top[1].replace('hrs', 'hours')}. Every class comes after what it needs.`);
  await expect(sheet(page).locator('p.ft')).toHaveText(/^Printed [A-Z][a-z]+ \d{1,2}, \d{4} from the BME course planner\. Go over it with your advisor before you register\.$/);
  // An elective spot with no class chosen says so, and does not pass for a class.
  const blanks = await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled).length);
  expect(blanks).toBeGreaterThan(5);
  await expect(sheet(page).locator('td', { hasText: /^Not picked yet$/ })).toHaveCount(blanks);
});

test('on paper there is only the sheet, black on white, whatever the screen looks like', async ({ page }) => {
  await start(page);
  // Pick Dark first, so the screen is as far from paper as it gets.
  await page.locator('#morebtn').click();
  await page.locator('#look').getByRole('button', { name: 'Dark' }).click();
  await page.keyboard.press('Escape');
  await print(page);
  await page.emulateMedia({ media: 'print' });
  await expect(sheet(page)).toBeVisible();
  for (const s of ['header', '#cv', '#rail', '#key', '#hint']) await expect(page.locator(s), s).toBeHidden();
  const look = await page.evaluate(() => { const c = e => getComputedStyle(e); return { ink: c(document.querySelector('#sheet td')).color, paper: c(document.body).backgroundColor, scroll: c(document.body).overflow }; });
  expect(look.ink).toBe('rgb(0, 0, 0)');
  expect(look.paper).toBe('rgb(255, 255, 255)');
  // The page lets go of its fixed height, so a long plan runs on to a second sheet and is not cut off.
  expect(look.scroll).toBe('visible');
  // The two sides stand next to each other, the earlier semesters on the left.
  const cols = await sheet(page).locator('.col').evaluateAll(L => L.map(c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, n: c.querySelectorAll('table').length }; }));
  expect(cols.length).toBe(2);
  expect(cols[1].x).toBeGreaterThan(cols[0].x + 100);
  expect(Math.abs(cols[1].y - cols[0].y)).toBeLessThan(2);
  expect(Math.abs(cols[0].n - cols[1].n)).toBeLessThanOrEqual(1);
  // Back on screen it is gone again.
  await page.emulateMedia({ media: 'screen' });
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('header')).toBeVisible();
});

test('a class out of order and a minor both say so on the sheet, and the browser\u2019s own Print fills it too', async ({ page }) => {
  await start(page);
  // Changed on purpose on December 26, 2026: the minor was an answer in the questions before Optimize. It goes on from the list of minors now, then one press of Optimize.
  await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null }));
  await settle(page);
  await page.locator('#side .mgo[data-mgo="phys"]').click();
  await settle(page);
  await page.locator('#opt').click();
  await settle(page);
  // Put one class before a class it needs, the way an unlocked plan or an old save can end up.
  await page.evaluate(() => { window.__t.plan().sem['BMED 3100'] = 2; window.__t.go({}); });
  const need = await page.evaluate(() => window.__t.m().bad['BMED 3100'][0].code);

  // Printing from the browser's own menu never touches the planner's button. The page hears about it just before, and that is enough.
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  expect(await onPaper(page)).toEqual(await inPlan(page));
  await expect(sheet(page).locator('p').first()).toContainText('1 class is out of order, marked below.');
  await expect(sheet(page).locator('p').first()).not.toContainText('Every class comes after');
  const row = sheet(page).locator('tr.no');
  await expect(row).toHaveCount(1);
  await expect(row.locator('td').first()).toHaveText('BMED 3100');
  await expect(row.locator('td').nth(1)).toContainText(`(needs ${need} first)`);
  await expect(sheet(page).locator('p').nth(1)).toHaveText('Physiology minor, all in the plan.');
  // Optimize filled every elective spot, so nothing is left to pick.
  await expect(sheet(page).locator('td', { hasText: /^Not picked yet$/ })).toHaveCount(0);
});
