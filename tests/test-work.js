require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// Internships and co-ops. Run with node test-work.js
const A=require('assert'),{PROGS}=require('../app/plan.js'),P=PROGS.bme,O=require('../app/optimize.js').OPTS.bme,T=require('../app/transcript.js');
const f=P.fresh(),add=(p,L)=>P.clean({...p,work:[...p.work,...L.map(([kind,t],i)=>({id:'w'+t,kind,t,name:''}))]}),ok=p=>{const c=P.courses(p);A.deepEqual(P.issues(c),{});A(!c.some(x=>!x.gone&&!x.done&&P.busy(p,x.t)),'a class sits in a work term');A(!c.some(P.wrongTerm),'wrong season '+c.filter(P.wrongTerm).map(x=>x.code));const h={};for(const x of c)h[x.t]=(h[x.t]||0)+x.hrs;A(Math.max(...Object.keys(h).filter(t=>t>0).map(t=>h[t]))<=18);A.equal(c.reduce((a,x)=>a+x.hrs,0),128);return p};
let r=P.fitWork(add(f,[['full',4.5]]));A.equal(r.moved,0);ok(r.p);A.equal(r.p.end,8);
r=P.fitWork(add(f,[['part',5]]));A.equal(r.moved,0);ok(r.p);
for(const t of [2,3,4,5,6,7,8]){r=P.fitWork(add(f,[['full',t]]));A(r,'t'+t);ok(r.p);A(r.p.end<=10);for(const c of P.courses(f))if(c.t<t)A.equal(r.p.sem[c.id],c.t,'earlier classes hold');console.log('full',t,'ends',r.p.end,'moved',r.moved);const back=P.fitWork(P.clean({...r.p,work:[]}),t);A(back);ok(back.p);A.equal(back.p.end,8);}
for(const t of [2.5,3,4,4.5,5]){const L=P.coopTerms(f,t);A.equal(L.length,3);A(L.filter(x=>x%1===0).length>=2);r=P.fitWork(add(f,L.map(x=>['coop',x])));A(r);ok(r.p);console.log('coop',t,L.map(x=>P.termName(f,x)).join(', '),'| ends',P.termName(r.p,r.p.end),P.coopNotes(r.p));A.deepEqual(P.coopNotes(r.p),[]);}
A(P.coopNotes(add(f,[['coop',5],['coop',6]])).some(x=>/back to back/.test(x)));A(P.coopNotes(add(f,[['coop',5]]))[0].includes('three work terms'));
A.equal(add(f,[['coop',5],['full',5]]).work.length,1);A.equal(P.clean({...f,work:'x'}).work.length,0);A.equal(PROGS.mbid.clean({...PROGS.mbid.fresh(),work:[{kind:'full',t:1}]}).work.length,0);
// the optimizer plans around work
for(const minor of ['none','engbus'])for(const t of [3,5,6]){const b=O.best(add(f,[['full',t]]),{likes:'r',minor,aim:'time',max:17});A(b);const c=P.courses(b.p);A.deepEqual(P.issues(c),{});A(!c.some(x=>!x.gone&&P.busy(b.p,x.t)),minor+t);A.equal(b.p.work.length,1);}
// work terms on a transcript
const row=(c,g,h)=>`${c} Georgia Tech-Atlanta * US Some Title ${g} ${h}.000 0.00`,tx=`Unofficial Academic Transcript Major and Department Biomedical Engineering, Dept Minor TRANSFER CREDIT ACCEPTED BY INSTITUTION 202305: INSTITUTION CREDIT Term: Fall 2023 ${row('MATH 1551','A',2)} ${row('ENGL 1101','A',3)} Term: Spring 2024 ${row('MATH 1552','B',4)} Term: Summer 2024 ${row('INTN 2000','V',12)} Term: Fall 2024 ${row('COOP 2000','V',12)} Term: Spring 2025 ${row('MATH 1553','A',2)} ${row('INTN 2003','V',3)} TRANSCRIPT TOTALS Total `;
const s=T.suggest(T.parse(tx));A.equal(s.work.length,3);const q=T.apply(s);A.deepEqual(q.p.work.map(w=>[w.kind,w.t]),[['full',2.5],['coop',3],['part',4]]);A(!P.courses(q.p).some(c=>/INTN|COOP/.test(c.code)));A.equal(q.p.now,5);
console.log('work tests passed');
