// A tiny web server for the browser tests and for npm start. It hands out the files in app/ and nothing else,
// with the same headers Cloudflare adds in production, so the tests and a person at localhost run under the same rules students do.
// The tests start it by themselves on port 8123. npm start runs it on port 8000: node tests/paths/serve.js 8000, then open http://localhost:8000
//
// Why npm start uses this and not Python's built in server, which it used until December 25, 2026. That server says nothing about how long a browser may
// keep its saved copy of a file, so the browser guesses: the longer a file has gone without a change, the longer it trusts its copy. week.js had not
// changed in six days when version 69 changed it together with ui.js. The owner's browser took the new ui.js and kept its old week.js for hours, the new
// page called a function the old file did not have, and some class cards would not open. Every test passed, because the tests never went through that
// server. This one tells the browser to keep nothing (Cache-Control: no-store). The live site tells it to check every file every time, which was read
// off the live site that day: "public, max-age=0, must-revalidate".
const http = require('http'), fs = require('fs'), path = require('path');

const APP = path.join(__dirname, '..', '..', 'app');
const PORT = +process.argv[2] || +process.env.PORT || 8123;
// For the browser tests only. With BME_KEPT set to a folder, the three files the board's page can change are handed out from that folder, and
// the tests set it to tests/kept/, so a test of the page is not failed by a class that really changed. tests/kept.js says more. npm start never sets it.
const KEPT = process.env.BME_KEPT ? Object.fromEntries(['data.js', 'notes.js', 'ratings.js'].map(f => [path.join(APP, f), path.join(path.resolve(process.env.BME_KEPT), f)])) : {};
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8'};

// app/_headers is the file Cloudflare reads. This reads the block that applies to every address, written as /*
// A block for one named site, such as the workers.dev one, is left out here because this is not that site.
function headers() {
  const out = {}; let mine = false, text = '';
  try { text = fs.readFileSync(path.join(APP, '_headers'), 'utf8'); } catch (e) { return out; }
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { mine = line.trim() === '/*'; continue; }
    const at = line.indexOf(':');
    if (mine && at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

const answer = (req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (name === '/') name = '/index.html';
  const file = path.join(APP, name);
  // Never hand out a file from outside app/, even if the address tries to climb out with ../
  if (file !== APP && !file.startsWith(APP + path.sep)) { res.writeHead(403); return res.end(); }
  // Cloudflare does not serve its own settings file, so neither does this.
  if (name === '/_headers') { res.writeHead(404, headers()); return res.end('Not found'); }
  fs.readFile(KEPT[file] || file, (err, body) => {
    if (err) { res.writeHead(404, headers()); return res.end('Not found'); }
    res.writeHead(200, {...headers(), 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    res.end(body);
  });
};
// A port that is taken usually means the planner is already running in another Terminal window. Say so in plain words and stop.
http.createServer(answer).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. The planner may already be running in another Terminal window. Stop it there with Control and C, then run this again.` : String(e)); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => console.log(`Serving app/ at http://localhost:${PORT} (http://127.0.0.1:${PORT})`));
// On some computers localhost means ::1, the same computer by its newer kind of address. Answer there too where the computer has it.
http.createServer(answer).on('error', () => {}).listen(PORT, '::1');
