// Shared setup for every browser test.
//
// Each test gets a brand new browser with nothing saved, the way a student arrives the first time.
// A guard watches the page the whole time and fails the test if the page
//   1. asks any outside site for anything (rule 3 in CLAUDE.md, nothing personal leaves the device),
//   2. sends data anywhere at all, or
//   3. reports an error.
//
// The 3D library, the font and the PDF reader are files in app/vendor, so the page needs no other site at all.
// The test server (serve.js) also sends the headers in app/_headers, which tell the browser to block the page
// from contacting other sites. If the app ever breaks one of those rules, Chrome reports it and number 3 fails the test.
// The page under test is handed the kept copy of the three record files (playwright.config.js). A test that also loads the planner here, to
// work out what the page should show, has to get the same three, so they are swapped in for this side too. tests/kept.js says why.
require('../kept.js');
const base = require('@playwright/test');

const SAVE_KEY = 'bme3d-v2'; // where ui.js keeps plans in the browser

// Chrome prints these when it draws 3D with software. They are not problems with the app.
const NOISE = [/GPU stall due to ReadPixels/, /GL Driver Message/, /Automatic fallback to software WebGL/];

const test = base.test.extend({
  // A plan nobody has touched starts in the fall of the current year, and a transcript is read against today's date. So every test runs on the same day,
  // December 23, 2026, the day these tests were written for. Only the date is fixed. Timers and animation run as usual. A test that needs another day sets it itself.
  today: [async ({ page }, use) => { await page.clock.setFixedTime(new Date('2026-12-23T12:00:00-05:00')); await use(); }, { auto: true }],
  guard: [async ({ context, baseURL }, use) => {
    const outside = [], sent = [], errors = [], allowed = [];

    await context.route('**/*', route => {
      const req = route.request(), url = req.url();
      if (req.method() !== 'GET') { sent.push(`${req.method()} ${url}`); return route.abort(); }
      // The 3D library, the font and the PDF reader live in app/vendor, so the page has no reason to ask any other site for anything.
      if (url.startsWith(baseURL + '/') || /^(data|blob):/.test(url)) return route.continue();
      outside.push(url);
      return route.abort();
    });

    const note = text => { if (!NOISE.some(n => n.test(text)) && !allowed.some(a => a.test(text))) errors.push(text); };
    context.on('weberror', e => note(String(e.error().message || e.error())));
    context.on('console', m => { if (m.type() === 'error') note(m.text()); });

    // A test that expects a certain error message (for example when 3D is switched off) says so here.
    await use({ allow: pattern => allowed.push(pattern), outside, sent, errors });

    base.expect(outside, 'the page asked an outside site for something').toEqual([]);
    base.expect(sent, 'the page sent data somewhere').toEqual([]);
    base.expect(errors, 'the page reported an error').toEqual([]);
  }, { auto: true }],
});

// ---------- small helpers, so the tests read like a list of what a student does

// Open the planner and wait until the 3D view has drawn and stopped moving.
async function openApp(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  await settle(page);
}

// Jump every animation to its end, so the next click lands where the eye would expect.
const settle = page => page.evaluate(() => window.__t.scene.settle());

// The plan the page is holding right now, as plain data.
const plan = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__t.plan())));

// What is saved in the browser. This is what a student finds when they come back.
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);

// Classes sitting in one semester. 0 is the AP and transfer credit panel.
const classesIn = (page, term) => page.evaluate(t => window.__t.m().cs.filter(c => c.t === t && !c.gone).map(c => c.id), term);

// Hours in every semester, like {1: 16, 2: 15}.
const hoursBySemester = page => page.evaluate(() => { const m = window.__t.m(); return Object.fromEntries(m.terms.map(t => [t, m.hrs(t)])); });

// Classes the app marks as out of order. Empty when every class comes after what it needs.
const problems = page => page.evaluate(() => Object.keys(window.__t.m().bad));

// Hours in the whole degree, read from the catalog the page loaded, so the tests follow the catalog.
const degreeHours = page => page.evaluate(() => window.BME_DATA.required.reduce((sum, c) => sum + c.hrs, 0));

// The header shows hours placed so far and either "Prereqs all set" or what is left.
const header = page => ({ hours: page.locator('#hrs'), status: page.locator('#fix') });

// Pick up a class tile with the mouse and drop it on a semester panel, the way a student drags.
async function dragClass(page, id, term) {
  await page.evaluate(() => window.__t.scene.open(1)); // spread the stack, like moving the cursor over it
  await settle(page);
  const from = await page.evaluate(i => window.__t.scene.screen(i), id);
  const to = await page.evaluate(t => window.__t.scene.panelScreen(t), term);
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(from[0] + 12, from[1] - 8, { steps: 3 });
  await page.mouse.move(to[0], to[1], { steps: 8 });
  await page.waitForTimeout(500); // the panel under the cursor needs a moment to light up
  await page.mouse.up();
  await settle(page);
}

// How many different colors the 3D picture has. A blank or broken picture has only a few.
const colorsDrawn = page => page.evaluate(async () => {
  const img = new Image(); img.src = window.__t.scene.snapshot(); await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, seen = new Set();
  for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4);
  return seen.size;
});

// True when the page is wider than the screen, which on a phone means scrolling sideways.
// A card opens short, with its parts shut. This opens one part by the words on its row, the way a student would,
// and leaves it alone when it is already open. It hands back that part of the card.
async function openPart(page, name) {
  const part = page.locator('#side details.fd').filter({ has: page.locator('summary', { hasText: name }) }).first();
  if (!(await part.evaluate(d => d.open))) await part.locator('summary').click();
  await base.expect(part).toHaveAttribute('open', '');
  return part;
}

const scrollsSideways = page => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

module.exports = { test, expect: base.expect, SAVE_KEY, openApp, settle, plan, saved, classesIn, hoursBySemester, problems, degreeHours, header, dragClass, colorsDrawn, scrollsSideways, openPart };
