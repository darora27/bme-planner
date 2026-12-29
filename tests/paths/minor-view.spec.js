// Pulling a minor's classes out of the plan to see them. The owner, December 23, 2026:
// "you should be able to also just pull all minor related classes out for a second to get a better view".
// A minor's card has always marked its classes and let the others step back. Now those classes lift off their panels too, and the minor's name in Build links straight to it.
const { test, expect, openApp, settle, plan, SAVE_KEY } = require('./app');

const look = (page, id) => page.evaluate(i => window.__t.scene.look(i), id);
// A minor goes on from the list of minors, with its classes.
const addFromList = async (page, key) => { await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null })); await settle(page); await page.locator(`#side .mgo[data-mgo="${key}"]`).click(); await settle(page); };

test('a minor\u2019s name opens its card, which lifts that minor\u2019s classes out, and closing the card puts them back', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  // Changed on purpose on December 26, 2026: the minor was an answer in the questions before Optimize, and the card that followed named it ("These include the
  // Physiology minor."). Optimize asks nothing now. The minor goes on from the list of minors, and Build names it at its top.
  await addFromList(page, 'phys');
  await page.locator('#opt').click();
  await settle(page);
  expect((await plan(page)).minors).toEqual(['phys']);

  // The card that follows lists what Optimize picked. The minor's own classes are not among those, so it does not say they are.
  const next = page.locator('#side');
  await expect(next.locator('h2')).toHaveText('What to take next');
  await expect(next).toContainText('Click one to see it or swap it.');
  await expect(next).not.toContainText('These include');
  await expect(next).not.toContainText('Press its name');
  await page.locator('#build').click();
  await settle(page);
  const ids = await page.evaluate(() => [...Plan.minor(window.__t.plan(), 'phys').ids]);
  expect(ids.length).toBeGreaterThan(3);
  // Nothing is lifted yet.
  for (const id of ids) expect((await look(page, id)).up, `${id} sits on its panel`).toBeLessThan(0.05);

  await next.locator('.bmn').getByRole('button', { name: 'Physiology' }).click();
  await settle(page);
  await expect(page.locator('#side h2')).toHaveText('Physiology');
  // Changed on purpose on December 24, 2026, with the cut list (18): the card no longer says its classes are lifted out. They still are, and the next lines look at the classes themselves.
  await expect(page.locator('#side')).not.toContainText('lifted out of the plan');
  // Every class of the minor has come off its panel, and a class outside it has not and has stepped back.
  for (const id of ids) expect((await look(page, id)).up, `${id} is lifted`).toBeGreaterThan(0.5);
  const other = await look(page, 'MATH 1551');
  expect(other.up).toBeLessThan(0.05);
  expect(other.dim).toBeGreaterThan(0.5);

  // Closing the card puts everything back.
  await page.locator('#side').getByRole('button', { name: 'Close' }).click();
  await settle(page);
  for (const id of ids) expect((await look(page, id)).up, `${id} is back on its panel`).toBeLessThan(0.05);
  expect((await look(page, 'MATH 1551')).dim).toBeLessThan(0.05);
});

// Do not let these slip, on the check card, marks a different set of classes. Opening Minors puts that away,
// so the classes that lift are the minor's and never the other set. This held before the test was written. The test keeps it that way.
test('a minor\u2019s card lifts the minor\u2019s classes even when Do not let these slip was on', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  // Push the start of the BME chain late, so two classes have no room left to move. Those are the ones Do not let these slip marks.
  await page.evaluate(() => { const p = window.__t.plan(); p.sem['BMED 2110'] = 5; p.sem['BMED 2250'] = 6; p.sem['BMED 2310'] = 6; window.__t.go({}); });
  const sets = await page.evaluate(() => { const p = window.__t.plan(); return { minor: [...Plan.minor(p, 'phys').ids], slip: [...Plan.tight(p)] }; });
  const only = sets.slip.filter(id => !sets.minor.includes(id));
  expect(sets.minor.length, 'classes in the plan that count toward the minor').toBeGreaterThan(0);
  expect(only.length, 'classes that must not slip and are not in the minor').toBeGreaterThan(0);

  await page.evaluate(() => window.__t.ACT.tight());
  expect(await page.evaluate(() => window.__t.ui.tight)).toBe(true);
  await page.locator('#morebtn').click();
  await page.locator('#minors').click();
  await page.locator('#side [data-minor="phys"]').click();
  await settle(page);
  await expect(page.locator('#side h2')).toHaveText('Physiology');
  expect(await page.evaluate(() => window.__t.ui.tight)).toBe(false);
  for (const id of sets.minor) expect((await look(page, id)).up, `${id} is lifted`).toBeGreaterThan(0.5);
  for (const id of only) expect((await look(page, id)).up, `${id} stays on its panel`).toBeLessThan(0.05);
});

// ---------- Pre-med and a minor in "Your degree", and taking a minor off (December 25, 2026)
// The owner: "if you request to be premed or a minor or both there should be a way to see if you check all the boxes". He picked one line for each part.
// And: "the whole process of removing a minor or changing a minor is difficult because the classes dont seem to automatically remove themselves".
const lookAround = async page => { await openApp(page); await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click(); };
// Changed on purpose on December 26, 2026: pre-med and the minor were answers in the questions before Optimize. They go on from the list of minors now, then one press.
const buildWith = async (page, minor, med) => {
  if (med) await addFromList(page, 'premed');
  await addFromList(page, minor);
  await page.locator('#opt').click();
  await settle(page);
};
const cols = page => page.locator('#need .lg.lm');
const AI = 'Applications of Artificial Intelligence and Machine Learning';

test('with pre-med and a minor in the plan, Your degree gets a column for each with one line for each part, and a line opens the minor', async ({ page }) => {
  await lookAround(page);
  await buildWith(page, 'aiml', true);
  expect((await plan(page)).minors.slice().sort()).toEqual(['aiml', 'premed']);
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  // The degree's own five columns are still first, and two more follow.
  await expect(page.locator('#need .lg h3')).toHaveCount(7);
  await expect(page.locator('#need .lg:not(.lm) h3')).toHaveText([/^Math/, /^Science and engineering/, /^BMED core/, /^Electives/, /^General requirements/]);
  const pre = cols(page).filter({ hasText: 'Pre-med' }), ai = cols(page).filter({ hasText: 'Statistics' });
  await expect(pre.locator('h3')).toHaveText('Pre-med35 of 35 hrs');
  await expect(pre).toHaveClass(/\ball\b/);
  await expect(pre.locator('.mpart')).toHaveText([/Biology with lab.*8 of 8$/, /General chemistry.*8 of 8$/, /Organic chemistry.*8 of 8$/, /Biochemistry.*3 of 3$/, /Physics.*8 of 8$/]);
  await expect(pre.locator('.mpart.done')).toHaveCount(5);
  await expect(ai.locator('h3')).toHaveText(AI + '15 of 15 hrs');
  await expect(ai.locator('h3 span')).toHaveAttribute('title', AI + ' minor');
  await expect(ai.locator('.mpart')).toHaveText([/Statistics.*3 of 3$/, /Machine learning.*3 of 3$/, /AI ethics.*3 of 3$/, /Electives.*6 of 6$/]);

  // One biology class out: that part loses its tick, the count drops and is no longer green. The other parts keep theirs.
  await page.evaluate(key => { const p = JSON.parse(JSON.stringify(window.__t.plan())), c = Plan.minor(p, 'premed').groups[0].have.slice(-1)[0]; if (c.extra) { p.extra = p.extra.filter(x => x.id !== c.id); delete p.sem[c.id]; } else delete p.pick[c.id];
    localStorage.setItem(key, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' })); }, SAVE_KEY);
  await openApp(page);
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  const pre2 = cols(page).filter({ hasText: 'Pre-med' });
  await expect(pre2.locator('h3')).toHaveText('Pre-med31 of 35 hrs');
  await expect(pre2).not.toHaveClass(/\ball\b/);
  await expect(pre2.locator('.mpart').first()).toHaveText(/Biology with lab.*4 of 8$/);
  await expect(pre2.locator('.mpart').first()).toHaveClass(/\bwait\b/);
  await expect(pre2.locator('.mpart.done')).toHaveCount(4);
  // The line is the way to the classes that would fill it.
  await pre2.locator('.mpart').first().click();
  await expect(page.locator('#side h2')).toHaveText('Pre-med classes');
});

test('a minor the site only knows by name gets a column that says how many hours are marked and never ticks', async ({ page }) => {
  await lookAround(page);
  const key = await page.evaluate(k => { const p = JSON.parse(JSON.stringify(window.__t.plan())), d = Plan.minorList.find(x => !x.groups), c = Plan.courses(p).find(x => x.id === 'Breadth Elective 1'); p.minors = [d.key]; p.pick[c.id] = 'PSYC 2103'; p.tags[c.id] = d.key;
    localStorage.setItem(k, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' })); return d.name; }, SAVE_KEY);
  await openApp(page);
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await expect(cols(page)).toHaveCount(1);
  await expect(cols(page).locator('h3')).toHaveText(key + '3 hrs marked');
  await expect(cols(page)).not.toHaveClass(/\ball\b/);
  await expect(cols(page).locator('.mpart')).toHaveText([/Classes you marked.*3 hrs$/]);
  await expect(cols(page).locator('.mpart.done')).toHaveCount(0);
});

test('taking a minor off takes its classes out with it, names them, and Undo or Keep the classes brings them back', async ({ page }) => {
  await lookAround(page);
  await buildWith(page, 'aiml', true);
  const mine = await page.evaluate(() => { const p = window.__t.plan(), m = window.__t.m(), pre = Plan.minor(p, 'premed').ids; return m.cs.filter(c => Plan.minor(p, 'aiml').ids.has(c.id) && !pre.has(c.id) && (c.slot || c.extra)).map(c => c.code).sort(); });
  expect(mine.length).toBeGreaterThan(2);
  const inPlan = () => page.evaluate(L => L.filter(c => window.__t.m().cs.some(x => x.code === c && !x.gone)), mine);
  await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'aiml', sel: null, focus: null }));
  await page.locator('#side').getByRole('button', { name: 'Take it off my plan' }).click();
  await settle(page);
  const said = await page.locator('#toast').textContent();
  expect(said).toMatch(new RegExp(`^The ${AI} minor is off your plan\\. ${mine.length} classes came out with it: `));
  for (const c of mine) expect(said).toContain(c);
  expect((await plan(page)).minors).toEqual(['premed']);
  expect(await inPlan()).toEqual([]);
  // BMED 2400 counts for the minor and the degree asks for it by name, so it stays. Pre-med is untouched.
  expect(await page.evaluate(() => [window.__t.m().cs.some(c => c.code === 'BMED 2400'), Plan.minor(window.__t.plan(), 'premed').done])).toEqual([true, true]);
  // Undo puts the minor and its classes back.
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await settle(page);
  expect((await plan(page)).minors.slice().sort()).toEqual(['aiml', 'premed']);
  expect(await inPlan()).toEqual(mine);
  // Keep the classes: the minor is no longer tracked and every class stays where it was.
  await page.locator('#side').getByRole('button', { name: 'Take it off my plan' }).click();
  await page.locator('#toast').getByRole('button', { name: 'Keep the classes' }).click();
  await settle(page);
  expect((await plan(page)).minors).toEqual(['premed']);
  expect(await inPlan()).toEqual(mine);
});

// Changed on purpose on December 26, 2026: this was "changing the minor in the questions takes the old minor and its classes off before the new plan is built".
// A minor comes off in the list of minors now. Optimize then fills the spots it left and never brings it back.
test('with a minor taken off in the list of minors, the next press of Optimize fills its spots again and does not bring the minor back', async ({ page }) => {
  await lookAround(page);
  await buildWith(page, 'phys', false);
  expect((await plan(page)).minors).toEqual(['phys']);
  const mine = await page.evaluate(() => { const p = window.__t.plan(); return window.__t.m().cs.filter(c => Plan.minor(p, 'phys').ids.has(c.id) && (c.slot || c.extra)).map(c => c.code).sort(); });
  expect(mine.length).toBeGreaterThan(2);
  await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null })); await settle(page);
  await page.locator('#side .mgo[data-mgo="phys"]').click(); await settle(page);
  expect((await plan(page)).minors).toEqual([]);
  await expect(page.locator('#toast')).toContainText('The Physiology minor is off your plan.');
  const open = () => page.evaluate(() => window.__t.m().cs.filter(c => c.slot && !c.filled && !c.gone).length);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.extra && !c.gone).length)).toBe(0);
  expect(await open()).toBeGreaterThan(0);
  await page.locator('#opt').click();
  await settle(page);
  await expect(page.locator('#toast')).toContainText('Done. This plan ends in');
  await expect(page.locator('#toast')).not.toContainText('is off your plan');
  expect((await plan(page)).minors).toEqual([]);
  expect(await open()).toBe(0);
});

// The owner, December 25, 2026: "the whole minor add remove process is still a bit too complicated. like i should easily be able to remove an entire minor and add
// another one it should not take as many clicks as it does right now. like i should not have to scroll all the way down and say stop tracking or whatever".
// So each row of the list of minors has one small button beside it, Add or Take off, and the card of a minor has its own button at the top.
const listOfMinors = async page => { await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null })); await settle(page); };
const minorsNow = page => page.evaluate(() => window.__t.plan().minors);
const quick = (page, key) => page.locator(`#side .mgo[data-mgo="${key}"]`);
// The page with a plan that was saved earlier: the plan the site opens with, and what the test changes in it.
const openWith = async (page, edit) => { await lookAround(page); await page.evaluate(([key, edit]) => { const p = JSON.parse(JSON.stringify(window.__t.plan())); Object.assign(p, edit);
  localStorage.setItem(key, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' })); }, [SAVE_KEY, edit]); await page.reload(); await settle(page); };

test('one press on the list of minors adds a minor with its classes, and one press takes it off again', async ({ page }) => {
  await lookAround(page);
  await listOfMinors(page);
  // Every minor in the list has the button, and it says what it will do.
  expect(await page.locator('#side .mrow').count()).toBe(await page.locator('#side .list .k[data-minor]').count());
  await expect(quick(page, 'aiml')).toHaveText('Add');
  await expect(quick(page, 'aiml')).toHaveAttribute('aria-label', 'Add Applications of Artificial Intelligence and Machine Learning');
  const before = await page.evaluate(() => JSON.stringify(window.__t.plan().pick));
  // One press: the minor and its classes are in the plan, the same as "Add all of it for me" on its card.
  await quick(page, 'aiml').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['aiml']);
  await expect(page.locator('#toast')).toContainText(/Added \d classes/);
  expect(await page.evaluate(() => Plan.minor(window.__t.plan(), 'aiml').done)).toBe(true);
  // The list is still open, the minor is under Yours, and its button now takes it off.
  await expect(page.locator('#side h2')).toHaveText('Minors');
  await expect(quick(page, 'aiml')).toHaveText('Take off');
  await expect(quick(page, 'aiml')).toHaveAttribute('aria-label', 'Take Applications of Artificial Intelligence and Machine Learning off my plan');
  // One press: the minor and the classes that were only there for it are gone, and the message names them.
  await quick(page, 'aiml').click(); await settle(page);
  expect(await minorsNow(page)).toEqual([]);
  await expect(page.locator('#toast')).toContainText('minor is off your plan. 4 classes came out with it');
  expect(await page.evaluate(() => JSON.stringify(window.__t.plan().pick))).toBe(before);
  await expect(quick(page, 'aiml')).toHaveText('Add');
});

test('going from one minor to another is two presses, and a minor with no ready set of classes says why nothing else moved', async ({ page }) => {
  await openWith(page, { minors: ['aiml'] });
  await listOfMinors(page);
  await quick(page, 'aiml').click(); await settle(page);
  await quick(page, 'csai').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['csai']);
  await expect(page.locator('#toast')).toContainText(/Added \d classes/);
  // Chemistry has no ready set of classes on this site. It is added to the plan, and the message says so. Undo takes it back.
  await quick(page, 'chem').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['csai', 'chem']);
  await expect(page.locator('#toast')).toContainText('Chemistry and Biochemistry is on your plan. The site has no ready set of classes for it, so pick them on its card.');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['csai']);
  // The row itself still opens the card.
  await page.locator('#side .k[data-minor="csai"]').click(); await settle(page);
  await expect(page.locator('#side h2')).toHaveText('Computing and Artificial Intelligence');
});

test('a fifth minor is refused in words, and the card of a minor has its own button at the top', async ({ page }) => {
  await openWith(page, { minors: ['aiml', 'csai', 'chem', 'phys'] });
  await listOfMinors(page);
  await quick(page, 'mse').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['aiml', 'csai', 'chem', 'phys']);
  await expect(page.locator('#toast')).toContainText('This plan already has four minors. Take one off first.');
  // On the card there is one such button, and it comes before the first group of classes, so nobody scrolls for it.
  for (const [key, words] of [['chem', 'Take it off my plan'], ['mse', 'Track this minor']]) {
    await page.evaluate(k => window.__t.go({ side: 'minor', minor: k, sel: null, focus: null }), key); await settle(page);
    const keep = page.locator('#side [data-act="keep"]');
    await expect(keep).toHaveCount(1); await expect(keep).toHaveText(words);
    expect(await page.evaluate(() => { const b = document.querySelector('#side [data-act="keep"]'), h = document.querySelector('#side h3'); return !!(b.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING); })).toBe(true);
    expect(await page.evaluate(() => { const s = document.querySelector('#side'), b = s.querySelector('[data-act="keep"]'); return b.getBoundingClientRect().bottom <= s.getBoundingClientRect().bottom; })).toBe(true);
  }
});

// The owner, December 25, 2026: "when you add a minor in build it just gets thrown to the last semester of courses". Once Optimize had picked a class for every elective
// spot, Add had no open spot, so the minor's classes went in on top of the degree, all in the last semester. They take the spots Optimize picked for now.
test('adding a minor after Optimize has picked every elective puts its classes in those spots, not on top of the degree in the last semester', async ({ page }) => {
  await lookAround(page);
  // A plan where Optimize has picked a class for every elective spot, saved the way the page saves one.
  await page.evaluate(key => { const p = Optimize.best(window.__t.plan(), { likes: '', minor: 'none', aim: 'time', max: 16, med: false, tw: [] }).p;
    localStorage.setItem(key, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' })); }, SAVE_KEY);
  await page.reload(); await settle(page);
  const shape = () => page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(), on = m.cs.filter(c => !c.gone);
    return { open: on.filter(c => c.slot && !c.filled).length, picked: Object.keys(p.sug).length, top: Math.max(...[1, 2, 3, 4, 5, 6, 7, 8].map(t => m.hrs(t))), extra: on.filter(c => c.extra).length, codes: on.map(c => c.code).sort() }; });
  const before = await shape();
  expect(before.open).toBe(0); expect(before.picked).toBeGreaterThan(8); expect(before.extra).toBe(0);
  await listOfMinors(page); await quick(page, 'aiml').click(); await settle(page);
  await expect(page.locator('#toast')).toContainText(/Added \d classes\. They took the place of [A-Z]+ \d{4}( and|,) [A-Z]+ \d{4}.*, which Optimize had picked\./);
  await expect(page.locator('#toast')).not.toContainText('on top of your degree hours');
  const after = await shape();
  expect(after.extra).toBe(0); expect(after.top).toBeLessThanOrEqual(before.top); expect(after.open).toBe(0);
  const minor = await page.evaluate(() => { const m = window.__t.m(), p = window.__t.plan(), s = Plan.minor(p, 'aiml'); return { done: s.done, at: m.cs.filter(c => s.ids.has(c.id) && !c.gone).map(c => c.t) }; });
  expect(minor.done).toBe(true); expect(minor.at.filter(t => t < 8).length).toBeGreaterThan(1);
  // Undo brings back every class Optimize had picked.
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click(); await settle(page);
  expect((await shape()).codes).toEqual(before.codes);
});

test('adding a minor whose classes are all in the plan already puts the minor on the plan and says so', async ({ page }) => {
  await lookAround(page);
  await listOfMinors(page); await quick(page, 'aiml').click(); await settle(page);
  await quick(page, 'aiml').click(); await settle(page);
  await page.locator('#toast').getByRole('button', { name: 'Keep the classes' }).click(); await settle(page);
  expect(await minorsNow(page)).toEqual([]);
  await listOfMinors(page); await quick(page, 'aiml').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['aiml']);
  await expect(page.locator('#toast')).toContainText('Applications of Artificial Intelligence and Machine Learning is on your plan. Its classes were already there.');
  await expect(quick(page, 'aiml')).toHaveText('Take off');
});

// In a plan built by hand, a class picked on a minor's card used to land in the last semester, on top of the degree, whatever it needed first
// ("BMED 3201 is too early now. It needs BMED 2400 done first."). It goes where Build would put it: in the semester being built, if it can go there yet.
test('in a plan built by hand, a class picked on a minor\u2019s card goes in the semester being built, or says what it needs first', async ({ page }) => {
  await lookAround(page);
  await page.evaluate(() => window.__t.ACT.buildrest()); await settle(page);
  await page.locator('#side').getByRole('button', { name: /^Add all/ }).click(); await settle(page);
  // The semester Build is on, read off its row of semesters.
  const on = +(await page.locator('#side .ov button.on').getAttribute('data-bt')), last = await page.evaluate(() => Math.max(...Plan.terms(window.__t.plan())));
  expect(on).toBeLessThan(last);
  const card = async () => { await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'aiml', sel: null, focus: null })); await settle(page); };
  await card();
  await page.locator('#side [data-act="keep"]').click(); await settle(page);
  expect(await minorsNow(page)).toEqual(['aiml']);
  await card();
  const pick = async code => { const all = page.locator('#side select[data-add]'), n = await all.count(); for (let i = 0; i < n; i++) if (await all.nth(i).locator(`option[value="${code}"]`).count()) return all.nth(i).selectOption(code); throw new Error(code + ' is not offered on the card'); };
  const where = code => page.evaluate(c => { const x = window.__t.m().cs.find(x => x.code === c && !x.gone), p = window.__t.plan(); return x ? { t: x.t, spot: !!x.slot, extra: !!x.extra, list: !!p.out[x.id] } : null; }, code);
  // BMED 3201 needs BMED 2400, which has no semester yet. Nothing is added, and the message says why.
  await pick('BMED 3201'); await settle(page);
  await expect(page.locator('#toast')).toContainText(/^BMED 3201 cannot go in semester \d yet\. It needs BMED 2400/);
  expect(await where('BMED 3201')).toBe(null);
  // PHIL 3101 needs nothing. It goes in the semester Build is on, in an elective spot, and the minor's card is still what is open.
  await pick('PHIL 3101'); await settle(page);
  expect(await where('PHIL 3101')).toEqual({ t: on, spot: true, extra: false, list: false });
  await expect(page.locator('#side h2')).toHaveText('Applications of Artificial Intelligence and Machine Learning');
  await expect(page.locator('#side')).toContainText('3 of 15 hours so far.');
});
