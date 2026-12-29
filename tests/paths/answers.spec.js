// What Optimize goes by, and where the student says it.
// Until December 26, 2026 the Optimize button opened a window of questions: med school, a minor, what sounds interesting, hours. The owner, December 25, 2026:
// "i think the optimize button should just have one funciton and that is to optimize the schedule based on the algortihm that you have made. all the other information
// that is in the optimize section should realitically be in the build section". Asked where "What sounds interesting?" should go, he said "go with B": one row in Build,
// shown while no minor is on the plan. So pre-med and the minor are in the list of minors, which Build opens from a row at its top. What sounds interesting is a fold
// under that row. Hours and the goal are on a small sheet behind "Change" on the message Optimize leaves. Optimize itself is one press and asks nothing.
// Testers, December 22, 2026: "some clarity on what each selection is doing", "freshman don't know how many hours they should take",
// and "more clarity on why the AI chooses which class should go which semester". It is not AI, and the sheet says so beside its rules.
const { test, expect, openApp, plan, settle, problems } = require('./app');

const sheet = page => page.locator('#modal .sheet');
const row = page => page.locator('#side .bmn');
const likes = page => page.locator('#side details[data-fold="likes"]');
const chip = (page, k) => page.locator(`#side [data-blike="${k}"]`);
const lean = (page, k) => page.locator(`#side .lean[data-lean="${k}"]`);
const said = page => page.locator('#toast');
const DONE = /^Done\. This plan ends in (Spring|Fall|Summer) \d{4}, with \d+ hours at most\./;
async function look(page) { await openApp(page); await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click(); await settle(page); }
// Build is a switch. This turns it on if it is off, and brings its card back if another card is in its place.
const buildOn = async page => { if ((await page.locator('#build').getAttribute('aria-pressed')) !== 'true') await page.locator('#build').click(); else await page.evaluate(() => window.__t.go({ side: 'build', sel: null, focus: null }));
  await settle(page); await expect(page.locator('#side h2')).toBeVisible(); await expect(page.locator('#side h2')).toHaveText('Build your schedule'); };
const optimize = async page => { await page.locator('#opt').click(); await settle(page); };
const openSheet = async page => { await said(page).getByRole('button', { name: 'Change' }).click(); await expect(sheet(page).getByRole('heading', { name: 'Hours and goal' })).toBeVisible(); };
const minorsList = async page => { await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null })); await settle(page); };
const quick = (page, key) => page.locator(`#side .mgo[data-mgo="${key}"]`);
// The first three names and how many more, the way the page writes a list.
const few = L => L.length > 3 ? `${L.slice(0, 3).join(', ')} and ${L.length - 3} more` : L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L.join('');

test('Build has a row for minors and pre-med and a fold for what sounds interesting, and Optimize is one press that asks nothing', async ({ page }) => {
  await look(page);
  await buildOn(page);
  // The row says what is on the plan, and its one button opens the list of minors.
  await expect(row(page).locator('span')).toHaveText('Minors and pre-medNone yet');
  await expect(row(page).locator('button')).toHaveText(['Add']);
  // It is read out with what it is for, since Build has another button that says only "Add".
  await expect(row(page).locator('button')).toHaveAttribute('aria-label', 'Add minors and pre-med');
  // Under it, shut, so Build stays short.
  await expect(likes(page).locator('summary')).toHaveText('What sounds interesting?');
  await expect(likes(page)).not.toHaveAttribute('open', '');
  // Both sit above the row of semesters, in that order.
  const y = await page.evaluate(() => ['.bmn', 'details[data-fold="likes"]', '.ov'].map(s => document.querySelector('#side ' + s).getBoundingClientRect().top));
  expect(y[0]).toBeLessThan(y[1]); expect(y[1]).toBeLessThan(y[2]);
  // Build has no button of its own that leads to questions.
  await expect(page.locator('#side')).not.toContainText('Fill in the rest for me');
  await row(page).getByRole('button', { name: 'Add' }).click(); await settle(page);
  await expect(page.locator('#side h2')).toHaveText('Minors');

  // One press. No window opens, the classes move, and the message has the three buttons.
  await optimize(page);
  await expect(page.locator('#modal')).toBeHidden();
  await expect(said(page)).toContainText(DONE);
  await expect(said(page).locator('button')).toHaveText(['Change', 'Undo', 'Ok']);
  // Build was on, so Build is what is open.
  await expect(page.locator('#side h2')).toHaveText('Build your schedule');
  await expect(page.locator('#build')).toHaveAttribute('aria-pressed', 'true');
  // Every elective spot has a class, no minor came with it, and nothing is out of order.
  const p = await plan(page);
  expect(p.minors).toEqual([]);
  expect(Object.keys(p.sug).length).toBeGreaterThan(8);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled && !c.gone).length)).toBe(0);
  expect(await problems(page)).toEqual([]);

  // A second press has nothing to do, and says so. There is nothing to undo.
  await optimize(page);
  await expect(said(page)).toContainText(/^Nothing had to move\. This plan ends in (Spring|Fall|Summer) \d{4}, with \d+ hours at most\./);
  await expect(said(page).locator('button')).toHaveText(['Change', 'Ok']);
  expect((await plan(page)).sem).toEqual(p.sem);

  // With Build off, What to take next opens the way it always did, and it has no button back to questions.
  await said(page).getByRole('button', { name: 'Ok' }).click();
  await page.locator('#build').click(); await settle(page);
  await optimize(page);
  await expect(page.locator('#side h2')).toHaveText('What to take next');
  await expect(page.locator('#side')).not.toContainText('Change my answers');
});

test('picking what sounds interesting in Build says which electives it leans toward, offers the minor close to it, and stays with the plan', async ({ page }) => {
  await look(page);
  await buildOn(page);
  await likes(page).locator('summary').click();
  await expect(likes(page)).toContainText('Pick as many as you want, or none. Your electives lean toward them.');
  await expect(page.locator('#side .lean')).toHaveCount(0);

  await chip(page, 's').click(); await settle(page);
  const s = await page.evaluate(() => Optimize.leans(window.__t.plan(), 's', 's', true));
  expect(s.classes.length).toBeGreaterThan(2);
  expect(s.minors[0].name).toBe('Physiology');
  await expect(lean(page, 's')).toHaveText(`Movement and sports. Your electives lean toward ${few(s.classes.map(c => c.title))}. The Physiology minor is close to this. Use it`);
  // The fold stays open and the keyboard stays on the choice that was pressed, so the next one can be picked without hunting for it.
  await expect(likes(page)).toHaveAttribute('open', '');
  await expect(chip(page, 's')).toBeFocused();
  await expect(chip(page, 's')).toHaveAttribute('aria-pressed', 'true');
  await expect(likes(page).locator('summary small')).toHaveText('Movement and sports');

  // A second interest gets its own line, in the order the choices are in.
  await chip(page, 'i').click(); await settle(page);
  const i = await page.evaluate(() => Optimize.leans(window.__t.plan(), 'i', 'is', true));
  await expect(lean(page, 'i')).toHaveText(`Imaging. Your electives lean toward ${few(i.classes.map(c => c.title))}.`);
  expect(await page.locator('#side .lean').evaluateAll(L => L.map(x => x.dataset.lean))).toEqual(['i', 's']);
  // Taking the choice back takes its line away.
  await chip(page, 'i').click(); await settle(page);
  await expect(lean(page, 'i')).toHaveCount(0);

  // It is kept with the plan, so it is there after the page loads again.
  expect((await plan(page)).pref.likes).toBe('s');
  await page.reload(); await settle(page);
  await buildOn(page);
  await expect(likes(page).locator('summary small')).toHaveText('Movement and sports');

  // Optimize with no minor on the plan adds no minor. The interest only steers the electives, and every one picked for it was one of the classes named.
  await optimize(page);
  await expect(said(page)).toContainText(DONE);
  const p = await plan(page), named = new Set(s.classes.map(c => c.code)), fit = Object.keys(p.sug).filter(id => p.sug[id] === 'It fits movement and sports.');
  expect(p.minors).toEqual([]);
  expect(p.pref.likes).toBe('s');
  expect(fit.length).toBeGreaterThan(0);
  for (const id of fit) expect(named.has(p.pick[id]), `${p.pick[id]} was picked for movement and sports`).toBe(true);
  expect(await problems(page)).toEqual([]);
});

test('Use it puts that minor on the plan, the interests step aside, and they come back when the minor comes off', async ({ page }) => {
  await look(page);
  await buildOn(page);
  await likes(page).locator('summary').click();
  await chip(page, 's').click(); await settle(page);
  await lean(page, 's').getByRole('button', { name: 'Use it' }).click(); await settle(page);
  // The minor is on the plan with its classes, the way Add in the list of minors does it.
  expect((await plan(page)).minors).toEqual(['phys']);
  expect(await page.evaluate(() => Plan.minor(window.__t.plan(), 'phys').done)).toBe(true);
  await expect(said(page)).toContainText(/^Added \d classes/);
  // Build is still what is open. With a minor on the plan there is nothing more to ask about interests. The row names the minor, and the name opens its card.
  await expect(page.locator('#side h2')).toBeVisible(); await expect(page.locator('#side h2')).toHaveText('Build your schedule');
  await expect(likes(page)).toHaveCount(0);
  await expect(row(page).locator('span')).toHaveText('Minors and pre-medPhysiology');
  await expect(row(page).locator('button').last()).toHaveText('Change');
  await row(page).getByRole('button', { name: 'Physiology' }).click(); await settle(page);
  await expect(page.locator('#side h2')).toHaveText('Physiology');

  // Optimize builds around it and leaves it whole.
  await optimize(page);
  await expect(said(page)).toContainText(DONE);
  await expect(said(page)).not.toContainText('still needs');
  const p = await plan(page);
  expect(p.minors).toEqual(['phys']);
  expect(await page.evaluate(() => Plan.minor(window.__t.plan(), 'phys').done)).toBe(true);
  expect(await problems(page)).toEqual([]);
  // What sounded interesting is still kept, and it is back, still picked, when the minor comes off.
  expect(p.pref.likes).toBe('s');
  await minorsList(page);
  await quick(page, 'phys').click(); await settle(page);
  expect((await plan(page)).minors).toEqual([]);
  await buildOn(page);
  await likes(page).locator('summary').click();
  await expect(chip(page, 's')).toHaveAttribute('aria-pressed', 'true');
});

test('pre-med and a minor from the list of minors are what Optimize builds around, and the message says when the minor did not all fit', async ({ page }) => {
  await look(page);
  await minorsList(page);
  await quick(page, 'premed').click(); await settle(page);
  await minorsList(page);
  await quick(page, 'aiml').click(); await settle(page);
  // Build names both.
  await buildOn(page);
  await expect(row(page).locator('span')).toHaveText('Minors and pre-medPre-med classes, Applications of Artificial Intelligence and Machine Learning');
  await optimize(page);

  const facts = await page.evaluate(() => { const p = window.__t.plan(), m = window.__t.m(), path = new Set(Plan.minorList.find(x => x.key === 'aiml').path), med = new Set(Plan.minorList.find(x => x.key === 'premed').path);
    return { minors: p.minors.slice().sort(), done: [Plan.minor(p, 'premed').done, Plan.minor(p, 'aiml').done], last: Plan.termName(p, Math.max(...m.cs.filter(c => !c.gone).map(c => c.t))), pref: p.pref,
      // every class with a reason keeps the right one: a pre-med reason only on a pre-med class, a minor reason only on a class of the minor
      wrong: Object.keys(p.sug).filter(id => p.sug[id] === 'Med schools ask for it.' && !med.has(p.pick[id]) || p.sug[id] === 'It counts toward the minor.' && !path.has(p.pick[id])) }; });
  expect(facts.minors).toEqual(['aiml', 'premed']);
  expect(facts.done).toEqual([true, true]);
  expect(facts.wrong).toEqual([]);
  expect(facts.pref.med).toBe(true); expect(facts.pref.minor).toBe('aiml');
  expect(await problems(page)).toEqual([]);
  await expect(said(page)).toContainText(`Done. This plan ends in ${facts.last}, with`);

  // A minor that does not all fit on top of the pre-med classes is said out loud, with how much is missing.
  await said(page).getByRole('button', { name: 'Undo' }).click(); await settle(page);
  await minorsList(page);
  await quick(page, 'aiml').click(); await settle(page);
  await minorsList(page);
  await quick(page, 'hmed').click(); await settle(page);
  await optimize(page);
  const left = await page.evaluate(() => Plan.minor(window.__t.plan(), 'hmed'));
  expect((await plan(page)).minors.slice().sort()).toEqual(['hmed', 'premed']);
  expect(await problems(page)).toEqual([]);
  if (left.done) await expect(said(page)).not.toContainText('still needs'); else await expect(said(page)).toContainText(`The Health and Medical Sciences minor still needs ${left.left} hours. See Minors.`);
});

test('the sheet behind Change has the hours slider with what the official plan runs, Optimize goes by it from then on, and Set up has no hours slider', async ({ page }) => {
  await look(page);
  await optimize(page);
  await openSheet(page);
  await expect(sheet(page)).toContainText('Optimize uses these every time.');
  const h = await page.evaluate(() => Plan.stdHours());
  const line = `Georgia Tech\u2019s own four year plan runs ${h[0]} to ${h[1]} hours a semester. 12 is full time.`;
  await expect(sheet(page).locator('[data-hrsline]')).toHaveText(line);
  // It sits right under the slider it is about.
  const slider = await sheet(page).locator('#omax').boundingBox(), words = await sheet(page).locator('[data-hrsline]').boundingBox();
  expect(words.y).toBeGreaterThan(slider.y);
  expect(words.y - (slider.y + slider.height)).toBeLessThan(40);
  // The sheet opens on what Optimize just used: 16 hours and four years, until somebody changes them.
  await expect(sheet(page).locator('#omv')).toHaveText('16');
  await expect(sheet(page).getByRole('button', { name: 'Four years', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Nothing else is asked here.
  await expect(sheet(page)).not.toContainText('med school'); await expect(sheet(page)).not.toContainText('minor'); await expect(sheet(page)).not.toContainText('What sounds interesting');
  await expect(sheet(page).locator('select')).toHaveCount(0);
  // The whole thing fits without scrolling on a laptop.
  expect(await sheet(page).evaluate(s => s.scrollHeight <= s.clientHeight)).toBe(true);

  // Cancel changes nothing.
  await sheet(page).locator('#omax').fill('18');
  await expect(sheet(page).locator('#omv')).toHaveText('18');
  await sheet(page).getByRole('button', { name: 'Cancel' }).click();
  expect((await plan(page)).pref.max).toBe(16);

  // Moving it changes the number beside it, picking a goal keeps the number, and Optimize on the sheet runs with both.
  await optimize(page);
  await openSheet(page);
  await sheet(page).locator('#omax').fill('14');
  await expect(sheet(page).locator('#omv')).toHaveText('14');
  await sheet(page).getByRole('button', { name: 'Lighter semesters', exact: true }).click();
  await expect(sheet(page).getByRole('button', { name: 'Lighter semesters', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet(page).locator('#omv')).toHaveText('14');
  await sheet(page).getByRole('button', { name: 'Optimize', exact: true }).click(); await settle(page);
  await expect(page.locator('#modal')).toBeHidden();
  await expect(said(page)).toContainText(DONE);
  const p = await plan(page), top = await page.evaluate(() => { const m = window.__t.m(); return Math.max(...m.all.filter(t => t >= 1).map(t => m.hrs(t))); });
  expect([p.pref.aim, p.pref.max]).toEqual(['light', 14]);
  expect(top).toBeLessThanOrEqual(14);
  expect(await problems(page)).toEqual([]);
  // The next plain press goes by the same two, so nothing has to move.
  await optimize(page);
  await expect(said(page)).toContainText('Nothing had to move.');
  expect((await plan(page)).pref.max).toBe(14);

  await said(page).getByRole('button', { name: 'Ok' }).click();
  await page.locator('#plans').click();
  await page.locator('#pm').getByRole('button', { name: 'Set up', exact: true }).click();
  // Changed on purpose on December 24, 2026, with the cut list (5): Set up had a second hours slider with the same line under it. Both are gone from Set up.
  await expect(page.locator('#side h2')).toHaveText('Set up your plan');
  await expect(page.locator('#side [data-hrsline], #side #max')).toHaveCount(0);
  // The numbers are counted from the plan the page loaded.
  const counted = await page.evaluate(() => { const h = {}; for (const c of window.BME_DATA.required) if (c.std >= 1 && c.std % 1 === 0) h[c.std] = (h[c.std] || 0) + c.hrs; const v = Object.values(h); return [Math.min(...v), Math.max(...v)]; });
  expect(h).toEqual(counted);
});

test('the sheet says how Optimize decides, and that it is not AI', async ({ page }) => {
  await look(page);
  await optimize(page);
  await openSheet(page);
  const how = sheet(page).locator('details.mf[data-keep="dec"]');
  // Shut at first, so the sheet stays short.
  await expect(how.locator('summary')).toHaveText('How does it decide?');
  await expect(how).not.toHaveAttribute('open', '');
  await how.locator('summary').click();
  await expect(how).toContainText('It is not AI. The same answers always give the same plan.');
  await expect(how.locator('li')).toHaveCount(6);
  await expect(how.locator('li').first()).toHaveText('A class goes after the classes it needs, in a semester it has been running in.');
  // It stays open while a goal is picked, since every pick draws the sheet again.
  await sheet(page).getByRole('button', { name: 'Finish early', exact: true }).click();
  await expect(sheet(page).locator('details.mf[data-keep="dec"]')).toHaveAttribute('open', '');

  // Changed on purpose on December 24, 2026, with the cut list (4): the second copy of the rules, under How it works, is gone. They are said here and nowhere else.
  await sheet(page).getByRole('button', { name: 'Cancel' }).click();
  await page.locator('#morebtn').click();
  await page.locator('#more').getByRole('button', { name: /^How it works/ }).click();
  await expect(page.locator('#side h2')).toHaveText('How it works');
  await expect(page.locator('#side')).not.toContainText('How Optimize decides');
  await expect(page.locator('#side .rl li')).toHaveCount(0);

  // And the claim holds here: the same answers, twice, put every class in the same semester.
  const twice = await page.evaluate(() => { const q = {likes: 'n', minor: 'none', aim: 'time', max: 16, med: false}, shape = p => Plan.courses(p).map(c => c.code + '@' + c.t).sort().join(); return [shape(Optimize.best(window.__t.plan(), q).p), shape(Optimize.best(window.__t.plan(), q).p)]; });
  expect(twice[0]).toBe(twice[1]);
});

// The owner, December 25, 2026: "optimize should follow the new red line". tests/test-optimize.js holds what that means. This holds that the page builds the very
// plan those tests check, because in the page Optimize reaches the Light, Normal, Heavy estimate another way than it does in a test.
test('Optimize in the page builds the same pre-med plan the rule tests check: no semester with four red classes, none Very heavy', async ({ page }) => {
  await openApp(page);
  const q = {likes: '', minor: 'premed', aim: 'time', max: 16, med: false}, P = require('../../app/plan.js'), O = require('../../app/optimize.js');
  const here = P.courses(O.best(P.fresh(), q).p).filter(c => !c.gone).map(c => c.code + '@' + c.t).sort().join();
  const there = await page.evaluate(q => { const cs = Plan.courses(Optimize.best(Plan.fresh(), q).p), T = [1, 2, 3, 4, 5, 6, 7, 8];
    return {shape: cs.filter(c => !c.gone).map(c => c.code + '@' + c.t).sort().join(), red: T.map(t => cs.filter(c => c.t === t && !c.gone && Plan.tier(c.code) === 1).length), words: T.map(t => Guide.size(Plan, cs, t).word)}; }, q);
  expect(there.shape).toBe(here);
  expect(Math.max(...there.red)).toBe(3);
  // Changed on purpose on December 25, 2026: it said none Heavy. Heavy is 16 hours and up since that day, so the check is for Very heavy.
  expect(there.words.filter(w => /Very/.test(w))).toEqual([]);
  expect(await problems(page)).toEqual([]);
});

// Rule 4, the plan survives everything. A plan saved while the questions were there kept its answers with it, in three ways of writing them down over time.
// Each of those plans has pre-med or its minor in its own list of minors too, and that list is what Optimize goes by now.
test('a plan saved with the old answers still opens, and Optimize goes by the plan\u2019s own list of minors', async ({ page }) => {
  await look(page);
  // The oldest way of writing pre-med down, the newer one, and "pick a minor for me" from the first version, each on a plan with that minor or pre-med on it.
  for (const [pref, key] of [[{ likes: '', minor: 'premed', aim: 'time', max: 16 }, 'premed'], [{ likes: '', minor: 'none', aim: 'time', max: 16, med: true }, 'premed'], [{ likes: 'a', minor: 'pick', aim: 'time', max: 16, med: false }, 'aiml']]) {
    await page.evaluate(k => { localStorage.removeItem(k); }, require('./app').SAVE_KEY); await page.reload(); await settle(page);
    await minorsList(page); await quick(page, key).click(); await settle(page);
    await page.evaluate(pref => { window.__t.plan().pref = pref; }, pref);
    await optimize(page);
    await expect(said(page)).toContainText(DONE);
    const p = await plan(page);
    expect(p.minors).toEqual([key]);
    expect(await page.evaluate(k => Plan.minor(window.__t.plan(), k).done, key)).toBe(true);
    expect([p.pref.med, p.pref.minor]).toEqual(key === 'premed' ? [true, 'none'] : [false, 'aiml']);
    expect(await problems(page)).toEqual([]);
  }
  // Old answers that say pre-med on a plan with no pre-med on it add nothing. The list of minors is the one place that says it.
  await page.evaluate(k => { localStorage.removeItem(k); }, require('./app').SAVE_KEY); await page.reload(); await settle(page);
  await page.evaluate(() => { window.__t.plan().pref = { likes: '', minor: 'premed', aim: 'time', max: 16, med: true }; });
  await optimize(page);
  await expect(said(page)).toContainText(DONE);
  expect((await plan(page)).minors).toEqual([]);
  // And a plan with no answers saved gets 16 hours and four years.
  await page.evaluate(k => { localStorage.removeItem(k); }, require('./app').SAVE_KEY); await page.reload(); await settle(page);
  expect((await plan(page)).pref).toBe(null);
  await optimize(page);
  const p = await plan(page);
  expect([p.pref.aim, p.pref.max, p.pref.med, p.pref.minor]).toEqual(['time', 16, false, 'none']);
});
