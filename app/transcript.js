// Reads a Georgia Tech transcript (the text of it) and turns it into a plan. Runs on the student's device only.
// parse(text) -> records. suggest(records) -> what each class probably counts as, plus questions. apply(...) -> a plan.
// Names, birth dates and student numbers are never returned. Letter grades are, and the student chooses whether the plan keeps them.
var Transcript = (function () {
  const P = typeof Plan !== 'undefined' ? Plan : require('./plan.js'), DATA = P.DATA;
  // Other numbers that fill a required BME slot.
  const SAME = {'CS 1371': 'CS 1301/1371', 'CS 1301': 'CS 1301/1371', 'ISYE 3770': 'BMED 2400', 'CEE 3770': 'BMED 2400', 'CHEM 2311': 'CHEM 1315', 'BMED 4602': 'BMED 4602/4723', 'BMED 4723': 'BMED 4602/4723', 'BMED 2210': 'BMED 2110', 'MATH 1554': 'MATH 1553', 'MATH 1564': 'MATH 1553', 'MATH 2561': 'MATH 2551', 'MATH 2562': 'MATH 2552', 'PHYS 2231': 'PHYS 2211', 'PHYS 2232': 'PHYS 2212', 'CHEM 1310': 'CHEM 1211K', 'APPH 1050': 'APPH 1040', 'APPH 1060': 'APPH 1040',
    'MATH 1X51': 'MATH 1551', 'MATH 1X52': 'MATH 1552', 'MATH 1X53': 'MATH 1553', 'MATH 1X54': 'MATH 1553', 'MATH 2X51': 'MATH 2551', 'MATH 2X52': 'MATH 2552'};
  // Closest matches worth confirming, because the BME chart does not list them. Transfer math (an X in the number) is always asked about: it is offered as the
  // matching class, and the student says whether it counted (the audit's Part 1 item 43). plan.js has where its meaning was read.
  const SOFT = new Set(['CHEM 1310', 'MATH 1564', 'MATH 2561', 'MATH 2562', 'PHYS 2231', 'PHYS 2232', 'APPH 1050', 'APPH 1060', 'MATH 1X51', 'MATH 1X52', 'MATH 1X53', 'MATH 1X54', 'MATH 2X51', 'MATH 2X52']);
  const POLI = ['HIST 2111', 'HIST 2112', 'POL 1101', 'PUBP 3000', 'INTA 1200'], REQ = new Set(DATA.required.filter(c => c.title).map(c => c.code));
  const num = c => +(c.match(/\s(\d{4})/) || [])[1] || 0, sub = c => c.split(' ')[0];
  const again = c => /\s\d[89]\d\d/.test(c) && !/\s\d[89]\d\dK/.test(c) || /\s(2699|4699|2698|4698|\d60[0-9])$/.test(c) || sub(c) === 'VIP' || /XX/.test(c); // topics, research and VIP can repeat
  const SEASON = {SPRING: 0, SP: 0, SUMMER: 1, SU: 1, FALL: 2, FA: 2};

  // The grades that earn credit. Anything else on a Georgia Tech row is a try with no passing grade, or a grade that is not in yet.
  const PASS = /^(A|B|C|D|S|T|T[A-DSKP]|K)$/;
  const JOB = /^(COOP|INTN) /; // co-op and internship terms are audit rows, so they become work terms and not classes

  function parse(text) {
    const s = ' ' + String(text).replace(/[\u00a0\s]+/g, ' ') + ' ', out = {recs: [], bme: true, minors: [], ok: false};
    const marks = [], push = (re, f) => { for (const m of s.matchAll(re)) marks.push({i: m.index, ...f(m)}); };
    push(/TRANSFER CREDIT ACCEPTED/gi, () => ({zone: 'transfer'})); push(/INSTITUTION CREDIT/gi, () => ({zone: 'gt'})); push(/TRANSCRIPT TOTALS/gi, () => ({zone: 'end'})); push(/COURSE\(?S?\)? IN PROGRESS/gi, () => ({zone: 'now'}));
    push(/(Current Term|Total Institution)\s+[\d.]+\s+[\d.]+\s+[\d.]+\s+(\d+\.\d+)\s+(\d+\.\d+)(?:\s+(\d\.\d+))?/gi, m => ({tot: /^T/i.test(m[1]) ? 'all' : 'term', h: +m[2], q: +m[3]})); push(/Term:\s*(Spring|Summer|Fall)\s+(\d{4})/gi, m => ({term: {y: +m[2], s: SEASON[m[1].toUpperCase()]}})); push(/\b(SP|SU|FA)\s?(\d{4}):/g, m => ({away: {y: +m[2], s: SEASON[m[1]]}}));
    push(/\s([A-Z]{2,4})\s+(\d[\dX]{3}[A-Z]{0,2})(?=\s)/g, m => ({sub: m[1], no: m[2], at: m.index + m[0].length})); marks.sort((a, b) => a.i - b.i);
    let zone = '', term = null; const body = k => s.slice(marks[k].at, marks[k + 1] ? marks[k + 1].i : s.length);
    marks.forEach((m, k) => {
      if (m.zone) { zone = m.zone; term = null; return; } if (m.term) { term = m.term; return; } if (m.tot) { if (m.tot === 'all') out.gpa = {h: m.h, q: m.q}; else if (zone === 'gt' && term) (out.terms = out.terms || []).push({term, h: m.h, q: m.q}); return; } if (m.away || !m.sub || !zone || zone === 'end' || /^(FALL|TERM|YEAR|CRN)$/.test(m.sub)) return;
      // The grade is the word right before the hours and the quality points. In a Georgia Tech term every row has one, so there a word this reader does not know
      // (IJ, or a grade added some later year) is still read as the grade, and it never counts as a pass. A Georgia Tech row with no grade at all does not either.
      const b = body(k), NUMS = '\\s+(\\d+\\.\\d{2,3})\\s+(\\d+\\.\\d{2})(?:\\s+([AIE])(?=\\s|$))?', g = b.match(new RegExp('^(.*?)\\s(A|B|C|D|F|S|U|V|W|IJ|I|IP|T|T[A-DSKP]|NR|WF|WM|\\*\\*|K|AU)' + NUMS)) || zone === 'gt' && b.match(new RegExp('^(.*?)\\s([A-Z*]{1,3})' + NUMS)), h = !g && b.match(/^(.*?)\s(\d+\.\d{2,3})(?=\s|$)/); if (!g && !h) return;
      const title = (g || h)[1].replace(/^.*\s(US|UG|GS|GR)\s(?=\S)/, '').replace(/^\s*Georgia Tech[^*]*\*?\s*/, '').trim().slice(0, 60), grade = g ? g[2] : zone === 'now' ? 'NOW' : zone === 'gt' ? '' : 'T', hrs = +(g ? g[3] : h[2]);
      out.recs.push({code: m.sub + ' ' + m.no, title, hrs, flag: g && g[5] || '', term: zone === 'transfer' ? null : term,
        is: zone === 'now' || grade === 'NOW' || grade === 'IP' ? 'now' : grade === 'W' || grade === 'WM' ? 'W' : /^(F|U|WF)$/.test(grade) ? 'F' : /^(V|AU)$/.test(grade) ? 'audit' : PASS.test(grade) ? 'ok' : 'open', mark: PASS.test(grade) || grade === 'NOW' || grade === 'IP' ? '' : grade, low: grade === 'D', g: zone !== 'transfer' && g && /^[ABCDF]$/.test(grade) && g[5] !== 'E' ? grade : ''});
    });
    const major = (s.match(/Major and Department\s+(.{0,80})/i) || [])[1] || ''; if (major) out.bme = /Biomedical/i.test(major);
    const mi = (s.match(/\sMinor\s+(.{0,90}?)\s(?:TRANSFER|INSTITUTION|Major|Concentration|Student Type|College)/) || [])[1] || ''; if (/AI.?\/?.?ML|Artificial Intel/i.test(mi) && /Appl/i.test(mi)) out.minors.push('aiml');
    for (const x of P.minorList) if (!x.track && mi.toLowerCase().includes(x.name.toLowerCase())) out.minors.push(x.key); out.minors = [...new Set(out.minors)];
    // Compare with the hours the transcript itself adds up, so a misread shows. A class passed twice earns its hours once (a D, then a B), so only its latest passing
    // row is counted. Research, special topics and the like can be taken again for new hours, and every row of those counts.
    const earned = out.recs.filter(r => r.term && r.is === 'ok' && r.flag !== 'E'), latest = {}; earned.forEach((r, i) => { latest[r.code] = i; });
    const tot = s.match(/Total Institution\s+[\d.]+\s+[\d.]+\s+([\d.]+)/i), mine = earned.filter((r, i) => again(r.code) || latest[r.code] === i).reduce((a, r) => a + r.hrs, 0); out.hours = {read: mine, says: tot ? +tot[1] : null};
    out.ok = out.recs.length > 1 && /transcript|INSTITUTION CREDIT/i.test(s); return out;
  }

  // Remove what is not a class, join lecture and lab, and sort out repeats.
  function tidy(recs) {
    const left = [], gone = [], lost = []; let L = recs.map((r, i) => ({...r, n: i}));
    // An audited class earns nothing and is not a try at it, so it is no class of the plan. It is still on the record, and the review lists it (why V, the transcript's own mark).
    L = L.filter(r => { if (JOB.test(r.code) || /\d{4}R$/.test(r.code) && !r.hrs) return false; if (r.is === 'audit') { if (r.term) gone.push({...r, why: 'V'}); return false; } if (!r.term && r.is === 'ok' && !r.hrs) { lost.push(r); return false; } return true; });
    for (const r of L.filter(r => /^BIOS 110[78]L$/.test(r.code) && r.is === 'ok')) { const m = L.find(x => x.code === r.code.slice(0, -1) && x.is === 'ok' && String(x.term && x.term.y + '.' + x.term.s) === String(r.term && r.term.y + '.' + r.term.s)); if (m) { m.parts = [m, r].filter(x => x.g).map(x => [x.g, x.hrs]); m.code += '+L'; m.hrs += r.hrs; L = L.filter(x => x !== r); } }
    const by = {}; for (const r of L) (by[again(r.code) ? r.code + '#' + r.n : r.code] = by[again(r.code) ? r.code + '#' + r.n : r.code] || []).push(r);
    for (const k in by) { const g = by[k], pass = g.filter(r => r.is === 'ok' || r.is === 'now').sort((a, b) => (b.is === 'now') - (a.is === 'now') || (b.flag === 'I') - (a.flag === 'I') || !!b.term - !!a.term || when(b) - when(a));
      // Pass a class, take it again and fail, and the first credit is gone, so the class is not kept as done.
      const keep = pass[0] && pass[0].is === 'ok' && pass[0].term && g.some(r => r.is === 'F' && when(r) > when(pass[0])) ? null : pass[0];
      if (keep) left.push(keep); for (const r of g) if (r !== keep && r.term) gone.push({...r, why: r.is === 'W' || r.is === 'F' ? r.is : r.is === 'open' ? 'I' : 'R'}); }
    return {left: left.sort((a, b) => a.n - b.n), gone, lost};
  }
  const when = r => r.term ? r.term.y * 3 + r.term.s : 0;

  function suggest(parsed) {
    const {left, gone, lost} = tidy(parsed.recs), work = parsed.recs.filter(r => JOB.test(r.code) && r.term && r.is !== 'W' && r.is !== 'F'), real = [...left, ...gone, ...work].filter(r => r.term), firstAt = Math.min(...real.map(when)), room = {depth: 3, breadth: 5, soc: 3, hum: 2, poli: 1}, used = new Set();
    const mOpts = new Set(parsed.minors.flatMap(k => ((P.minorList.find(x => x.key === k) || {}).groups || []).flatMap(g => g.opts))), take = (r, kind) => { if (r.kind || room[kind] <= 0) return false; room[kind]--; r.kind = kind; return true; };
    for (const r of left) { const id = REQ.has(r.code) ? r.code : SAME[r.code]; if (id && !used.has(id)) { used.add(id); r.kind = 'req'; r.req = id; r.ask = SOFT.has(r.code); } }
    const each = (kind, f) => left.filter(r => !r.kind && f(r)).forEach(r => take(r, kind));
    each('poli', r => POLI.includes(r.code)); const isSoc = r => DATA.social.includes(r.code) || /^(SS|HTS) \d?X/.test(r.code), isHum = r => DATA.humanities.includes(r.code) || /^HUM /.test(r.code);
    // A class on the social science list takes a spot before credit that only may count as one (HTS 1XXX or SS 1XXX from an AP exam, by the catalog's AP table).
    each('soc', r => DATA.social.includes(r.code) && !isHum(r) && !mOpts.has(r.code));
    each('soc', r => isSoc(r) && !isHum(r) && !mOpts.has(r.code)); each('soc', r => isSoc(r) && !mOpts.has(r.code)); each('hum', r => isHum(r) && !mOpts.has(r.code));
    // Research takes depth spots after the other depth classes, and only up to 6 hours (plan.js has the rule). What is left of it goes to breadth, never both.
    // Research, special topics (BMED 48XX) and graduate BMED classes are always asked about, because the reader cannot know what an advisor counted them as.
    const isRes = r => P.isRes(r.code), unsure = r => isRes(r) || sub(r.code) === 'BMED' && (/^BMED 48\d\d$/.test(r.code) || num(r.code) >= 6000);
    const isDepth = r => P.DEPTH[r.code] || sub(r.code) === 'BMED' && num(r.code) >= 3000 && !isRes(r); each('depth', isDepth);
    let rh = 0; for (const r of left) if (!r.kind && isRes(r) && rh + r.hrs <= 6 && take(r, 'depth')) rh += r.hrs;
    each('breadth', r => mOpts.has(r.code)); each('hum', isHum); each('soc', isSoc); each('breadth', isDepth); each('breadth', isRes); for (const r of left) if (!r.kind && num(r.code) >= 3000 && sub(r.code) !== 'VIP' && r.hrs >= 2 && take(r, 'breadth')) r.ask = true;
    for (const r of left) if (!r.kind) { r.kind = 'none'; r.ask = r.hrs >= 2 && !/^GT /.test(r.code); }
    for (const r of left) if (unsure(r) && r.kind !== 'req') r.ask = true;
    // Required classes that are missing. If something that needs them is already done, there is probably credit the transcript does not show.
    const cs = P.courses(P.fresh()), after = id => { const s = new Set(), go = i => P.links(cs).filter(l => l.a === i).forEach(l => { if (!s.has(l.b)) { s.add(l.b); go(l.b); } }); go(id); return s; };
    const missing = DATA.required.filter(c => c.title && !used.has(c.code)).map(c => { const proof = [...after(c.code)].filter(x => used.has(x) && left.find(r => r.req === x && r.is === 'ok')); const tried = gone.some(r => r.why !== 'R' && (r.code === c.code || SAME[r.code] === c.code)); return {id: c.code, title: c.title, proof: proof[0] || '', credit: false, tried, guess: proof.length > 0 && !tried}; });
    return {recs: left, work, gone, lost, missing, minors: parsed.minors, bme: parsed.bme, first: firstAt};
  }

  // The last day each term takes new classes, from the registrar's calendar. Until that day a term the student is registered for is still being planned:
  // what is registered stays put and other classes can join it. After it the term is under way. Add a row every term (docs/UPDATING.md).
  // A term with no row is judged by ROUGH, about the end of its first week. Seasons are 0 spring, 1 summer, 2 fall, as in when().
  const ADD_BY = {'2027.0': '2027-01-15'}, ROUGH = ['01-15', '05-22', '08-28'], addBy = w => ADD_BY[Math.floor(w / 3) + '.' + w % 3] || Math.floor(w / 3) + '-' + ROUGH[w % 3];
  // The first term that still takes new classes on a day, as when() counts terms. day is the date in Atlanta, like '2027-01-15'.
  const openOn = day => { const y = +day.slice(0, 4); return [y * 3, y * 3 + 1, y * 3 + 2, y * 3 + 3].find(w => day <= addBy(w)); };
  // kinds: each rec.kind after the student checked it. missing[].credit: true when they say they have credit.
  // day is today's date in Atlanta. The page hands it over. Without it the reader works as it did before there was a calendar, which older tests rely on.
  function apply(sg, day) {
    const all = [...sg.recs, ...sg.gone, ...(sg.work || [])].filter(r => r.term), first = sg.first, s0 = first % 3, y0 = Math.floor(first / 3), pre = s0 === 1, p = P.fresh();
    p.first = s0 === 0 ? 'S' : 'F'; p.start = y0; p.pre = pre;
    const base = pre ? first + 1 : first, idx = r => { if (!r.term) return 0; const w = when(r); if (w < base) return .5; let n = 1, k = base; for (;;) { if (k === w) return n; const isSum = (k + 1) % 3 === 1; if (isSum) { if (k + 1 === w) return n + .5; k += 2; } else k++; n++; if (n > P.LAST) return P.LAST; } };
    const last = Math.max(...all.map(idx)), busy = all.some(r => idx(r) === last && r.is === 'now' && r.term); // classes still in progress in the latest term mean it is under way. A grade that is not in yet does not
    if (busy) { p.now = Math.ceil(last); p.live = last % 1 === 0; } else p.now = Math.floor(last) + 1;
    let reg = false; if (day && /^\d{4}-\d\d-\d\d$/.test(day)) { const open = openOn(day), top = Math.max(...all.map(when));
      // Registered for a fall or spring that still takes new classes: that is the semester being planned, and it is not under way yet.
      if (busy && p.live && top >= open) { p.live = false; reg = true; p.until = addBy(top); }
      // Nothing in progress: planning starts with the first term that is not closed, never with one that is over. A summer hangs off the spring before it, so the fall after it is the one.
      else if (!busy) p.now = Math.max(p.now, Math.ceil(idx({term: {y: Math.floor(open / 3), s: open % 3}}))); }
    p.now = Math.max(1, Math.min(P.LAST, p.now));
    const next = p.now + (p.live ? 1 : 0); p.end = Math.min(P.LAST, Math.max(8, next)); p.minors = sg.minors.slice(0, 4);
    for (const k in p.sem) p.sem[k] = Math.max(next, Math.min(p.end, p.sem[k]));
    for (const m of sg.missing) if (m.credit) p.sem[m.id] = 0;
    const keep = (id, code, r, t) => { if (sg.keep === false) return; const parts = r.parts || (r.g ? [[r.g, r.hrs]] : []); if (parts.length) p.grades[id] = {c: code, p: parts, ...(t ? {t} : {})}; };
    const held = new Set(), hold = (id, r) => { if (reg && r.is === 'now' && idx(r) === p.now) held.add(id); return id; };
    for (const [i, r] of sg.recs.entries()) { const t = idx(r); if (r.kind === 'skip') { if (r.term) keep('x' + i, r.code, r, t); continue; } const known = P.DEPTH[r.code] || P.MIN.courses[r.code];
      // The class in a required spot is named as the class the student took, with the hours it carried (MATH 1554 is 4 hours in the spot of MATH 1553, which is 2).
      if (r.kind === 'req') { p.sem[r.req] = t; hold(r.req, r); const took = (P.TOOK[r.req] || []).includes(r.code), sub2 = took || (P.SUB[r.req] || []).includes(r.code); if (sub2) p.pick[r.req] = r.code; if (took) p.custom[r.code.toUpperCase()] = {title: '', hrs: r.hrs}; keep(r.req, sub2 ? r.code : r.req, r); continue; }
      let code = r.code; if (again(code) && Object.values(p.pick).concat(p.extra.map(x => x.name)).some(x => x === code)) { let n = 2; while (Object.values(p.pick).concat(p.extra.map(x => x.name)).includes(`${code} (${n})`)) n++; code = `${code} (${n})`; }
      if (!known || r.hrs !== 3 && !/\+L/.test(code)) p.custom[code.toUpperCase()] = {title: '', hrs: r.hrs}; keep(hold(P.put(p, code, r.hrs, r.kind, t), r), code, r); }
    p.hist = sg.gone.map((r, i) => ({id: 'h' + i, code: r.code, title: P.nameOf(r.code), hrs: r.hrs, t: idx(r), why: r.why, ...(SAME[r.code] ? {fills: SAME[r.code]} : {}), ...(r.mark ? {g: r.mark} : {})})).filter(h => h.why !== 'V'); sg.gone.forEach((r, i) => keep('h' + i, r.code, r));
    p.work = (sg.work || []).map((r, i) => ({id: 'w' + i, kind: /^COOP/.test(r.code) ? 'coop' : /[369]$/.test(r.code) ? 'part' : 'full', name: '', t: idx(r)}));
    // Registered classes are marked as the transcript's before anything is placed, so they stay where they are.
    for (const id of held) p.real[id] = p.sem[id];
    let q = P.clean(p), best = null, hours = 0; // place what is left, adding semesters only if it will not fit
    for (let end = q.end; end <= P.LAST && !best; end++) for (let max = 15; max <= 18 && !best; max++) { const z = P.clean({...q, end}), b = P.build(z, max); if (!b.error) { best = P.clean({...z, sem: {...z.sem, ...b.sem}}); hours = max; } }
    const z = best || q; for (const c of P.courses(z)) if (!c.gone && c.t > 0 && (c.done || z.live && c.t === z.now || held.has(c.id) && c.t === z.now)) z.real[c.id] = c.t; return {p: P.clean(z), fits: !!best, hours};
  }
  return {parse, suggest, apply, tidy, SAME};
})();
if (typeof module !== 'undefined') module.exports = Transcript;
