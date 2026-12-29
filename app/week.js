// Finds sections whose times do not clash. solve(codes, wants) -> {picks, none, clash, count}. Runs in the page, no 3D in here.
var Week = (function () {
  const NEW = typeof BME_WEEK !== 'undefined' ? BME_WEEK : require('./times.js'), PAST = (typeof GT_MASTERS !== 'undefined' ? GT_MASTERS : require('./masters.js')).times, DAYS = 'MTWRF', real = {'CS 1301/1371': ['CS 1371', 'CS 1301'], 'BMED 4602/4723': ['BMED 4602', 'BMED 4723'], 'BIOS 1107+L': ['BIOS 1107'], 'BIOS 1108+L': ['BIOS 1108']}, extra = {'BIOS 1107+L': 'BIOS 1107L', 'BIOS 1108+L': 'BIOS 1108L'};
  const hits = (a, b) => a.some(x => b.some(y => x[1] < y[2] && y[1] < x[2] && [...x[0]].some(d => y[0].includes(d)))), odd = id => /^(HP|O\d|RBS|IA|[A-Z]IA)/.test(id);
  // Each way to take one class: a lecture, plus one lab and one studio or recitation when it has them.
  let T = NEW; // the newest term, or the last posted fall, spring or summer for a masters plan
  function ways(code) {
    const out = []; for (const c of real[code] || [code]) { let R = T[c]; if (!R) continue; let main = R.filter(r => r[2] > 0); if (!main.length) main = R; const norm = main.filter(r => !odd(r[0])); if (norm.length) main = norm; const side = R.filter(r => !r[2] && !main.includes(r) && !odd(r[0]));
      for (const l of main) { const mine = side.filter(r => r[0].length > l[0].length && r[0].startsWith(l[0])), loose = side.filter(r => !main.some(x => r[0].length > x[0].length && r[0].startsWith(x[0]))), kinds = {}; for (const r of [...mine, ...loose]) (kinds[r[3]] = kinds[r[3]] || []).push(r);
        let sets = [[l]]; for (const k in kinds) { const nx = []; for (const s of sets) { const seen = new Set(); for (const r of kinds[k]) { const key = JSON.stringify(r[4]); if (seen.has(key) || s.some(x => hits(x[4], r[4]))) continue; seen.add(key); nx.push([...s, r]); } } if (nx.length) sets = nx; }
        for (const s of sets) out.push({code: c, secs: s, at: s.flatMap(r => r[4])}); } }
    if (extra[code] && T[extra[code]]) { const lab = T[extra[code]].filter(r => !odd(r[0])), o2 = []; for (const w of out) for (const r of lab) if (!hits(w.at, r[4])) o2.push({...w, secs: [...w.secs, [extra[code] + ' ' + r[0], ...r.slice(1)]], at: [...w.at, ...r[4]]}); if (o2.length) return dedupe(o2); }
    return dedupe(out);
  }
  function dedupe(L) { const seen = new Set(); return L.filter(w => { const k = w.code + JSON.stringify(w.at); if (seen.has(k)) return false; seen.add(k); return true; }); }
  function cost(at, w) { let s = at.length ? 0 : 30; for (const d of DAYS) { const L = at.filter(m => m[0].includes(d)).sort((a, b) => a[1] - b[1]); if (!L.length) continue; s += 6; if (w.friday && d === 'F') s += 60 * L.length; if (w.late) for (const m of L) if (m[1] < 540) s += 40; if (w.early) for (const m of L) if (m[2] > 1020) s += 40; for (let i = 1; i < L.length; i++) s += Math.max(0, L[i][1] - L[i - 1][2] - 15) / 60 * 2; } return s; }
  function solve(codes, w = {}, skip = 0, season = '') {
    T = season ? PAST[season].c : NEW;
    const none = codes.filter(c => !ways(c).length), L = codes.filter(c => !none.includes(c)).map(c => ({c, W: ways(c).map(x => ({...x, s: cost(x.at, w)})).sort((a, b) => a.s - b.s)})).sort((a, b) => a.W.length - b.W.length), best = []; let n = 0; const keep = skip + 1;
    const go = (i, at, picks) => { if (n++ > 60000) return; if (i === L.length) { const s = cost(at, w) + picks.filter(x => !x.at.length).length * 30; if (best.length < keep || s < best[best.length - 1].s) { best.push({s, picks: [...picks]}); best.sort((a, b) => a.s - b.s); if (best.length > keep) best.pop(); } return; } for (const x of L[i].W) if (!hits(at, x.at)) { picks.push({for: L[i].c, ...x}); go(i + 1, [...at, ...x.at], picks); picks.pop(); } };
    go(0, [], []); if (best.length) return {none, picks: best[Math.min(skip, best.length - 1)].picks, last: best.length <= skip};
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i].W.every(a => L[j].W.every(b => hits(a.at, b.at)))) return {none, clash: [L[i].c, L[j].c]}; return {none, clash: L.map(x => x.c)};
  }
  // Every section of a class on the newest schedule, for the class card: [{id, r}], r as in times.js. A class that stands for two (CS 1301/1371) or comes with
  // a lab class (BIOS 1107+L) gets the class number in front of each section.
  const rows = code => { const keys = [...(real[code] || [code]), ...(extra[code] ? [extra[code]] : [])].filter(k => NEW[k]).sort(); return keys.flatMap(k => NEW[k].map(r => ({id: keys.length > 1 ? k + ' ' + r[0] : r[0], k, r}))); };
  return {PAST, solve, ways, hits, rows, has: c => !!ways(c).length};
})();
if (typeof module !== 'undefined') module.exports = Week;
