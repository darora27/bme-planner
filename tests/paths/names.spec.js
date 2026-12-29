// A name under each symbol. Idea B in interface-ideas-to-pick.png, the owner's yes on December 24, 2026.
//
// The header buttons are symbols with no words, at his asking, and their names show when the mouse rests on them. A phone has no mouse, so on a phone the names
// never showed. First each symbol got its name under it there, small and gray. The style sheet draws the name from data-n, so a button still holds no words of its own
// and the old test that says so still passes. Of a computer he wrote that the names "may be good on computer too", saw the header drawn with them in
// names-under-symbols.png and said "yes names" that evening. So the names are there at every width now, and the four tests that held a computer to no names
// were changed on purpose. On a computer the header is as tall as it was, 64, and the names sit in the space under the symbols.
const { test, expect, openApp } = require('./app');

const NAMES = [['[data-view=stack]', 'Stack'], ['[data-view=flat]', 'Flat'], ['#linesbox', 'Lines'], ['#tiers', 'Tiers'], ['#findb', 'Find'], ['#build', 'Build'], ['#opt', 'Optimize'], ['#morebtn', 'More']];
const quiet = async page => { const t = page.locator('#tour'); if (await t.isVisible()) { await t.getByRole('button', { name: 'Just look around' }).click(); } };
// The name drawn under one symbol, and the box it takes up: as wide as its letters, centered under the symbol.
const drawn = (page, sel) => page.locator(sel).evaluate(b => { const a = getComputedStyle(b, '::after'), said = a.content === 'none' || a.content === 'normal' ? '' : a.content.replace(/^"|"$/g, ''), r = b.getBoundingClientRect();
  const g = document.createElement('canvas').getContext('2d'); g.font = `${a.fontWeight} ${a.fontSize} ${a.fontFamily}`; const w = said ? g.measureText(said).width : 0, mid = (r.left + r.right) / 2, top = r.top + (parseFloat(a.top) || r.height);
  return { said, words: b.innerText.trim(), size: parseFloat(a.fontSize), box: [mid - w / 2, top, mid + w / 2, top + (parseFloat(a.lineHeight) || 13)], button: [r.left, r.top, r.right, r.bottom] }; });

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('every symbol has its name under it, no name sits on another or on a symbol, and the buttons still hold no words', async ({ page }) => {
    await openApp(page); await quiet(page);
    const all = [];
    for (const [sel, name] of NAMES) { await expect(page.locator(sel), name).toBeVisible(); const d = await drawn(page, sel);
      expect(d.said, `the name under ${name}`).toBe(name);
      if (sel !== '#linesbox') expect(d.words, `${name} holds no words of its own`).toBe(''); // the lines symbol is a menu, and its choices are words
      expect(d.size, `${name} is small but readable`).toBeGreaterThanOrEqual(11);
      expect(d.box[0] >= 0 && d.box[2] <= 390, `the name ${name} is on the screen`).toBe(true);
      expect(d.box[1], `the name ${name} starts under its symbol`).toBeGreaterThanOrEqual(d.button[3] - .5);
      all.push([name, d]); }
    const hit = (A, B) => !(A[2] <= B[0] + .5 || B[2] <= A[0] + .5 || A[3] <= B[1] + .5 || B[3] <= A[1] + .5);
    for (const [a, A] of all) for (const [b, B] of all) { if (a < b) expect(hit(A.box, B.box), `the names ${a} and ${b} overlap`).toBe(false); if (a !== b) expect(hit(A.box, B.button), `the name ${a} sits on the ${b} symbol`).toBe(false); }
    // Two rows of symbols, each with its names, and nothing taller than that.
    expect(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height))).toBeLessThanOrEqual(130);
    // The names are the gray of the small print, not the black of a button.
    expect(await page.evaluate(() => { const probe = document.body.appendChild(document.createElement('i')); probe.style.color = 'var(--soft)'; const want = getComputedStyle(probe).color; probe.remove(); return [getComputedStyle(document.querySelector('#build'), '::after').color === want, getComputedStyle(document.querySelector('#opt'), '::after').color === want]; })).toEqual([true, true]);
  });

  test('the names still fit on narrower phones, with the lock showing too, and the lock says which way it is', async ({ page }) => {
    await openApp(page); await quiet(page);
    for (const [width, lock] of [[360, false], [320, false], [390, true], [360, true]]) {
      await page.setViewportSize({ width, height: 780 });
      await page.evaluate(l => { document.getElementById('lock').hidden = !l; }, lock);
      const all = [];
      for (const [sel, name] of [...NAMES, ...(lock ? [['#lock', 'Locked']] : [])]) { const d = await drawn(page, sel); expect(d.said, `${name} at ${width}`).toBe(name); expect(d.box[0] >= -0.5 && d.box[2] <= width + .5, `the name ${name} is on a screen ${width} wide`).toBe(true); all.push([name, d]); }
      const hit = (A, B) => !(A[2] <= B[0] + .5 || B[2] <= A[0] + .5 || A[3] <= B[1] + .5 || B[3] <= A[1] + .5);
      for (const [a, A] of all) for (const [b, B] of all) { if (a < b) expect(hit(A.box, B.box), `${width} wide${lock ? ' with the lock' : ''}: the names ${a} and ${b} overlap`).toBe(false); if (a !== b) expect(hit(A.box, B.button), `${width} wide${lock ? ' with the lock' : ''}: the name ${a} sits on the ${b} symbol`).toBe(false); }
      expect(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height)), `${width} wide: two rows at most`).toBeLessThanOrEqual(130);
    }
    await page.evaluate(() => { document.getElementById('lock').setAttribute('aria-pressed', 'true'); });
    expect((await drawn(page, '#lock')).said).toBe('Unlocked');
  });

  test('the search box laid over the top row hides the names with their symbols', async ({ page }) => {
    await openApp(page); await quiet(page);
    await page.locator('#findb').click();
    expect(await page.evaluate(() => ['#build', '#opt', '#morebtn', '#findb'].map(s => getComputedStyle(document.querySelector(s), '::after').visibility))).toEqual(['hidden', 'hidden', 'hidden', 'hidden']);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#tiers'), '::after').visibility)).toBe('visible');
  });
});

// Every symbol that is showing right now, with the name drawn under it. Undo shows once something has changed, and the lock once a transcript is in.
const showing = async page => { const out = []; for (const [sel, name] of [...NAMES, ['#undo', 'Undo'], ['#lock', 'Locked']]) if (await page.locator('header ' + sel).isVisible()) out.push([name, await drawn(page, sel)]); return out; };
const hit = (A, B) => !(A[2] <= B[0] + .5 || B[2] <= A[0] + .5 || A[3] <= B[1] + .5 || B[3] <= A[1] + .5);
const tops = page => page.evaluate(() => { const top = s => { const e = document.querySelector(s); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect().top : null; }; return { header: document.querySelector('header').getBoundingClientRect().bottom, toast: top('#toast'), side: top('#side'), more: top('#more') }; });

// Every width a window on a computer can have. Up to 820 the header wraps into rows, the way it does on a phone. From 821 it is one row, 64 tall, as it was before the names.
for (const width of [600, 700, 900, 1024, 1280, 1470]) {
  test(`${width} wide: every symbol has its name under it, Undo too, and nothing that opens under the header lands on a name`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page); await quiet(page);
    // A class is picked, another one moved and a third refused, so the card, Undo and the message box are all on screen.
    // Changed on purpose on December 25, 2026, with the cut list (32): the move alone used to bring the message box. A move is read out and not shown now, so a move the site refuses brings it.
    await page.evaluate(() => { window.__t.go({ sel: 'BMED 2110' }); window.__t.move('APPH 1040', 3); window.__t.move('MATH 1552', 1); });
    await expect(page.locator('#undo')).toBeVisible();
    await expect(page.locator('#toast')).toBeVisible();
    // The message box slides in from a little higher, so wait until it has stopped. Then where things sit is read first, because the box leaves by itself after a few seconds.
    await page.waitForFunction(() => !document.querySelector('#toast').getAnimations().some(a => a.playState === 'running'));
    let at = await tops(page);
    const all = await showing(page);
    // The magnifier only shows where the search box is hidden, 821 to 960 here.
    const want = NAMES.map(n => n[1]).filter(n => n !== 'Find' || (width >= 821 && width <= 960)).concat('Undo');
    expect(all.map(a => a[0]).sort(), `the symbols showing at ${width}`).toEqual(want.sort());
    for (const [name, d] of all) {
      expect(d.said, `the name under ${name} at ${width}`).toBe(name);
      expect(d.size).toBeGreaterThanOrEqual(11);
      expect(d.box[0] >= 0 && d.box[2] <= width, `the name ${name} is on the screen`).toBe(true);
      expect(d.box[1], `the name ${name} starts under its symbol`).toBeGreaterThanOrEqual(d.button[3] - .5);
    }
    for (const [a, A] of all) for (const [b, B] of all) { if (a < b) expect(hit(A.box, B.box), `${width} wide: the names ${a} and ${b} overlap`).toBe(false); if (a !== b) expect(hit(A.box, B.button), `${width} wide: the name ${a} sits on the ${b} symbol`).toBe(false); }
    const lowest = Math.max(...all.map(a => a[1].box[3]));
    if (width >= 821) expect(Math.round(at.header), 'the header on a computer is as tall as it was').toBe(64); else expect(Math.round(at.header)).toBeLessThanOrEqual(130);
    // The message box and the card both start under the lowest name. Where the header wraps, the message box is under the whole header.
    expect(at.toast, 'the message box sits on a name').toBeGreaterThanOrEqual(lowest);
    if (width < 821) expect(at.toast, 'the message box sits on the header').toBeGreaterThanOrEqual(at.header);
    if (width >= 821) expect(at.side, 'the card sits on a name').toBeGreaterThanOrEqual(lowest);
    // The More menu opens under the name of its own button. On a computer it used to open 56 down, which would be across the names.
    await page.locator('#morebtn').click();
    at = await tops(page);
    expect(at.more, 'the More menu opens across the names').toBeGreaterThanOrEqual(all.find(a => a[0] === 'More')[1].box[3]);
  });
}

test.describe('on a phone, after a change', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  // Version 41 put the names under the second row and left the message box where it was, 104 down, which was on those names. It sits under the header now.
  test('Undo has its name, and a message sits under the header and not on the names of the second row', async ({ page }) => {
    await openApp(page); await quiet(page);
    // Changed on purpose on December 25, 2026, with the cut list (32): the same here. The move brings Undo, and a move the site refuses brings the message box.
    await page.evaluate(() => { window.__t.move('APPH 1040', 3); window.__t.move('MATH 1552', 1); });
    await expect(page.locator('#toast')).toBeVisible();
    const at = await tops(page), all = await showing(page);
    expect(all.map(a => a[0])).toContain('Undo');
    for (const [name, d] of all) expect(d.said).toBe(name);
    for (const [a, A] of all) for (const [b, B] of all) { if (a < b) expect(hit(A.box, B.box), `the names ${a} and ${b} overlap`).toBe(false); if (a !== b) expect(hit(A.box, B.button), `the name ${a} sits on the ${b} symbol`).toBe(false); }
    expect(at.toast).toBeGreaterThanOrEqual(at.header);
    expect(at.toast - at.header, 'the message is just under the header, not far down the screen').toBeLessThanOrEqual(16);
    expect(Math.round(at.header)).toBeLessThanOrEqual(130);
  });
});

test('a masters plan keeps the word Electives on its button and draws no second name under it on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openApp(page); await quiet(page);
  await page.evaluate(() => document.body.classList.add('grad'));
  expect((await drawn(page, '#opt')).said).toBe('');
});
