// An old saved copy of one file next to new ones. On December 25, 2026 the owner's Chrome kept its week.js of six days before next to a new ui.js. The new page
// called Week.rows, the old file did not have it, and class cards would not open: "when i click on classes nothing shows up", "there are lots of classes i can
// hoover over but i can not click on". His console said "Uncaught TypeError: Week.rows is not a function at sections". A hard refresh and a new npm start did
// not get him out of it. Every browser test passed the whole time, because each test starts with an empty browser and a server that says to keep nothing.
//
// Two things hold now, and this file tests both. A class card does not lean on a function an old copy may lack. And the page checks, once it has started,
// whether the browser holds an older copy of any of its files than the server has, has the browser fetch them again, and loads once more by itself.
const { test, expect, openApp, settle } = require('./app');
const base = require('@playwright/test'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const APP = path.join(__dirname, '..', '..', 'app');

test('the check for an old saved copy asks about each file the browser did not fetch, and acts only when its copy is older', async ({ page }) => {
  await openApp(page);
  // The page's own check, given a made up browser and server: what the browser holds, what the server has, and a place to write down what it did.
  // The three files are the ones the browser took from its saved copies when it loaded the page.
  const run = (held, server, flag = null) => page.evaluate(async ([held, server, flag]) => {
    const did = { reload: 0, asked: [], sent: 0, flag }, head = h => ({ get: k => h[k] || null });
    const fake = async (u, o) => { const f = u.split('/').pop() || 'index.html', mine = o.cache === 'force-cache', src = mine ? held : server; if (o.method && o.method !== 'GET' || o.body) did.sent++; if (!mine) did.asked.push(f);
      if (src[f] === 'down') throw new Error('no answer'); if (!src[f]) return { ok: false, headers: head({}) }; const [tag, text] = src[f];
      return { ok: true, headers: head(tag.startsWith('W/') || tag.startsWith('"') ? { etag: tag } : tag ? { 'last-modified': tag } : {}), text: async () => text }; };
    const out = await window.__t.fresh({ fetch: fake, urls: ['http://x/', 'http://x/ui.js', 'http://x/week.js'], reload: () => { did.reload++; }, store: { getItem: () => did.flag, setItem: (k, v) => { did.flag = v; } } });
    return { out, ...did, asked: did.asked.sort() }; }, [held, server, flag]);
  const same = { 'index.html': ['Mon, 21 Dec 2026 10:00:00 GMT', 'a'], 'ui.js': ['Fri, 25 Dec 2026 19:39:00 GMT', 'b'], 'week.js': ['Fri, 25 Dec 2026 19:39:00 GMT', 'c'] };
  // The browser and the server have the same files: nothing happens.
  const ALL = ['index.html', 'ui.js', 'week.js'];
  // It only reads: nothing is ever sent, which the guard on every test of this project also watches for.
  expect(await run(same, same)).toEqual({ out: 'fresh', reload: 0, asked: ALL, sent: 0, flag: null });
  // His evening: the browser holds the week.js of December 19 and the server has the one of December 25.
  const held = { ...same, 'week.js': ['Sat, 19 Dec 2026 19:07:00 GMT', 'old'] };
  expect(await run(held, same)).toEqual({ out: ['http://x/week.js'], reload: 1, asked: ALL, sent: 0, flag: '1' });
  // Once per tab: with the mark set it does not ask again, so it can never go round in circles.
  expect(await run(held, same, '1')).toEqual({ out: 'asked', reload: 0, asked: [], sent: 0, flag: '1' });
  // The live site gives tags. The same tag with and without the mark of a weak tag or of the way the file was packed is the same file.
  const cf = t => ({ ...same, 'ui.js': [t, 'b'] });
  expect((await run(cf('W/"0c5b5d"'), cf('"0c5b5d-gzip"'))).out).toBe('fresh');
  expect((await run(cf('W/"0c5b5d"'), cf('W/"77aa01"'))).out).toEqual(['http://x/ui.js']);
  // npm start gives no tag and no date. A copy held from another server is then read and compared letter for letter.
  const bare = t => ({ 'index.html': ['', 'a'], 'ui.js': ['', 'b'], 'week.js': ['', t] });
  expect((await run(held, bare('c'))).out).toEqual(['http://x/week.js']);
  expect((await run(held, bare('old'))).out).toBe('fresh');
  // A copy with no tag and no date cannot be an old one, so the server is not asked about it.
  expect(await run(bare('c'), bare('c'))).toEqual({ out: 'fresh', reload: 0, asked: [], sent: 0, flag: null });
  // On this page, loaded from the test server, the browser fetched every file itself. So the real check finds nothing to ask about and asks nothing.
  expect(await page.evaluate(async () => { const before = performance.getEntriesByType('resource').length; sessionStorage.removeItem('bme3d-fresh'); const out = await window.__t.fresh({ reload: () => { throw new Error('it loaded the page again'); } }); return [out, performance.getEntriesByType('resource').length - before]; })).toEqual(['fresh', 0]);
  // A server that does not answer changes nothing.
  expect(await run(held, { ...same, 'week.js': 'down' })).toEqual({ out: 'fresh', reload: 0, asked: ALL, sent: 0, flag: null });
});

// The whole evening in a real browser with its real saved copies: no made up fetch, no test server, no empty browser. A server like the one npm start used to run
// gives a date with every file and says nothing about saved copies. The browser loads the page with a week.js that lacks rows and has not changed in six days.
// Then week.js changes in the folder and the page is loaded again with a plain reload, once from the same kind of server and once from the one npm start runs now.
for (const second of ['the same server', 'the server npm start runs now']) {
  base.test(`a browser that holds a six day old week.js gets the new one by itself after a plain reload, from ${second}`, async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'old-copy-')), app = path.join(root, 'app'), DAY = 86400e3, asked = []; let bare = false;
    fs.cpSync(APP, app, { recursive: true });
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    // The older week.js: the same file without the function the class card asks for.
    const real = fs.readFileSync(path.join(APP, 'week.js'), 'utf8'), older = real.replace(/\n  const rows = code => [^\n]+\n/, '\n').replace('ways, hits, rows, has:', 'ways, hits, has:');
    expect(older).not.toBe(real); expect(older).not.toContain('rows');
    fs.writeFileSync(path.join(app, 'week.js'), older);
    for (const f of walk(app)) { const t = new Date(Date.now() - (/[\\/](ui\.js|index\.html)$/.test(f) ? 1000 : 6 * DAY)); fs.utimesSync(f, t, t); }
    const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
    const server = http.createServer((req, res) => { const name = decodeURIComponent(req.url.split('?')[0]), file = path.join(app, name === '/' ? 'index.html' : name);
      fs.stat(file, (e, st) => { if (e || !st.isFile()) { res.writeHead(404); return res.end(); } const type = TYPES[path.extname(file)] || 'application/octet-stream', lm = new Date(Math.floor(st.mtimeMs / 1000) * 1000).toUTCString(), since = req.headers['if-modified-since'];
        if (req.method === 'GET') asked.push(name);
        if (bare) res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); else if (since && new Date(since) >= new Date(lm)) { res.writeHead(304, { 'Last-Modified': lm }); return res.end(); } else res.writeHead(200, { 'Content-Type': type, 'Last-Modified': lm, 'Content-Length': st.size });
        req.method === 'HEAD' ? res.end() : fs.createReadStream(file).pipe(res); }); });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const chrome = process.env.CHROME_PATH, ctx = await base.chromium.launchPersistentContext(path.join(root, 'profile'), { ...(chrome ? { executablePath: chrome } : { channel: 'chromium' }), viewport: { width: 1360, height: 820 }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
    try {
      const page = ctx.pages()[0] || await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(String(e.message)));
      await page.addInitScript(() => { try { localStorage.setItem('bme3d-tour', '1'); } catch (e) {} });
      const ready = () => page.waitForFunction(() => window.__t && window.__t.fresh, null, { timeout: 30000 });
      const cards = () => page.evaluate(() => { const m = window.__t.m(), bad = []; for (const c of m.cs.filter(c => !c.gone)) { try { window.__t.go({ sel: c.id, side: null, focus: null }); } catch (e) {} const h = (document.querySelector('#side h2') || {}).innerText || ''; if (h !== c.code && !(c.slot && !c.filled)) bad.push(c.id); } window.__t.go({ sel: null }); return bad; });
      await page.goto(`http://127.0.0.1:${server.address().port}/`); await ready();
      // With the older week.js every class card still opens, because the card no longer leans on the new function.
      expect(await page.evaluate(() => typeof Week.rows)).toBe('undefined');
      expect(await cards()).toEqual([]);
      // The new week.js lands in the folder, the way a save does.
      fs.writeFileSync(path.join(app, 'week.js'), real); bare = second !== 'the same server'; asked.length = 0;
      await page.reload(); await ready();
      // The page comes up, sees the older copy, fetches the file again and loads once more by itself, and says so.
      await expect(page.locator('#toast')).toContainText('The browser was using an old copy of this page, so it loaded again.', { timeout: 30000 });
      await ready();
      expect(await page.evaluate(() => typeof Week.rows)).toBe('function');
      expect(asked).toContain('/week.js');
      expect(await cards()).toEqual([]);
      // One more plain reload: the copy is good now, so nothing loads twice and nothing is said.
      await page.locator('#toast').getByRole('button', { name: 'Ok' }).click(); await page.reload(); await ready(); await page.waitForTimeout(1500);
      await expect(page.locator('#toast')).toBeHidden();
      expect(await page.evaluate(() => typeof Week.rows)).toBe('function');
      expect(errors).toEqual([]);
    } finally { await ctx.close(); server.close(); fs.rmSync(root, { recursive: true, force: true }); }
  });
}
