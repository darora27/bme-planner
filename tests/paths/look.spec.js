// Light or dark, picked by the student. The owner, December 23, 2026: "there should be both dark mode and light mode for this app".
// The page has always followed the device. This adds a choice at the bottom of More: Auto, Light, Dark. It is kept in this browser only.
const { test, expect, openApp, settle } = require('./app');

// The page is dark when its words are light. The background is painted by the 3D view, so the color of the words is the thing to read.
const ink = page => page.evaluate(() => getComputedStyle(document.body).color);
const isDark = async page => { const [r, g, b] = (await ink(page)).match(/\d+/g).map(Number); return r + g + b > 400; };
const scene = page => page.evaluate(() => window.__t.m().theme.name);

test('More ends with Auto, Light and Dark, and a pick changes the whole page and the 3D view at once', async ({ page }) => {
  await openApp(page);
  expect(await isDark(page)).toBe(false);
  await page.locator('#morebtn').click();
  const look = page.locator('#look');
  await expect(look.getByRole('button')).toHaveText(['Auto', 'Light', 'Dark']);
  await expect(look.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');

  await look.getByRole('button', { name: 'Dark' }).click();
  await expect(look.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
  await expect(look.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'false');
  expect(await isDark(page)).toBe(true);
  await settle(page);
  expect(await scene(page), 'the 3D view is drawn dark too').toBe('d');
  // The menu stays open, so the look can be tried and put back without opening it again.
  await expect(page.locator('#more')).toBeVisible();

  await look.getByRole('button', { name: 'Light' }).click();
  expect(await isDark(page)).toBe(false);
  await settle(page);
  expect(await scene(page)).toBe('l');
});

test('the pick is still there after the page is closed and opened again, and Auto goes back to following the device', async ({ page }) => {
  await openApp(page);
  await page.locator('#morebtn').click();
  await page.locator('#look').getByRole('button', { name: 'Dark' }).click();
  expect(await page.evaluate(() => localStorage.getItem('bme3d-look'))).toBe('dark');

  await page.reload();
  await page.waitForFunction(() => window.__t && window.__t.plan());
  expect(await isDark(page), 'dark from the first moment after a reload').toBe(true);
  await page.locator('#morebtn').click();
  await expect(page.locator('#look').getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

  // Auto forgets the pick. The device here is set to light, so the page is light again, and it turns dark when the device does.
  await page.locator('#look').getByRole('button', { name: 'Auto' }).click();
  expect(await page.evaluate(() => localStorage.getItem('bme3d-look'))).toBe(null);
  expect(await isDark(page)).toBe(false);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await isDark(page)).toBe(true);
});

test('a light pick holds on a device that is set to dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page);
  expect(await isDark(page)).toBe(true);
  await page.locator('#morebtn').click();
  await page.locator('#look').getByRole('button', { name: 'Light' }).click();
  expect(await isDark(page)).toBe(false);
  await settle(page);
  expect(await scene(page)).toBe('l');
});

test('the tab says BME course planner and has its own small picture', async ({ page, request }) => {
  await openApp(page);
  await expect(page).toHaveTitle('BME course planner');
  const href = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(href).toBe('icon.svg');
  for (const f of ['icon.svg', 'icon.png', 'icon-180.png']) { const r = await request.get('/' + f); expect(r.status(), f).toBe(200); expect(r.headers()['content-type'], f).toMatch(/^image\//); }
});
