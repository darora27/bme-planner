// The header buttons that are symbols. Asked for by the owner on December 21, 2026.
//
// Stack, Flat, Tiers, Build, Optimize and More show a small drawing and no word, so the header is less crowded.
// Each one keeps its name for screen readers and as the small label that shows when the mouse rests on it,
// and each one still does its job. The lines menu is a symbol too, and it is still the same menu underneath.
const { test, expect, openApp, settle } = require('./app');

const SYMBOLS = [['[data-view=stack]', 'Stack'], ['[data-view=flat]', 'Flat'], ['#tiers', 'Tiers'], ['#build', 'Build'], ['#opt', 'Optimize'], ['#morebtn', 'More']];
const skipWelcome = async page => {
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
};
// What one header button shows and what it is called.
const look = (page, sel) => page.locator(sel).evaluate(b => {
  const s = b.querySelector('svg'), r = s.getBoundingClientRect(), box = b.getBoundingClientRect();
  return { words: b.innerText.trim(), drawn: getComputedStyle(s).display !== 'none' && r.width >= 16 && r.height >= 16, label: b.getAttribute('aria-label'), tip: b.title,
    inside: r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom };
});

test('Stack, Flat, Tiers, Build, Optimize and More are symbols that keep their names and still work', async ({ page }) => {
  await openApp(page);
  await skipWelcome(page);
  for (const [sel, name] of SYMBOLS) {
    const b = await look(page, sel);
    expect(b.words, `${name} shows no word`).toBe('');
    expect(b.drawn, `${name} shows its symbol`).toBe(true);
    expect(b.inside, `the ${name} symbol sits inside its button`).toBe(true);
    expect(b.label, `a screen reader says ${name}`).toBe(name);
    expect(b.tip.startsWith(name), `resting the mouse on it shows ${name}`).toBe(true);
    await expect(page.locator('header').getByRole('button', { name, exact: true })).toBeVisible();
  }

  // Each one still does what its word used to do.
  await page.getByRole('button', { name: 'Flat', exact: true }).click();
  await expect(page.locator('[data-view=flat]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-view=stack]')).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Stack', exact: true }).click();
  await expect(page.locator('[data-view=stack]')).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Tiers', exact: true }).click();
  await expect(page.locator('#tiers')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#key')).toBeVisible();
  await page.getByRole('button', { name: 'Tiers', exact: true }).click();
  await expect(page.locator('#tiers')).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await expect(page.locator('#build')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await expect(page.locator('#build')).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.locator('#more')).toBeVisible();
  await page.keyboard.press('Escape');

  // Changed on purpose on December 26, 2026: pressing it opened the questions, "Fill in the rest of my plan". It is one press now and leaves a message.
  await page.getByRole('button', { name: 'Optimize', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('Done. This plan ends in');
  await page.locator('#toast').getByRole('button', { name: 'Ok' }).click();

  // The header is redrawn after every change to the plan. The symbols have to come through that.
  await settle(page);
  for (const [sel, name] of SYMBOLS) expect(await look(page, sel), `${name} after the header was redrawn`).toMatchObject({ words: '', drawn: true, label: name });
});

// Which of the three drawings the lines box is showing, by the class on the drawing.
const linesShown = page => page.locator('#linesbox').evaluate(b => [...b.querySelectorAll('svg > g')].filter(g => getComputedStyle(g).display !== 'none').map(g => g.getAttribute('class')));

test('the lines menu is a symbol that shows which lines are on, and it is still the same menu', async ({ page }) => {
  await openApp(page);
  await skipWelcome(page);
  const menu = page.getByRole('combobox', { name: 'Which lines to show' }), box = page.locator('#linesbox');

  // A new student gets direct lines, and the drawing for it.
  await expect(menu).toHaveValue('direct');
  expect(await linesShown(page)).toEqual(['ld']);
  // The menu is laid over the drawing and cannot be seen, so none of its words show in the header.
  expect(await menu.evaluate(e => getComputedStyle(e).opacity), 'the menu itself is unseen').toBe('0');
  await expect(box.locator('svg')).toBeVisible();
  expect((await menu.getAttribute('title')).startsWith('Lines'), 'resting the mouse on it says Lines').toBe(true);
  // The choices are still in words once the menu is open.
  expect(await menu.locator('option').allTextContents()).toEqual(['All lines', 'Direct lines', 'No lines']);
  // The real menu covers the whole drawing, so a press anywhere on the symbol opens it.
  const [m, b] = [await menu.boundingBox(), await box.boundingBox()];
  expect([Math.round(m.x), Math.round(m.y), Math.round(m.width), Math.round(m.height)], 'the menu covers its symbol').toEqual([Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]);
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(32);

  for (const [choice, drawing] of [['all', 'la'], ['none', 'ln'], ['direct', 'ld'], ['all', 'la']]) {
    await menu.selectOption(choice);
    expect(await page.evaluate(() => window.__t.m().lines), 'the 3D view is told').toBe(choice);
    expect(await linesShown(page), `the drawing for ${choice} lines`).toEqual([drawing]);
  }

  // The choice is remembered, and the right drawing is there as soon as the page opens again.
  await page.reload();
  await page.waitForFunction(() => window.__t && document.documentElement.dataset.ready === '1');
  await expect(menu).toHaveValue('all');
  expect(await linesShown(page)).toEqual(['la']);
});

// The lines menu used to be 40 tall and set the height of the header row. Its symbol has to keep that height,
// or everything in the header slides up a little.
test('turning the menu into a symbol does not change how tall the header is', async ({ page }) => {
  await openApp(page);
  const tall = await page.evaluate(() => { const b = document.querySelector('#linesbox'), cs = getComputedStyle(b);
    return { header: Math.round(document.querySelector('header').getBoundingClientRect().height), box: Math.round(b.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom)) }; });
  expect(tall).toEqual({ header: 64, box: 40 });
});

// Changed on purpose on December 24, 2026, with the cut list (18): this used to read the note on a minor's card, "on the same scale as Tiers", with the pyramid beside the word. The word Tiers went from that note
// and its pyramid went with it. The one sentence left that names a header button is in What to take next, when nothing is planned: it names Optimize.
test('a sentence that names a header button shows that button\'s symbol next to the name', async ({ page }) => {
  await openApp(page);
  await skipWelcome(page);
  await page.evaluate(() => { window.__t.ACT.buildrest(); window.__t.go({ side: 'next' }); });
  const note = page.locator('#side p', { hasText: 'Press Optimize' });
  await expect(note).toHaveText('Nothing is planned for next semester. Press Optimize, the  button at the top, to fill it in.');
  const [inNote, inHeader] = [await note.locator('svg.insym').innerHTML(), await page.locator('#opt svg').innerHTML()];
  expect(inNote, 'the same drawing as the Optimize button').toBe(inHeader);
  const size = await note.locator('svg.insym').boundingBox();
  expect(Math.round(size.width), 'small enough to sit in a line of text').toBe(16);
  // The note on a minor's card no longer names Tiers, so it has no drawing in it.
  await page.evaluate(() => window.__t.go({ side: 'minor', minor: 'premed' }));
  const gpa = page.locator('#side p.s', { hasText: 'Average GPA from Course Critique.' });
  // Changed on purpose on December 25, 2026: nothing is marked older since every class was read off Course Critique.
  await expect(gpa).toHaveText('Average GPA from Course Critique. Small classes can swing a lot.');
  await expect(gpa.locator('svg')).toHaveCount(0);
});

test('a masters plan keeps the word Electives on the button, since it does a different job there', async ({ page }) => {
  await openApp(page);
  await skipWelcome(page);
  // Start the one year masters the way the picker does.
  await page.evaluate(() => window.__t.ACT.mprog('mbid'));
  await expect(page.getByRole('heading', { name: 'Pick my electives' })).toBeVisible();
  await page.keyboard.press('Escape');

  const opt = page.locator('#opt');
  // The word has to be on screen, not only in the page. toHaveText alone would pass with the word hidden.
  await expect(opt.locator('span')).toBeVisible();
  await expect(opt.locator('span')).toHaveText('Electives');
  expect(await opt.evaluate(e => e.innerText.trim()), 'what a student reads on the button').toBe('Electives');
  await expect(opt.locator('svg')).toBeHidden();
  await expect(opt).toHaveAttribute('aria-label', 'Electives');
  await expect(page.locator('header').getByRole('button', { name: 'Electives', exact: true })).toBeVisible();
  // The view buttons and More are symbols in every plan.
  for (const [sel, name] of SYMBOLS.filter(s => /view|more/.test(s[0]))) expect(await look(page, sel), name).toMatchObject({ words: '', drawn: true, label: name });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the symbols all fit across the top and none sits on another', async ({ page }) => {
    await openApp(page);
    const boxes = [];
    for (const [sel, name] of SYMBOLS) {
      await expect(page.locator(sel), name).toBeVisible();
      const b = await look(page, sel), r = await page.locator(sel).boundingBox();
      expect(b, name).toMatchObject({ words: '', drawn: true, inside: true, label: name });
      expect(r.x >= 0 && r.x + r.width <= 390, `${name} is on the screen`).toBe(true);
      expect(Math.min(r.width, r.height), `${name} is big enough for a thumb`).toBeGreaterThanOrEqual(32);
      boxes.push([name, r]);
    }
    for (const [a, A] of boxes) for (const [b, B] of boxes) if (a < b) expect(A.x + A.width <= B.x + 0.5 || B.x + B.width <= A.x + 0.5 || A.y + A.height <= B.y + 0.5 || B.y + B.height <= A.y + 0.5, `${a} and ${b} do not overlap`).toBe(true);
  });

  // Symbols are narrower than the words were, so more of the header fits on a narrow screen's first row.
  // The first try let that squeeze the plan name to "My p..." and the search hint to "Find a clas".
  test('narrower buttons do not squeeze the plan name or the search hint', async ({ page }) => {
    await openApp(page);
    for (const width of [360, 390, 402, 412, 430, 480, 520, 560, 600, 720, 820]) {
      await page.setViewportSize({ width, height: 844 });
      const got = await page.evaluate(() => {
        const name = document.querySelector('#pname'), q = document.querySelector('#q'), header = document.querySelector('header').getBoundingClientRect();
        // Is the hint cut? Adding up the letters is not enough, because the box also keeps room for its clear button.
        // So put the hint in as if it were typed, and ask the box whether it runs over.
        let hintCut = null;
        if (q.offsetParent) { q.value = q.placeholder; hintCut = q.scrollWidth > q.clientWidth; q.value = ''; }
        return { name: name.textContent, nameCut: name.scrollWidth > name.offsetWidth, hintCut, tall: Math.round(header.height) };
      });
      expect(got.name, 'a new plan is called My plan').toBe('My plan');
      expect(got.nameCut, `the plan name is whole on a screen ${width} wide`).toBe(false);
      if (got.hintCut !== null) expect(got.hintCut, `the search hint is whole on a screen ${width} wide`).toBe(false);
      // Each symbol has its name under it since December 24, 2026, first up to 560 wide and from that evening at every width, so two rows are taller: 130 at most, where it was 100.
      expect(got.tall, `the header is two rows at most on a screen ${width} wide`).toBeLessThanOrEqual(130);
    }
  });
});

// December 23, 2026. A two way choice added to the Optimize questions borrowed the class name of these two buttons, and its rules quietly gave them a box and a line between them.
// The questions have their own class now, .sg. This holds the look the owner approved, so a new rule cannot change it again without a test going red.
test('the Stack and Flat buttons keep their look, with no box around them and no line between them', async ({ page }) => {
  await openApp(page);
  const look = await page.evaluate(() => { const g = document.querySelector('header .seg'), c = getComputedStyle(g), b = [...g.querySelectorAll('button')].map(x => getComputedStyle(x));
    return { box: c.borderTopColor, clip: c.overflow, line: b[1].borderLeftWidth, round: b[0].borderRadius, tall: b[0].minHeight, pad: b[0].padding }; });
  expect(look).toEqual({ box: 'rgba(0, 0, 0, 0)', clip: 'visible', line: '0px', round: '7px', tall: '32px', pad: '3px 8px' });
  // And the sheet behind "Change" does not use that class. Changed on purpose on December 26, 2026: the questions had two such rows. The sheet has one, the goal.
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await page.locator('#opt').click();
  await page.locator('#toast').getByRole('button', { name: 'Change' }).click();
  await expect(page.locator('#modal .sg')).toHaveCount(1);
  await expect(page.locator('#modal .seg')).toHaveCount(0);
});
