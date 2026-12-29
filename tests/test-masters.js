require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
const {PROGS}=require('../app/plan.js'),{OPTS}=require('../app/optimize.js'),W=require('../app/week.js'),A=require('assert');const P=PROGS.mbid,O=OPTS.mbid,f=P.fresh();
A.equal(P.TOTAL,36);A.deepEqual(P.terms(f),[1,2,2.5]);A.deepEqual(P.terms(f).map(t=>P.termName(f,t)),['Fall 2027','Spring 2028','Summer 2028']);const cs=P.courses(f);
for(const t of [1,2,2.5])A.equal(cs.filter(c=>c.t===t).reduce((a,c)=>a+c.hrs,0),12);A.deepEqual(P.issues(cs),{});A.deepEqual(cs.filter(c=>c.wrong).map(c=>c.code),[]);A.deepEqual(P.clean(JSON.parse(JSON.stringify(f))),f);
for(const c of cs)for(const t of [1,2,2.5])A.equal(P.verdict(cs,c.id,t).v==='ok',t===c.t,c.id+' '+t+' '+P.verdict(cs,c.id,t).v);
for(const s of ['F','S','U'])A(W.solve(cs.filter(c=>!c.slot&&c.t==={F:1,S:2,U:2.5}[s]).map(c=>c.code),{},0,s).picks,'week '+s);
for(const l of ['','b','m','a','d','t','n','h','ab','bm','mt']){const r=O.best(f,{likes:l});A.equal(r.filled,2,l);const z=P.courses(r.p),sp=z.filter(c=>c.t===2).map(c=>c.code);A.equal(new Set(sp).size,4);A(W.solve(sp,{},0,'S').picks);A.deepEqual(z.filter(c=>c.wrong).map(c=>c.code),[]);console.log(l||'none',Object.values(r.p.pick).join(' + '));const r2=O.best(r.p,{likes:'t'});A.equal(r2.filled,2)}
console.log('clash',O.pool('grad').filter(c=>!O.fitsWeek(f,'Graduate Elective 1',c)).join());A.equal(PROGS.bme.TOTAL,128);console.log('masters tests passed');
// A masters planned from a BME schedule takes its first fall from that schedule's last semester. The credit panel is not a semester, so a schedule with only AP credit
// placed leaves the masters on its own first fall. ui.js used to read a year off the panel's name, "AP or transfer", and every masters card said "Fall NaN".
{ const ui = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'ui.js'), 'utf8'), B = PROGS.bme;
  A.ok(ui.includes("const y = p.prog === 'bme' && m.cs.some(c => c.done) ? Math.max(0, ...m.cs.map(c => c.t)) : 0; if (y > 0) n.p.start ="), 'A masters should only take its first fall from a BME plan that has a semester with a class in it.');
  A.ok(!/\d{4}$/.test(B.termName(B.fresh(), 0)), 'The credit panel has no year in its name. If it gets one, look at mprog in ui.js again.');
  for (const E of Object.values(PROGS)) if (E !== B) A.ok(E.fresh().start >= 2026, 'A new masters plan should start with a real first fall.'); }
