// GPA by Georgia Tech's rules: A 4, B 3, C 2, D 1, F 0 times credit hours, over GPA hours, cut off after two decimals.
// Pass/fail, withdrawn, AP and transfer classes do not count. Grades live in p.grades[id] = {c: code, p: [[letter, hours], ...], t?}.
// p.base = {h, q} is a GPA the student typed in, and stands in for every finished semester.
var Gpa = (function () {
  const PTS = {A: 4, B: 3, C: 2, D: 1, F: 0}, cut = (q, h) => h ? Math.floor(q / h * 100 + 1e-6) / 100 : null, plain = c => c.replace(/ \(\d+\)$/, '').toUpperCase();
  const MATH5 = ['MATH 1551', 'MATH 1552', 'MATH 1553', 'MATH 2551', 'MATH 2552'];
  const add = (o, parts) => { for (const [g, h] of parts || []) if (g in PTS) { o.h += h; o.q += PTS[g] * h; } return o; };
  // Every class in a semester, with its grade if there is one. A grade is ignored once a different class sits in that spot.
  function rows(P, p) {
    const G = p.grades || {}, cs = P.courses(p).filter(c => c.t > 0 && !c.work), seen = new Set(cs.map(c => c.id));
    const L = cs.map(c => { const g = G[c.id], ok = g && plain(g.c) === plain(c.code); return {id: c.id, code: c.code, title: c.title, hrs: c.gone ? c.tried : c.hrs, t: c.t, fam: c.fam, gone: c.gone || '', slot: c.slot && !c.filled, parts: ok ? g.p : null}; });
    for (const id in G) if (!seen.has(id) && G[id].t > 0) L.push({id, code: G[id].c, title: 'Not in your plan', hrs: G[id].p.reduce((a, x) => a + x[1], 0), t: G[id].t, fam: 'extra', gone: '', off: true, parts: G[id].p});
    return L;
  }
  function calc(P, p) {
    // BME asks for a 2.0 average in two groups of classes, and the GPA card shows each one beside its rule (the audit's Part 1 item 7): the BMED classes the degree
    // requires by name and number (core), and MATH 1551, 1552, 1553, 2551 and 2552 (math). major is every class with a BMED code, which a masters plan still shows.
    const named = new Set(((P.DATA || {}).required || []).filter(q => q.title && /^BMED /.test(q.code)).flatMap(q => { const [a, ...b] = q.code.split('/'); return [q.code, a, ...b.map(x => 'BMED ' + x)]; }));
    // A class the transcript showed in the spot of one of those (MATH 1554 for MATH 1553) is counted with the spot it fills, as it was before the plan named it.
    const L = rows(P, p), done = {h: 0, q: 0}, all = {h: 0, q: 0}, major = {h: 0, q: 0}, core = {h: 0, q: 0}, math = {h: 0, q: 0}, terms = {};
    if (p.base) { done.h = all.h = p.base.h; done.q = all.q = p.base.q; }
    for (const r of L) { const T = terms[r.t] = terms[r.t] || {t: r.t, h: 0, q: 0, L: []}; T.L.push(r); if (!r.parts) continue; add(T, r.parts); const past = r.t < p.now; if (past && p.base) continue; add(all, r.parts); if (past) add(done, r.parts); if (/^BMED /.test(r.code)) add(major, r.parts); if (named.has(r.code) || named.has(r.id)) add(core, r.parts); if (MATH5.includes(r.code) || MATH5.includes(r.id)) add(math, r.parts); }
    for (const t in terms) terms[t].gpa = cut(terms[t].q, terms[t].h);
    const open = L.filter(r => r.t >= p.now && !r.parts && !r.gone).reduce((a, r) => a + r.hrs, 0) + P.pool(p).reduce((a, c) => a + c.hrs, 0);
    return {rows: L, terms: Object.values(terms).sort((a, b) => a.t - b.t), done: cut(done.q, done.h), doneH: done.h, all: cut(all.q, all.h), allH: all.h, allQ: all.q, major: p.base ? null : cut(major.q, major.h), majorH: major.h, core: p.base ? null : cut(core.q, core.h), math: p.base ? null : cut(math.q, math.h), open};
  }
  // The average needed over the hours that have no grade yet to end at the target.
  const need = (c, target) => c.open ? (target * (c.allH + c.open) - c.allQ) / c.open : null;
  return {PTS, cut, add, rows, calc, need, plain, MATH5};
})();
if (typeof module !== 'undefined') module.exports = Gpa;
