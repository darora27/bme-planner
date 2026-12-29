// Season marks on the panels. The owner, December 23, 2026: "i kind of want to add some life. like for the fall have like a modern nonchalant football icon design",
// "summer could be like the sun", and for spring "just use the bee". He picked the small mark with one quiet color from a sketch.
// "there is up to 4 springs, ( if someone is here for five spring they really dont need any emoji distraction thing)", so nothing after semester 8.
// Later that morning: "all the icons for fall and summer should but in the same locaiton in that top right corner of the pannel". The mark first sat after the season's name,
// which put the sun on the first line and the football and the bee on the second. Now every mark is in the top right corner of the header.
const { test, expect, openApp, settle } = require('./app');

const marks = page => page.evaluate(() => Object.fromEntries(Object.entries(window.__t.m().info).map(([t, i]) => [t, i.mark])));
// The mark on a panel's header, read from the picture the header was painted on: how many dots are drawn in a mark's color, where the middle of them is
// as a share of the header's width and height, and how many of them are in the left part, where the mark used to be.
const drawn = (page, t) => page.evaluate(async t => {
  const url = window.__t.scene.headPic(t); if (!url) return { n: -1 };
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, sx = 0, sy = 0, left = 0, low = 0;
  // The three mark colors are browns and ambers: clearly more red than blue. The header's own ink is gray. Heavy hours are a stronger orange,
  // drawn at the right of the second line, so the lower right corner is left out of the count.
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (!(d[i + 3] > 60 && d[i] - d[i + 2] > 70 && d[i] > d[i + 1])) continue;
    if (y > c.height * .47) { if (x < c.width * .62) low++; continue; } n++; sx += x; sy += y; if (x < c.width * .62) left++; }
  return { n, x: n ? sx / n / c.width : 0, y: n ? sy / n / c.height : 0, left, low }; }, t);
const tinted = async (page, t) => { const m = await drawn(page, t); return m.n < 0 ? -1 : m.n + m.low; };

test('each semester carries the mark of its season, and a fifth year carries none', async ({ page }) => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await page.evaluate(() => window.__t.scene.open(1));
  await settle(page);

  // Fall, spring, fall, spring.
  const first = await marks(page);
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(t => first[t])).toEqual(['fall', 'spring', 'fall', 'spring', 'fall', 'spring', 'fall', 'spring']);
  // The mark is really drawn on the header, in its own color.
  for (const t of [1, 2]) expect(await tinted(page, t), `semester ${t} has a mark drawn`).toBeGreaterThan(40);
  // It is in the top right corner, above the hours, and nothing is left where it used to sit after the season's name.
  const fall = await drawn(page, 1), spring = await drawn(page, 2);
  for (const [name, m] of [['fall', fall], ['spring', spring]]) { expect(m.x, `${name} mark is at the right`).toBeGreaterThan(.86); expect(m.y, `${name} mark is at the top`).toBeLessThan(.4); expect(m.left + m.low, `${name} mark is not after the season's name`).toBe(0); }
  // The credit panel has no season and no mark.
  await page.evaluate(() => window.__t.move('ENGL 1101', 0));
  await settle(page);
  expect((await marks(page))['0']).toBe('');
  expect(await tinted(page, 0), 'the credit panel has no mark').toBe(0);

  // A summer gets the sun once it has a panel.
  await page.evaluate(() => window.__t.move('APPH 1040', 2.5));
  await settle(page);
  expect((await marks(page))['2.5']).toBe('summer');
  expect(await tinted(page, 2.5)).toBeGreaterThan(40);
  // The sun, the football and the bee are all in the same spot on their panels.
  const sun = await drawn(page, 2.5);
  expect(sun.left + sun.low).toBe(0);
  for (const [name, m] of [['football', fall], ['bee', spring]]) { expect(Math.abs(m.x - sun.x), `the ${name} is as far right as the sun`).toBeLessThan(.02); expect(Math.abs(m.y - sun.y), `the ${name} is as high as the sun`).toBeLessThan(.05); }

  // A ninth semester is a fifth year. It has a panel like any other and no mark.
  await page.evaluate(() => { const p = window.__t.plan(); p.end = 9; p.sem['APPH 1040'] = 9; window.__t.go({}); });
  await settle(page);
  expect((await marks(page))['9']).toBe('');
  expect(await tinted(page, 9), 'semester 9 has no mark').toBe(0);
  // A student who started in a spring has the seasons the other way round.
  await page.evaluate(() => { const p = window.__t.plan(); p.first = 'S'; window.__t.go({}); });
  await settle(page);
  const m = await marks(page);
  expect([m['1'], m['2']]).toEqual(['spring', 'fall']);
});
