// A class that fell through does not count toward the degree. The owner, December 25, 2026: "any fall through credits should have some sort of dotted line around them
// or there should be a way to indicate or identify easily what is a fall through becayse those eat up credit space that people do not realize". A dotted box around
// the tile was too much for him ("i think the dotted will look bad"), and from a picture of quieter marks he picked the dotted red line under the class number:
// "dotted red is fine so 1 in red". The semester card and the hours card already said "did not count" in words. The tile said nothing.
const { test, expect, openApp, settle, SAVE_KEY } = require('./app');

// The red dots on a tile's face, read from the picture the face was painted on: how many dots of the line's red there are, how many separate runs they make
// along the line, and how far down the face they sit as a share of its height.
const dots = (page, id) => page.evaluate(async id => {
  const url = window.__t.scene.facePic(id); if (!url) return { n: -1 };
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, cols = new Set(); let n = 0, sy = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i + 3] > 120 && d[i] > 150 && d[i] - d[i + 1] > 60 && d[i] - d[i + 2] > 60) { n++; sy += y; cols.add(x); } }
  let runs = 0; for (const x of cols) if (!cols.has(x - 1)) runs++;
  return { n, runs, y: n ? sy / n / c.height : 0 }; }, id);

const withExtras = async page => {
  await openApp(page);
  await page.locator('#tour').getByRole('button', { name: 'Just look around' }).click();
  await page.evaluate(key => { const p = JSON.parse(JSON.stringify(window.__t.plan()));
    p.extra = [{ id: 'xa', name: 'PSYC 1101', hrs: 3, ft: true }, { id: 'xb', name: 'HTS 2100', hrs: 3 }]; p.sem.xa = 1; p.sem.xb = 2;
    localStorage.setItem(key, JSON.stringify({ plans: [{ id: 'main', name: 'My plan', p, at: Date.now() }], cur: 'main' })); }, SAVE_KEY);
  await page.reload(); await settle(page);
};

test('a class that fell through has a dotted red line under its number, and no other tile has one', async ({ page }) => {
  await withExtras(page);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.ft).map(c => c.code))).toEqual(['PSYC 1101']);
  // The line is a row of separate dots under the number, in the lower half of the top line of the face.
  const fell = await dots(page, 'xa');
  expect(fell.n).toBeGreaterThan(150);
  expect(fell.runs).toBeGreaterThan(8);
  expect(fell.y).toBeGreaterThan(.4); expect(fell.y).toBeLessThan(.62);
  // An extra class that counts, a required class in the hardest tier and an open elective spot have no red on their faces.
  for (const id of ['xb', 'CHEM 1211K', 'Depth Elective 1']) expect((await dots(page, id)).n, id).toBe(0);
  // The line is the red of the hardest tier bar, and the card of the class says what it means.
  await page.evaluate(() => window.__t.go({ sel: 'xa' })); await settle(page);
  await expect(page.locator('#side')).toContainText('This does not count toward your degree.');
});

test('the line goes away when the class is given a spot that counts', async ({ page }) => {
  await withExtras(page);
  expect((await dots(page, 'xa')).n).toBeGreaterThan(150);
  await page.evaluate(key => { const s = JSON.parse(localStorage.getItem(key)); delete s.plans[0].p.extra[0].ft; localStorage.setItem(key, JSON.stringify(s)); }, SAVE_KEY);
  await page.reload(); await settle(page);
  expect(await page.evaluate(() => window.__t.m().cs.filter(c => c.ft).length)).toBe(0);
  expect((await dots(page, 'xa')).n).toBe(0);
});
