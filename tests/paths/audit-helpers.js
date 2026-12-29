// Shared steps for the audit tests (audit-part1, audit-part2 and audit-part3-waiting).
//
// Each audit test says what the page SHOULD do. It is red while the mistake is still there and green once it is fixed.
// The tests use the page's own handle, window.__t, and the words on the screen. They stay away from buttons that may have moved.
// When a step cannot be done at all, the test fails with a message that starts "COULD NOT RUN:". That means the test needs a new
// way in. It does not mean the mistake is fixed, and it does not mean the mistake is still there.
const fs = require('fs'), path = require('path');
// The project's own app.js and made-up.js are in tests/paths. This file finds them from tests-audit and from tests/paths, so it can move there later.
const paths = fs.existsSync(path.join(__dirname, 'made-up.js')) ? __dirname : path.join(__dirname, '..', 'tests', 'paths');
const app = require(path.join(paths, 'app.js'));
const { transcript, SOPHOMORE } = require(path.join(paths, 'made-up.js'));
const { test, expect, settle, SAVE_KEY } = app;

const stop = why => { throw new Error('COULD NOT RUN: ' + why); };

// Try one step. If it breaks, say which step it was in plain words.
async function step(why, fn) {
  try { return await fn(); } catch (e) {
    if (/^COULD NOT RUN:/.test(e.message)) throw e;
    return stop(`${why}. (${String(e.message).split('\n')[0].slice(0, 160)})`);
  }
}

// Open the page, but give up after 40 seconds and say so. Without this a page that never gets ready just runs out the clock.
async function openApp(page) {
  let timer;
  const late = new Promise((ok, no) => { timer = setTimeout(() => no(new Error('it was not ready after 40 seconds')), 40000); });
  const open = app.openApp(page);
  open.catch(() => {});
  try { await Promise.race([open, late]); } finally { clearTimeout(timer); }
}

// Open the page the way someone who has been here before sees it, so the welcome card is out of the way.
async function openQuiet(page) {
  await page.addInitScript(() => { try { localStorage.setItem('bme3d-tour', '1'); } catch (e) {} });
  await step('the page did not open with window.__t ready', () => openApp(page));
}

// Open the page with a saved plan already in the browser. Old saved plans must always open (rule 4 in CLAUDE.md).
// It starts from the official plan and changes what edit names: sem and pick are merged in, the rest (end, hist, minors, tags, now) is put in as it is.
// It hands back how the header looked on the untouched plan, so a test can tell what this page's "all is well" looks like.
async function openWithPlan(page, edit) {
  await openQuiet(page);
  const good = await status(page);
  await step('a saved plan could not be put in the browser', async () => {
    await page.evaluate(([key, edit]) => {
      const p = JSON.parse(JSON.stringify(window.__t.plan())), { sem, pick, ...rest } = edit;
      Object.assign(p, rest); Object.assign(p.sem, sem || {}); Object.assign(p.pick, pick || {});
      localStorage.setItem(key, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' }));
    }, [SAVE_KEY, edit]);
    await openApp(page);
  });
  const now = await page.evaluate(() => ({ sem: window.__t.plan().sem, pick: window.__t.plan().pick }));
  for (const [id, t] of Object.entries(edit.sem || {})) if (now.sem[id] !== t) stop(`the saved plan did not keep ${id} in semester ${t}`);
  for (const [id, code] of Object.entries(edit.pick || {})) if (now.pick[id] !== code) stop(`the saved plan did not keep ${code} as ${id}`);
  return good;
}

// The status beside the hours in the header: its words and its color.
const status = page => step('the status in the header (#fix) was not found', () => page.evaluate(() => { const e = document.querySelector('#fix'); return { text: e.innerText, color: getComputedStyle(e).color }; }));
// True when the header still looks the way it does on a plan with nothing wrong: the same color, and that color is a green.
const isGreen = (now, good) => { const [r, g, b] = (now.color.match(/\d+/g) || []).map(Number); return now.color === good.color && g > r && g > b; };

// What the page says about one semester for the class whose card is open. It looks at every list and button that stands for a semester,
// so it works with the old Move it list, with the row along the bottom, and with whatever comes next.
// t is the semester (2.5 is the summer after semester 2) and name is how the page writes it.
async function spot(page, t, name) {
  const found = await page.evaluate(([t, name]) => {
    const re = new RegExp('(^|\\b)' + name + '(?![\\d.])', 'i');
    return [...document.querySelectorAll(`#side option, #side button, #side li, #rail button, nav button, [data-t="${t}"], [data-term="${t}"]`)]
      .map(e => ({ value: e.value ?? e.dataset.t ?? e.dataset.term, text: `${e.innerText || e.textContent} ${e.getAttribute('aria-label') || ''} ${e.title || ''}`.replace(/\s+/g, ' ').trim(), ok: e.classList.contains('ok') }))
      .filter(e => e.value === String(t) || re.test(e.text));
  }, [t, name]);
  // Only the ones that give an answer about the spot. A chip that names a semester for some other reason is left out.
  const says = found.filter(e => e.ok || /works|too (early|late)|here now|not offered|has not run|does not run|never run|no (fall|spring|summer)|not running|cannot|classes? moves?/i.test(e.text));
  if (!says.length) stop(`nothing on the open card or along the bottom says whether ${name} works`);
  return says;
}

// Everything the page holds: hours and classes in each semester.
const semesters = page => step('window.__t.m() did not give the semesters', () => page.evaluate(() => {
  const m = window.__t.m();
  return Object.fromEntries(m.terms.map(t => [t, { hours: m.hrs(t), classes: m.cs.filter(c => c.t === t && !c.gone).map(c => c.code) }]));
}));

// Semesters over so many hours, as words, like "semester 4 has 23 hours".
const over = (sems, most) => Object.entries(sems).filter(([t, s]) => +t >= 1 && s.hours > most).map(([t, s]) => `semester ${t} has ${s.hours} hours (${s.classes.join(', ')})`);

// The words showing in one part of the page. Something hidden or folded shut does not count.
const words = (page, where) => page.evaluate(w => [...document.querySelectorAll(w)].filter(e => !e.hidden).map(e => e.innerText).join('\n').replace(/\u2019/g, "'"), where);

// Unfold every row of the card that is open.
const unfold = page => page.evaluate(() => document.querySelectorAll('#side details').forEach(d => { d.open = true; }));

// Open the card of one class, unfold it, and hand back its words. That includes what a screen reader or a resting mouse would get.
// name is what the title should say when that is not the id, like an elective spot with a class in it.
async function classCard(page, id, name) {
  await step(`the card of ${name || id} did not open`, async () => {
    await page.evaluate(i => window.__t.go({ sel: i, side: null, focus: null }), id);
    await expect(page.locator('#side h2').first()).toContainText(name || id.split('/')[0], { timeout: 5000 });
  });
  await unfold(page);
  return page.evaluate(() => { const s = document.querySelector('#side'); return [s.innerText, ...[...s.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.title || ''))].join('\n').replace(/\u2019/g, "'"); });
}

// Running Optimize. When the audit wrote its tests, the Optimize button opened a window of questions, and these four helpers walked through it. Since December 26, 2026
// Optimize is one press and asks nothing (the owner, December 25: "the optimize button should just have one funciton"). The helpers keep their names, so each audit
// test still reads the way the audit wrote it, and each one does what the page asks for now.
// There is nothing to open any more.
async function openQuestions(page) {}

// Press a choice on the sheet behind "Change" if it is there. Says whether it was.
async function choose(page, name) {
  const b = page.locator('#modal').getByRole('button', { name }).first();
  if (!(await b.isVisible().catch(() => false))) return false;
  await b.click();
  return true;
}

// Pre-med goes on from the list of minors. Says whether the list has it.
async function choosePremed(page) {
  await page.evaluate(() => window.__t.go({ side: 'minors', sel: null, focus: null }));
  const b = page.locator('#side .mgo[data-mgo="premed"]');
  if (!(await b.isVisible().catch(() => false))) return false;
  if ((await b.innerText()).trim() === 'Add') { await b.click(); await settle(page); }
  return true;
}

// Hours are on the sheet behind "Change" on the message Optimize leaves. This opens the sheet from that message, running Optimize first when the message is not
// showing, and sets the slider. build() then presses the sheet's own button.
const setHours = (page, n) => step('the sheet behind Change has no slider for hours in a semester', async () => {
  const change = page.locator('#toast').getByRole('button', { name: 'Change' });
  if (!(await change.isVisible().catch(() => false))) await page.locator('#opt').click({ timeout: 5000 });
  await change.click({ timeout: 15000 });
  await page.locator('#modal input[type=range]').first().fill(String(n), { timeout: 5000 });
});

// Run Optimize and wait for the plan: the button on the sheet when it is open, the button in the header when it is not.
async function build(page) {
  const box = page.locator('#modal'), go = box.getByRole('button', { name: 'Optimize', exact: true });
  await step('Optimize did not make a plan', async () => {
    if (await go.isVisible().catch(() => false)) await go.click({ timeout: 5000 }); else await page.locator('#opt').click({ timeout: 5000 });
    await expect(box).toBeHidden({ timeout: 30000 });
    await expect(page.locator('#toast')).toContainText(/Done\.|Nothing had to move\./, { timeout: 30000 });
  });
  return settle(page);
}

// Give the page a made up transcript and accept it. It goes straight to the file box, so it does not matter where the Upload button is.
async function giveTranscript(page, text) {
  await step('the page did not take a transcript', async () => {
    await page.locator('input[type=file]').first().setInputFiles({ name: 'made-up-transcript.txt', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await expect(page.locator('#modal')).toContainText('MATH', { timeout: 15000 });
  });
}
async function acceptTranscript(page) {
  await step('the transcript could not be accepted', async () => {
    await page.locator('#modal').getByRole('button', { name: /^Build my (panels|semesters|plan)/ }).click({ timeout: 5000 });
    const later = page.locator('#modal').getByRole('button', { name: 'Decide later' });
    await later.click({ timeout: 5000 }).catch(() => {});
    await expect(page.locator('#modal')).toBeHidden({ timeout: 5000 });
  });
  await settle(page);
}

// Open any other card (check, gpa, help, plans, minors, minor, offer) and hand back its words, unfolded.
async function card(page, open, what) {
  await step(`${what} did not open`, async () => {
    await page.evaluate(o => window.__t.go({ sel: null, focus: null, ...o }), open);
    await expect(page.locator('#side')).toBeVisible({ timeout: 5000 });
  });
  await unfold(page);
  return words(page, '#side');
}

// A made up first fall. math is the grade in MATH 1551, and other changes any other grade.
const firstFall = (math, other = {}) => transcript({ terms: [['F', 2026, [['BMED 1000', 1, 'A'], ['CHEM 1211K', 4, 'B'], ['MATH 1551', 2, math], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['POL 1101', 3, 'A']].map(([c, h, g]) => [c, h, other[c] || g])]] });
// The same thing as a saved plan: a failed try in semester 1 and the second try in semester 2.
const FAILED = { now: 2, sem: { 'MATH 1551': 2 }, hist: [{ id: 'hfail', code: 'MATH 1551', title: 'Differential Calculus', hrs: 2, t: 1, why: 'F' }] };

// ---------- pieces that more than one test of Part 1 uses

// Georgia Tech's limit for a fall or spring. More needs a petition.
const LIMIT = 21;
const GREEN = now => `the header is green and says "${now.text}"`;
const flat = s => s.replace(/\s+/g, ' ').trim();

// The hours card has to name the term, like "This plan ends in Fall 2030."
const ends = term => new RegExp(`(ends?|finish|done)\\b[^.\\n]{0,30}${term}`, 'i');
const termOf = (page, t) => step('Plan.termName was not found', () => page.evaluate(t => Plan.termName(window.__t.plan(), t), t));
async function lateCard(page, t) {
  const term = await termOf(page, t), said = await card(page, { side: 'check' }, 'the hours card');
  expect.soft(said, `the plan ends in ${term}, and the hours card does not say so`).toMatch(ends(term));
  expect.soft(said, `the plan runs past eight semesters, and the hours card says it works`).not.toMatch(/your plan works/i);
}

// A plan with five classes picked for Robotics, and what its card says. grades is by spot.
const ROBOTICS = ['BMED 4739', 'BMED 4781', 'BMED 4783', 'ECE 3550', 'ME 4452'];
async function robotics(page, codes, grades = {}) {
  const spots = ['Depth Elective 1', 'Depth Elective 2', 'Depth Elective 3', 'Breadth Elective 5', 'Breadth Elective 4'];
  await openWithPlan(page, { minors: ['robo'], pick: Object.fromEntries(codes.map((c, i) => [spots[i], c])), tags: Object.fromEntries(codes.map((c, i) => [spots[i], 'robo'])), grades: Object.fromEntries(Object.entries(grades).map(([c, g]) => [spots[codes.indexOf(c)], { c, p: [[g, 3]] }])) });
  return card(page, { side: 'minor', minor: 'robo' }, 'the Robotics card');
}
const DONE = /^\s*Done\.|\bDone\. All \d+ hours/m;
// A set that follows every rule has to say Done, or the tests after it prove nothing.
const roboticsWorks = async page => { if (!DONE.test(await robotics(page, ROBOTICS))) stop('a Robotics minor that follows every rule does not say "Done" either, so this proves nothing'); };

// The sentences about one class counting toward two minors, on the list of minors and on both minor cards.
async function sharing(page, keys) {
  let said = await card(page, { side: 'minors' }, 'the list of minors');
  for (const k of keys) said += '\n' + (await card(page, { side: 'minor', minor: k }, `the minor card (${k})`));
  return new Set(said.split(/\n|(?<=\.)\s/).map(flat).filter(l => /\bshar(e|es|ed|ing)\b|more than one minor|two minors|both minors|another minor|other minor/i.test(l)));
}
const fresh = (now, before) => [...now].filter(l => !before.has(l));

module.exports = { fs, transcript, SOPHOMORE, test, expect, stop, step, openQuiet, openWithPlan, openApp, settle, status, isGreen, spot, semesters, over, words, unfold, classCard, card, openQuestions, choose, choosePremed, setHours, build, giveTranscript, acceptTranscript, firstFall, FAILED, LIMIT, GREEN, flat, ends, termOf, lateCard, ROBOTICS, robotics, DONE, roboticsWorks, sharing, fresh };
