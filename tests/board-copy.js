// A copy of the project for the tests of the board's page to work on, in a folder of its own. tests/test-board.js and tests/paths/board.spec.js use it.
//
// The page is tried on the records as they are today. A board member may one day save a sheet with no ratings at all, or take every note out, and
// those tests still have to have something to change. So when the copy has no rating or no note, a made up one is put in before anything else,
// and a class that already says where it was read starts without that.
const fs = require('fs'), path = require('path'), {spawnSync} = require('child_process');
module.exports = function boardCopy(root, to) {
  require(path.join(root, 'tools', 'board.js')).copyProject(root, to);
  const read = f => fs.readFileSync(path.join(to, f), 'utf8'), tool = f => { const r = spawnSync(process.execPath, [f], {cwd: to, encoding: 'utf8'}); if (r.status !== 0) throw new Error(`${f} failed on the copy: ${r.stderr || r.stdout}`); };
  const text = read('docs/class-ratings.csv'), eol = /\r\n/.test(text) ? '\r\n' : '\n';
  if (!text.split(/\r?\n/).some(l => /,[1-5],[1-5],[1-5]\s*$/.test(l))) {
    const L = text.split(eol), at = L.findIndex(l => /^class,/i.test(l)) + 1; if (!at || !L[at]) throw new Error('The ratings sheet has no row for a class.');
    L[at] = L[at].split(',').slice(0, 2).concat(['3', '3', '3']).join(',');
    fs.writeFileSync(path.join(to, 'docs/class-ratings.csv'), L.map(l => /^rated by,/i.test(l) ? 'Rated by,A made up board,,,' : /^when,/i.test(l) ? 'When,A made up day,,,' : l).join(eol)); tool('tools/ratings.js'); }
  // A class the board has changed carries where it was read and when. The tests want to see the page ask for that, so the copy starts without.
  const T = require(path.join(to, 'tools', 'data.js')), bme = JSON.parse(read('data/2026/bme.json')), stamped = [...bme.required, ...bme.depth].filter(c => 'source' in c || 'checked' in c);
  if (stamped.length) { for (const c of stamped) { delete c.source; delete c.checked; } fs.writeFileSync(path.join(to, 'data/2026/bme.json'), T.text(bme)); tool('tools/data.js'); }
  const notes = JSON.parse(read('data/2026/notes.json'));
  if (!Object.values(notes.classes).some(n => (n.d || []).length >= 2 && n.d.length <= 3)) { const n = Object.values(notes.classes)[0];
    n.d = ['A made up bullet about the homework', 'A second made up bullet about the exams', 'A third one about the project']; n.g = '2026-2027';
    fs.writeFileSync(path.join(to, 'data/2026/notes.json'), T.text(notes)); tool('tools/data.js'); }
};
