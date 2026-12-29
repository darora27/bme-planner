// What has to stay true for the planner to be safe to put online. Run with node tests/test-online.js
//
// 1. The page loads nothing from any other site. The 3D library, the font and the PDF reader are files in app/vendor.
// 2. Those files are exact copies of published ones. A recorded fingerprint of each is in tests/vendor.lock.json.
// 3. app/_headers tells the browser to block the page from contacting other sites, and nobody has loosened it.
// 4. The only outside addresses left in the app are links a student clicks, and they all go to Georgia Tech. One more is the board's own mail,
//    behind "Report a mistake", which opens the student's mail program and sends nothing.
//
// When a library is updated on purpose (app/vendor/README.md), run   node tests/test-online.js --accept
const fs = require('fs'), path = require('path'), crypto = require('crypto'), A = require('assert');
const APP = path.join(__dirname, '..', 'app'), VENDOR = path.join(APP, 'vendor'), LOCK = path.join(__dirname, 'vendor.lock.json');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const print = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(VENDOR, f))).digest('hex');
const ours = fs.readdirSync(APP).filter(f => /\.(js|html|css)$/.test(f));            // the planner's own files, not the libraries
const kept = fs.readdirSync(VENDOR).filter(f => /\.(js|woff2)$/.test(f)).sort();     // the library files

if (process.argv.includes('--accept')) {
  const now = Object.fromEntries(kept.map(f => [f, print(f)]));
  fs.writeFileSync(LOCK, JSON.stringify({about: 'A fingerprint (SHA-256) of each file in app/vendor. Do not edit by hand. See app/vendor/README.md.', files: now}, null, 2) + '\n');
  console.log('Recorded', kept.length, 'files in tests/vendor.lock.json'); process.exit(0);
}

// ---------- 1. nothing is loaded from another site
const html = read('index.html');
const loads = [...html.matchAll(/<(?:script|link|img|iframe|source)\b[^>]*?\b(?:src|href)="([^"]+)"/g)].map(m => m[1]);
A.ok(loads.length > 10, 'index.html should load the planner\u2019s scripts');
for (const u of loads) {
  A.ok(!/^(?:[a-z]+:)?\/\//i.test(u), `index.html loads ${u} from another site. Copy the file into app/vendor instead, see app/vendor/README.md.`);
  A.ok(fs.existsSync(path.join(APP, u)), `index.html loads ${u}, which is not in app/`);
}
A.ok(!/@import/.test(read('style.css')), 'style.css must not @import anything');
const fonts = [...read('style.css').matchAll(/url\(([^)]+)\)/g)].map(m => m[1].replace(/['"]/g, ''));
A.ok(fonts.length >= 1, 'style.css should point at the font in app/vendor');
for (const u of fonts) { if (u.startsWith('data:')) continue; A.ok(!/^(?:[a-z]+:)?\/\//i.test(u), `style.css loads ${u} from another site`); A.ok(fs.existsSync(path.join(APP, u)), `style.css points at ${u}, which is not in app/`); }
for (const f of ours) for (const host of ['cdnjs', 'googleapis', 'gstatic', 'jsdelivr', 'unpkg', 'cdn.']) A.ok(!read(f).includes(host), `${f} mentions ${host}. The planner must not load anything from another site.`);

// ---------- 2. the library files are the published ones
A.ok(fs.existsSync(LOCK), 'tests/vendor.lock.json is missing. Run node tests/test-online.js --accept');
const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8')).files;
A.deepStrictEqual(kept, Object.keys(lock).sort(), 'The files in app/vendor do not match the list in tests/vendor.lock.json. If you added or removed one on purpose, run node tests/test-online.js --accept');
for (const f of kept) A.strictEqual(print(f), lock[f], `app/vendor/${f} has changed. These files are exact copies and are never edited. If you updated it on purpose, follow app/vendor/README.md.`);
for (const f of ['three-LICENSE.txt', 'pdfjs-LICENSE.txt', 'archivo-OFL.txt']) A.ok(fs.existsSync(path.join(VENDOR, 'licenses', f)), `app/vendor/licenses/${f} is missing. The licenses have to travel with the files.`);

// ---------- 3. the browser rules are in place and not loosened
const head = read('_headers'), block = head.split(/\n(?=\S)/).find(b => b.startsWith('/*\n'));
A.ok(block, 'app/_headers needs a block for every address, written as /*');
const csp = (block.match(/Content-Security-Policy:\s*(.+)/) || [])[1];
A.ok(csp, 'app/_headers needs a Content-Security-Policy line');
const rule = Object.fromEntries(csp.split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0]).map(d => [d[0], d.slice(1).join(' ')]));
const only = (name, want) => A.strictEqual(rule[name], want, `Content-Security-Policy: ${name} should be exactly ${want}, and it is ${rule[name] || 'missing'}. That line is what stops the page from ${name === 'connect-src' ? 'sending anything to another site' : 'running or loading anything from another site'}.`);
only('default-src', "'self'"); only('script-src', "'self'"); only('connect-src', "'self'"); only('font-src', "'self'"); only('object-src', "'none'"); only('form-action', "'none'"); only('frame-ancestors', "'none'"); only('base-uri', "'none'");
A.ok(!/unsafe-eval|https?:|\*/.test(csp), 'Content-Security-Policy must not allow unsafe-eval, a wildcard or any outside address');
for (const h of ['X-Content-Type-Options: nosniff', 'Referrer-Policy: no-referrer', 'X-Frame-Options: DENY']) A.ok(block.includes(h), `app/_headers lost the line ${h}`);

// ---------- 4. the outside addresses that remain are links to Georgia Tech
for (const f of ours) for (const m of read(f).matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
  A.ok(/^https:/.test(m[0]), `${f} has a link that is not https: ${m[0]}`);
  A.ok(/(^|\.)gatech\.edu$/i.test(m[1]), `${f} mentions ${m[1]}. Every outside address in the planner should be a Georgia Tech page a student chooses to open. If this is one, add its site to this test. If the page loads it, it has to move into app/vendor.`);
}

// ---------- 4b. who made it, and the one address that is not a web page
// The line in the bottom corner (the audit's Part 3 item 2, the owner's pick B): "Made by bmedSAB. Unofficial, not a Georgia Tech page. Classes
// checked December 2026. Report a mistake". It was made by the board, so the owner's name is not on it. Reporting sends nothing by itself: the last
// three words are a link that opens the student's own mail program, addressed to the board. The owner gave the address on December 29, 2026.
// The same line is the foot of More, for a window with no free corner. Both have to say the same thing.
{ const html = read('index.html'), MAIL = 'mailto:bmedsab.gt@gmail.com?subject=BME%20course%20planner', WORDS = 'Made by bmedSAB. Unofficial, not a Georgia Tech page. Classes checked December 2026. Report a mistake';
  const inner = id => { const m = html.match(new RegExp(`<p id="${id}">(.*?)</p>`)); A.ok(m, `index.html has lost the line about who made the planner, #${id}.`); return m[1]; };
  for (const id of ['by', 'by2']) {
    A.strictEqual(inner(id).replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), WORDS, `#${id} should read exactly as the owner wrote it.`);
    A.ok(inner(id).endsWith(`<a href="${MAIL}">Report a mistake</a>`), `Report a mistake in #${id} should be a plain link to the board's mail and nothing else.`); }
  const mails = ours.flatMap(f => [...read(f).matchAll(/mailto:[^"'\s<>)]*/g)].map(m => f + ' ' + m[0]));
  A.deepStrictEqual(mails, ['index.html ' + MAIL, 'index.html ' + MAIL], 'The only mail link in the planner is Report a mistake, in the two places of index.html. The page never writes or sends mail itself.');
  for (const f of ours) for (const m of read(f).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,}/g)) A.strictEqual(m[0], 'bmedsab.gt@gmail.com', `${f} holds a mail address, ${m[0]}. The only one on the page is the board's.`);
  A.ok(!/<form\b/i.test(html), 'The page has no form to send. Reporting a mistake must not send anything by itself.');
  for (const f of ['index.html', 'style.css']) A.ok(!/devan|arora/i.test(read(f)), `${f} names the owner. The planner was made by bmedSAB, and his name is not on it.`); }

// ---------- the deploy command publishes app/ and nothing else
const pkg = require('../package.json');
A.ok(/ deploy \.\/app$/.test(pkg.scripts.deploy || ''), 'npm run deploy should publish ./app');

// 5. Every file the page asks for by name is in the folder, and none of them is left out of what gets published.
// .gitignore leaves out every .png, so that no screenshot is ever published by accident. The two tab icons are .png files the page needs,
// and on December 23, 2026 they were nearly left behind: the page would have asked for two files the published site did not have.
{ const html = read('index.html'), asked = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m => m[1]), ignore = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
  A.ok(asked.length > 15, 'index.html should name its scripts, its style sheet and its icons.');
  for (const f of asked) A.ok(fs.existsSync(path.join(APP, f)), `index.html asks for ${f}, and app/ has no such file.`);
  for (const f of asked.filter(f => /\.png$/.test(f))) A.ok(!ignore.includes('*.png') || ignore.includes('!app/' + f), `${f} is a picture the page needs, and .gitignore would leave it out of what gets published. Add the line !app/${f} under *.png.`);
  // The repo is public. The outside audit, its tests, the cut list and the saved versions are the owner's working papers and stay off GitHub.
  for (const d of ['audit/', 'tests-audit/', 'cuts/', 'backups/']) A.ok(ignore.includes(d), `.gitignore should leave out ${d}. The repo is public.`);
  for (const f of asked) for (const rule of ['*.pdf', '*ranscript*.txt']) A.ok(!new RegExp('^' + rule.replace(/[.]/g, '\\.').replace(/[*]/g, '.*') + '$').test(f), `index.html asks for ${f}, which .gitignore leaves out.`); }

