require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
const P=require('../app/plan.js'),A=require('assert');let p=P.fresh();
A.equal(P.TOTAL,128);A.deepEqual(P.issues(P.courses(p)),{});
let n=0,none=0;for(const id in p.sem)for(const t of P.terms(p)){const q=P.clean(p);q.sem[id]=t;const m=P.pushLater(q);n++;if(!m)none++;else{Object.assign(q.sem,m);A.deepEqual(P.issues(P.courses(q)),{})}
 const r=P.room(p,id);if(t>0)A.equal(r.ok.includes(t),!P.breaks(P.courses(p),id,t).length)}
console.log('moves',n,'no room',none);
const hours=q=>{const h={};for(const c of P.courses(q))h[c.t]=(h[c.t]||0)+c.hrs;return JSON.stringify(h)};
let ok=0,fail=0;const aps=['MATH 1551','MATH 1552','CHEM 1211K','ENGL 1101','PHYS 2211','PHYS 2212','CS 1301/1371','MATH 1553'];
for(let mask=0;mask<256;mask++)for(const now of[1,2,4,6])for(const max of[16,17,18]){const q=P.fresh();aps.forEach((a,i)=>{if(mask>>i&1)q.sem[a]=0});q.now=now;const r=P.build(q,max);if(r.error){fail++;if(mask<1&&fail<9)console.log(now,max,r.error)}else{const old={...q.sem};Object.assign(q.sem,r.sem);ok++;A.deepEqual(P.issues(P.courses(q)),{},JSON.stringify([mask,now]));for(const id in old)if(old[id]<now)A.equal(q.sem[id],old[id]);
 const h=JSON.parse(hours(q));for(const k in h)if(+k>=now)A(h[k]<=max,hours(q))}}
console.log('builds ok',ok,'fail',fail);let q=P.fresh();Object.assign(q.sem,P.build(q,17).sem);console.log(hours(q));q.sem['MATH 1551']=0;q.sem['ENGL 1101']=0;Object.assign(q.sem,P.build(q,17).sem);console.log(hours(q));
q=P.fresh();q.now=7;q.pick['Depth Elective 2']='BMED 4765';console.log(P.build(q,17));q.pick['Breadth Elective 3']='CHEM 3521';let b=P.build(q,18);console.log(b.error||hours({...q,sem:{...q.sem,...b.sem}}));
console.log('tight',P.tight(P.fresh()));for(const i of['BMED 2310','MATH 2552','PHYS 2212'])console.log(i,JSON.stringify(P.room(p,i)));
const cs=P.courses(p),L=P.links(cs);console.time('rows');const r=P.rows(cs,L);console.timeEnd('rows');for(let t=1;t<9;t++)console.log(t,cs.filter(c=>c.t===t).sort((a,b)=>r[a.id]-r[b.id]).map(c=>c.id).join(' | '));
A.equal(P.clean({sem:{'BMED 1000':'x'},extra:[{id:'a',name:'VIP',hrs:99}]}).extra[0].hrs,3);A.equal(P.clean(null).end,8);
{ const q=P.fresh(),M=k=>P.minor(q,k);A.equal(P.minorList.filter(x=>!x.track).length,87);A.equal(M('aiml').got,3);A.equal(M('phys').got,3);for(const k of['hmed','mse','hms','robo','neuro','chem','engbus','csai','cspe','csth'])A.equal(M(k).got,0,k);
 for(const d of P.MIN.detailed)for(const o of [...d.groups.flatMap(g=>g.opts),...(d.path||[])])A(P.DEPTH[o]||P.MIN.courses[o]||P.DATA.required.some(c=>c.code===o),o);
 // Materials is the one path that stops short, 12 of 15 hours. MSE 4325 was on it and is in none of the registrar's class lists from Spring 2023
 // to Spring 2027 (audit of December 23, 2026, Part 2 item 9). The owner still has to name the class that takes its place.
 for(const d of P.MIN.detailed.filter(d=>d.path))for(const now of[1,3]){const b=P.fresh();b.now=now;const r=P.fill(b,d.key,18),s=P.minor(r.p,d.key),h={};for(const c of P.courses(r.p))h[c.t]=(h[c.t]||0)+c.hrs;console.log(d.key,'from sem',now,s.got+'/'+d.hrs,'done',r.done,'clean',r.ok,'most hrs',r.load,'extra classes',r.extra,JSON.stringify(s.todo));if(d.key==='premed')console.log('  ',P.courses(r.p).filter(c=>d.path.includes(c.code)).map(c=>c.code+' '+c.t).join(', '));if(now===1){if(d.key==='mse'){A.equal(s.got,12,'mse path');A(!r.done,'mse is one class short')}else A(r.done,d.key);A(r.ok,d.key)}}
 const cs=P.courses(q);A.equal(P.verdict(cs,'BMED 2310',3).v,'early');A.equal(P.verdict(cs,'BMED 2310',8).v,'late');A.equal(P.verdict(cs,'BMED 2310',6).v,'ok');}
console.log('all passed');
// Taking a minor off takes out the classes that were only there for it. The owner, December 25, 2026: "the classes dont seem to automatically remove themselves".
{ const {PROGS} = require('../app/plan.js'), P = PROGS.bme, O = require('../app/optimize.js').OPTS.bme, A = require('assert');
  const r = O.best(P.fresh(), {likes: 'a', minor: 'aiml', med: true, aim: 'time', max: 17}); let p = r.p; for (const k of ['premed', 'aiml']) if (!p.minors.includes(k)) p.minors.push(k); p = P.clean(p);
  const open = q => P.courses(q).filter(c => c.slot && !c.filled).length, has = (q, code) => P.courses(q).some(c => c.code === code && !c.gone), was = JSON.stringify(p);
  A(P.minor(p, 'aiml').done && P.minor(p, 'premed').done && open(p) === 0, 'the plan this test starts from has changed');
  const only = (key, other) => P.courses(p).filter(c => P.minor(p, key).ids.has(c.id) && !P.minor(p, other).ids.has(c.id) && (c.slot || c.extra)).map(c => c.code).sort();
  // The AI minor: its electives leave, the spots they held open again, and BMED 2400 stays because the degree asks for it by name. Pre-med is untouched.
  const a = P.dropMinor(p, 'aiml'); A.deepEqual(a.p.minors, ['premed']); A.deepEqual(a.out.slice().sort(), only('aiml', 'premed')); A(a.out.length > 2 && a.out.every(c => !has(a.p, c)), 'a class it took out is still in the plan');
  A(has(a.p, 'BMED 2400'), 'BMED 2400 is required and has to stay'); A(P.minor(a.p, 'premed').done, 'pre-med lost a class'); A(open(a.p) > 0, 'no elective spot opened again'); A.deepEqual(P.issues(P.courses(a.p)), {});
  // Pre-med: its extra classes leave, CHEM 2311 goes back to CHEM 1315, and the classes the degree asks for stay.
  const b = P.dropMinor(p, 'premed'); A.deepEqual(b.p.minors, ['aiml']); A.equal(P.courses(b.p).find(c => c.id === 'CHEM 1315').code, 'CHEM 1315'); for (const c of ['CHEM 2311', 'CHEM 2312', 'CHEM 1212K', 'BIOS 1107+L']) A(b.out.includes(c) && !has(b.p, c), c + ' is still in the plan');
  for (const c of ['CHEM 1211K', 'PHYS 2211', 'PHYS 2212']) A(has(b.p, c), c + ' is required and has to stay'); A(P.minor(b.p, 'aiml').done, 'the AI minor lost a class'); A.deepEqual(P.issues(P.courses(b.p)), {});
  // Both off: nothing on top of the degree hours is left, and the plan handed in was not changed.
  const c = P.dropMinor(a.p, 'premed'); A.deepEqual([c.p.minors, P.courses(c.p).filter(x => x.extra).length], [[], 0]); A.equal(JSON.stringify(p), was); A.deepEqual(P.clean(JSON.parse(JSON.stringify(c.p))), c.p);
  // A class that is finished stays. Four semesters in, the pre-med classes of the first two years are history.
  { const q = P.clean({...JSON.parse(was), now: 5}), done = P.courses(q).filter(x => x.done && P.minor(q, 'premed').ids.has(x.id) && (x.slot || x.extra)).map(x => x.code), d = P.dropMinor(q, 'premed');
    A(done.length > 0, 'no pre-med class is finished four semesters in, so this was not tried'); for (const x of done) A(has(d.p, x) && !d.out.includes(x), x + ' is finished and was taken out'); }
  // A class another minor of the plan still counts stays.
  { const other = P.minorList.find(x => !x.groups).key, q = JSON.parse(was), phil = P.courses(q).find(x => x.code === 'PHIL 3101'); A(phil, 'PHIL 3101 is not in the plan'); q.minors.push(other); q.tags[phil.id] = other;
    const d = P.dropMinor(P.clean(q), 'aiml'); A(has(d.p, 'PHIL 3101') && !d.out.includes('PHIL 3101'), 'PHIL 3101 is marked for another minor and was taken out'); }
  console.log('taking a minor off passed'); }
// Adding a minor to a plan where Optimize has already picked a class for every elective spot. The owner, December 25, 2026: "when you add a minor in build it just gets
// thrown to the last semester of courses". The classes take the spots Optimize picked for. Nothing lands on top of the degree in the last semester.
{ const O = require('../app/optimize.js'), ANS = {likes: '', minor: 'none', aim: 'time', max: 16, med: false, tw: []}, full = O.best(P.fresh(), ANS).p;
  const hrs = q => { const h = {}; for (const c of P.courses(q)) h[c.t] = (h[c.t] || 0) + c.hrs; return h; }, top = q => Math.max(...Object.values(hrs(q)));
  A.equal(P.courses(full).filter(c => c.slot && !c.filled).length, 0, 'Optimize left a spot open, so this is not a full plan');
  for (const k of ['aiml', 'hmed', 'phys', 'mse']) { const r = P.fill(full, k, 17), cs = P.courses(r.p), gone = P.courses(full).filter(c => !cs.some(x => x.code === c.code));
    A.equal(r.extra, 0, `${k}: ${r.extra} classes went on top of the degree`); A(r.ok, k + ' does not fit'); A(top(r.p) <= Math.max(17, top(full)), `${k} made a semester heavier: ${JSON.stringify(hrs(r.p))}`);
    // Every class that left the plan was one Optimize had picked, and the result names them.
    A(gone.length > 0, k + ' took no spot, so nothing was tried'); for (const c of gone) A(full.sug[c.id], `${k}: ${c.code} was not a pick of Optimize and is gone`);
    A.deepEqual(r.swapped.slice().sort(), gone.map(c => c.code).sort());
    // A pick that stayed is in the spot it was in, and still marked as a pick.
    for (const id in r.p.sug) A.equal(r.p.pick[id], full.pick[id], `${k}: the pick in ${id} changed`); }
  // A class the student picked keeps its spot.
  { const q = JSON.parse(JSON.stringify(full)), id = 'Depth Elective 1'; delete q.sug[id]; q.pick[id] = 'BMED 4757'; const r = P.fill(P.clean(q), 'aiml', 17);
    A.equal(P.courses(r.p).find(c => c.id === id).code, 'BMED 4757', 'the depth elective the student picked gave up its spot'); }
  // A class that counts toward another minor of the plan keeps its place, even where Optimize put it there.
  { const q = O.best(P.fresh(), {...ANS, minor: 'aiml'}).p; if (!q.minors.includes('aiml')) q.minors.push('aiml'); const z = P.clean(q), mine = P.courses(z).filter(c => P.minor(z, 'aiml').ids.has(c.id)), r = P.fill(z, 'hmed', 17);
    A(mine.length > 3, 'the AI and ML minor is not in the plan, so nothing was tried'); for (const c of mine) A(P.courses(r.p).some(x => x.code === c.code), c.code + ' counted toward AI and ML and was taken out for another minor'); }
  // With nothing picked by Optimize the result is what it always was.
  { const r = P.fill(P.fresh(), 'aiml', 17); A.deepEqual(r.swapped, []); A.deepEqual(r.added, ['PHIL 3101', 'BMED 3201', 'BMED 4478', 'ECE 2026']); }
  console.log('adding a minor to a full plan passed'); }
