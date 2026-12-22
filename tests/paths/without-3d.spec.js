// The app works without 3D (rule 5 in CLAUDE.md). Some school computers and old phones cannot draw it,
// and any computer can drop its graphics for a moment. The plan has to stay usable either way.
const { test, expect, openApp, header, plan, saved, degreeHours, colorsDrawn, settle } = require('./app');

test.describe('on a computer that cannot draw 3D', () => {
  test.beforeEach(async ({ page, guard }) => {
    // Pretend the browser has no WebGL, which is what the 3D drawing is built on.
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/i.test(kind) ? null : real.call(this, kind, ...rest); };
    });
    guard.allow(/Error creating WebGL context/); // three.js says this once, and the app is expected to carry on
    await page.goto('/');
    await expect(page.locator('#hint')).toHaveText('The 3D view could not load here. The search box, the semester buttons and the panels all still work.');
  });

  test('a class can still be looked up and moved', async ({ page }) => {
    await expect(header(page).hours).toHaveText(String(await degreeHours(page)));
    await expect(header(page).status).toHaveText('Prereqs all set');

    // Look a class up and read about it.
    await page.locator('#q').fill('BMED 2110');
    await page.keyboard.press('Enter');
    await expect(page.locator('#side')).toContainText('Conservation Principles in BME');
    await expect(page.locator('#side')).toContainText('Take these first');

    // Pick another class, then move it with the semester buttons along the bottom.
    await page.locator('#q').fill('APPH 1040');
    await page.keyboard.press('Enter');
    await expect(page.locator('#side')).toContainText('Foundations of Health');
    await page.getByRole('button', { name: /^Semester 3, .*, works$/ }).click();
    await expect(page.locator('#toast')).toHaveText('APPH 1040 moved to semester 3.');
    expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(3);

    await page.getByRole('button', { name: 'Undo' }).click();
    expect((await saved(page)).plans[0].p.sem['APPH 1040']).toBe(2);
  });

  test('a new student can still build a schedule', async ({ page }) => {
    await page.locator('#tour').getByRole('button', { name: 'I am new' }).click();
    await page.getByRole('button', { name: 'Give me a blank schedule' }).click();
    await expect(page.getByRole('heading', { name: 'Build your schedule' })).toBeVisible();
    await expect(header(page).hours).toHaveText('0');

    await page.getByRole('button', { name: /^Add all \d+$/ }).click();
    await expect(header(page).hours).not.toHaveText('0');
    await expect(header(page).status).toHaveText(/^\d+ left to place$/);

    const p = (await saved(page)).plans.find(x => !x.del).p;
    expect(Object.values(p.sem).filter(t => t === 1).length, 'classes saved in semester 1').toBeGreaterThan(3);
  });
});

test('the picture comes back by itself after the graphics drop out', async ({ page }) => {
  await openApp(page);
  const hint = page.locator('#hint');
  const usual = await hint.textContent();
  const stopped = 'The 3D view stopped. Reload the page to bring it back. Your plan is saved.';

  // Chrome can take the graphics away and hand them back. This asks it to, the same way a sleeping laptop does.
  await page.evaluate(() => { window.gl = document.querySelector('#cv').getContext('webgl2').getExtension('WEBGL_lose_context'); });

  // A short drop: the student never hears about it.
  await page.evaluate(() => window.gl.loseContext());
  await page.waitForTimeout(600);
  await expect(hint).toHaveText(usual);
  await page.evaluate(() => window.gl.restoreContext());
  await page.waitForTimeout(600);
  await settle(page);
  expect(await colorsDrawn(page)).toBeGreaterThan(50);

  // A long drop: after about two and a half seconds the page says so, in plain words, and says the plan is safe.
  await page.evaluate(() => window.gl.loseContext());
  await expect(hint).toHaveText(stopped, { timeout: 6000 });

  // When the graphics return, the message goes away and the picture is back.
  await page.evaluate(() => window.gl.restoreContext());
  await expect(hint).not.toHaveText(stopped);
  await settle(page);
  expect(await colorsDrawn(page)).toBeGreaterThan(50);

  // And the plan still takes changes.
  await page.keyboard.press('/');
  await page.keyboard.type('APPH 1040');
  await page.keyboard.press('Enter');
  await page.keyboard.press('3');
  expect((await plan(page)).sem['APPH 1040']).toBe(3);
});
