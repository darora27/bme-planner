// No code may hide behind a comment. Run with node tests/test-comments.js
//
// The app's files pack many statements on one line. Three times a note was added in the middle of such a line with //,
// and everything after it on that line quietly stopped running: the PDF reader's address, the check that lets go of a
// semester that no longer exists, and the mouse parallax. Nothing failed loudly any of those times.
// A note goes on its own line above the code, or at the very end of a line. This test fails if code follows a // note.
const fs = require('fs'), path = require('path'), A = require('assert');
const APP = path.join(__dirname, '..', 'app');

// Where a // note starts on a line, or -1. Skips // inside quotes, inside a regular expression such as /\/\//, and in web addresses.
function noteAt(line) { let q = null;
  for (let i = 0; i < line.length; i++) { const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/' && line[i + 1] === '/' && line[i - 1] !== ':' && line[i - 1] !== '\\') return i; }
  return -1; }
// What code looks like when it is trapped inside a note.
const CODE = [/\b(if|for|while|switch)\s*\(.*\)/, /\b(const|let|var)\s+[A-Za-z_$[{][\w$]*\s*=/, /\breturn\b[^.]*;/, /[\w$)\]]\s*\([^)]*\)\s*;/, /[\w$)\]]\s*=\s*[^=>\s][^;]*;\s*\S/];

const found = [];
for (const f of fs.readdirSync(APP).filter(f => f.endsWith('.js'))) fs.readFileSync(path.join(APP, f), 'utf8').split('\n').forEach((line, n) => {
  const at = noteAt(line); if (at < 0 || !line.slice(0, at).trim()) return;   // no note, or the whole line is a note
  const note = line.slice(at + 2); if (CODE.some(r => r.test(note))) found.push(`${f} line ${n + 1}: ${note.trim().slice(0, 110)}`); });
A.deepStrictEqual(found, [], 'Code is sitting behind a // note, so it does not run. Move the note to its own line above:\n  ' + found.join('\n  '));

// The test has to be able to see the mistake it guards against.
A.ok(noteAt("x = 1; // why if (a) b = 2;") > 0 && CODE.some(r => r.test(" why if (a) b = 2;")), 'the test should catch code after a note');
A.strictEqual(noteAt("const u = 'https://example.com/a'; x()"), -1, 'a web address is not a note');
console.log('ok');
