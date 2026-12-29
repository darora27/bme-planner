// Every plan Optimize builds has to pass the official rules in strict-check.js, and may not change a finished class.
// It came with the audit of December 23, 2026 and failed on the first public version (commit 7d2d38e). It moved here from tests-audit that day, once all 440 plans passed.
// Run: node tests/test-strict.js
const S = require('./strict-check.js'), P = S.P, O = require(S.APP + '/optimize.js').OPTS.bme, C = require(S.APP + '/credit.js');
S.selftest();
const copy = o => JSON.parse(JSON.stringify(o)), done = k => { const p = P.fresh(); p.start = 2026 - (k - 1) / 2; p.now = k + 1; return P.clean(p); };
const starts = {'no credit': P.blank(P.fresh(), true), 'Calc BC': P.blank(C.apply(P.fresh(), {ap: {calcbc: 5}, has: [], skip: []})), '1 semester done': done(1), '3 semesters done': done(3)};
const minors = ['none', 'pick', 'premed', ...P.minorList.filter(x => x.groups && x.path && !x.track).map(x => x.key)], bad = {}; let n = 0, broke = 0;
for (const s in starts) for (const minor of minors) for (const likes of ['', ...Object.keys(O.LIKES)]) {
  const p = starts[s], r = O.best(copy(p), {likes, minor, med: minor === 'premed', aim: 'time', max: 16}); if (!r) continue; n++;
  const L = S.check(r.p).filter(x => x.level === 'error' && (x.rule !== 9 || s !== '3 semesters done')), was = P.courses(p).filter(c => c.t > 0 && c.t < p.now), now = P.courses(r.p); // a minor started late may need a ninth semester
  for (const c of was) { const d = now.find(x => x.id === c.id); if (!d || d.code !== c.code || d.t !== c.t) L.push({rule: 'finished class changed', text: `${c.code} became ${d ? d.code : 'nothing'}`}); }
  if (L.length) broke++; for (const x of L) { const k = `rule ${x.rule}`; bad[k] = bad[k] || {n: 0, eg: `[${s}, minor ${minor}, likes ${likes || 'none'}] ${x.text}`}; bad[k].n++; }
}
for (const k in bad) console.error(`${k}: ${bad[k].n}, e.g. ${bad[k].eg}`);
if (broke) { console.error(`${broke} of ${n} plans break a rule`); process.exit(1); } console.log('strict tests passed', n, 'plans');
