// A tiny web server for the browser tests. It hands out the files in app/ and nothing else,
// with the same headers Cloudflare adds in production, so the tests run under the same rules students do.
// The tests start it by themselves. To look at it by hand: node tests/paths/serve.js, then open http://127.0.0.1:8123
const http = require('http'), fs = require('fs'), path = require('path');

const APP = path.join(__dirname, '..', '..', 'app');
const PORT = +process.env.PORT || 8123;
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

http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (name === '/') name = '/index.html';
  const file = path.join(APP, name);
  // Never hand out a file from outside app/, even if the address tries to climb out with ../
  if (file !== APP && !file.startsWith(APP + path.sep)) { res.writeHead(403); return res.end(); }
  // Cloudflare does not serve its own settings file, so neither does this.
  if (name === '/_headers') { res.writeHead(404, headers()); return res.end('Not found'); }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404, headers()); return res.end('Not found'); }
    res.writeHead(200, {...headers(), 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    res.end(body);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Serving app/ at http://127.0.0.1:${PORT}`));
