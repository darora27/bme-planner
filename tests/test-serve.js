// npm start has to serve the site so that a browser never keeps an old saved copy of one file next to new ones.
// On December 25, 2026 it did: npm start ran Python's built in server, which says nothing about saved copies. The owner's browser kept its week.js of six days
// before next to the new ui.js, and class cards that show sections would not open ("when i click on classes nothing shows up", "i cant click on certain
// classes"). The browser tests could not see it, because they use tests/paths/serve.js, which tells the browser to keep nothing. So npm start uses that
// server too, and this test starts it for real and reads what it sends.
const A = require('assert'), fs = require('fs'), path = require('path'), http = require('http'), net = require('net'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

A.equal(pkg.scripts.start, 'node tests/paths/serve.js 8000', 'npm start no longer runs the server that tells the browser to keep nothing');
A(!/http\.server/.test(JSON.stringify(pkg.scripts)), 'a script in package.json runs Python\'s built in server again');
// The live site is told the same by Cloudflare itself, and nothing in _headers may undo that.
A(!/cache-control/i.test(fs.readFileSync(path.join(ROOT, 'app', '_headers'), 'utf8')), 'app/_headers sets Cache-Control. Cloudflare already tells browsers to check every file every time.');

const free = () => new Promise(done => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });
const get = (port, name, headers = {}) => new Promise((done, fail) => http.get({ host: '127.0.0.1', port, path: name, headers }, r => { let n = 0; r.on('data', d => { n += d.length; }); r.on('end', () => done({ status: r.statusCode, headers: r.headers, bytes: n })); }).on('error', fail));

(async () => {
  const port = await free(), child = spawn(process.execPath, [path.join(__dirname, 'paths', 'serve.js'), String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    // The port given on the command line is the one it listens on, which is how npm start asks for 8000.
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('the server did not start in 10 seconds')), 10000); child.stdout.on('data', d => { if (String(d).includes(`:${port}`)) { clearTimeout(t); ok(); } }); child.on('exit', c => no(new Error('the server stopped with code ' + c))); });
    for (const name of ['/', '/index.html', '/ui.js', '/week.js', '/plan.js', '/style.css']) {
      const size = fs.statSync(path.join(ROOT, 'app', name === '/' ? 'index.html' : name.slice(1))).size;
      // Asked the way a browser asks when it holds a copy: the answer is the whole file again, never "your copy is still good".
      const r = await get(port, name, { 'If-Modified-Since': 'Fri, 01 Jan 2100 00:00:00 GMT', 'If-None-Match': '*' });
      A.equal(r.status, 200, `${name}: the server answered ${r.status}`);
      A.equal(r.headers['cache-control'], 'no-store', `${name}: the browser is not told to keep nothing`);
      A.equal(r.bytes, size, `${name}: ${r.bytes} bytes came, the file has ${size}`);
      A(!r.headers['last-modified'] && !r.headers.etag, `${name}: the answer carries a date or a tag a browser could use to trust an old copy`);
      A(/script-src 'self'/.test(r.headers['content-security-policy'] || ''), `${name}: the rules of the live site are not on it`);
    }
    A.equal((await get(port, '/_headers')).status, 404); A.equal((await get(port, '/%2e%2e/package.json')).status, 403);
    // npm start hands out today's record files. Only the browser tests ask for a kept copy, by naming its folder in BME_KEPT (tests/kept.js says
    // why), and then only the three files the board's page can change come from there. Tried with a made up folder, so it shows whatever the real copy holds.
    const text = (p, name) => new Promise((done, fail) => http.get({ host: '127.0.0.1', port: p, path: name }, r => { let s = ''; r.on('data', d => { s += d; }); r.on('end', () => done(s)); }).on('error', fail));
    const THREE = ['data.js', 'notes.js', 'ratings.js'], app = f => fs.readFileSync(path.join(ROOT, 'app', f), 'utf8');
    for (const f of THREE) A.equal(await text(port, '/' + f), app(f), `npm start should hand out today's ${f}`);
    const made = fs.mkdtempSync(path.join(require('os').tmpdir(), 'bme-kept-')), port2 = await free(); for (const f of THREE) fs.writeFileSync(path.join(made, f), `// a made up kept ${f}\n`);
    const kept = spawn(process.execPath, [path.join(__dirname, 'paths', 'serve.js'), String(port2)], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, BME_KEPT: made } });
    try { await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('the second server did not start in 10 seconds')), 10000); kept.stdout.on('data', d => { if (String(d).includes(`:${port2}`)) { clearTimeout(t); ok(); } }); });
      for (const f of THREE) A.equal(await text(port2, '/' + f), `// a made up kept ${f}\n`, `with BME_KEPT set, ${f} should come from the kept folder`);
      for (const f of ['plan.js', 'ui.js', 'minors.js', 'index.html']) A.equal(await text(port2, '/' + f), app(f), `with BME_KEPT set, ${f} should still be today's`);
    } finally { kept.kill(); fs.rmSync(made, { recursive: true, force: true }); }
    A(/BME_KEPT: require\('path'\)\.join\(__dirname, 'tests', 'kept'\)/.test(fs.readFileSync(path.join(ROOT, 'playwright.config.js'), 'utf8')), 'the browser tests should be handed the kept copy in tests/kept');
    A(!/BME_KEPT/.test(JSON.stringify(pkg.scripts)), 'npm start should never hand out the kept copy');
    // A second one on the same port says in plain words that the port is taken, and stops. That is what a second npm start looks like.
    const twice = await new Promise(done => { const c = spawn(process.execPath, [path.join(__dirname, 'paths', 'serve.js'), String(port)], { stdio: ['ignore', 'pipe', 'pipe'] }); let said = ''; c.stderr.on('data', d => { said += d; }); c.on('exit', code => done({ code, said })); });
    A.equal(twice.code, 1); A(twice.said.includes(`Port ${port} is already in use.`) && !/at .*serve\.js/.test(twice.said), 'a second server on the same port did not say so in plain words: ' + twice.said.slice(0, 200));
  } finally { child.kill(); }
  console.log('serve tests passed');
})().catch(e => { console.error(e); process.exit(1); });
