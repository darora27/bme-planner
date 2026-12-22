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
 for(const d of P.MIN.detailed.filter(d=>d.path))for(const now of[1,3]){const b=P.fresh();b.now=now;const r=P.fill(b,d.key,18),s=P.minor(r.p,d.key),h={};for(const c of P.courses(r.p))h[c.t]=(h[c.t]||0)+c.hrs;console.log(d.key,'from sem',now,s.got+'/'+d.hrs,'done',r.done,'clean',r.ok,'most hrs',r.load,'extra classes',r.extra,JSON.stringify(s.todo));if(d.key==='premed')console.log('  ',P.courses(r.p).filter(c=>d.path.includes(c.code)).map(c=>c.code+' '+c.t).join(', '));if(now===1){A(r.done,d.key);A(r.ok,d.key)}}
 const cs=P.courses(q);A.equal(P.verdict(cs,'BMED 2310',3).v,'early');A.equal(P.verdict(cs,'BMED 2310',8).v,'late');A.equal(P.verdict(cs,'BMED 2310',6).v,'ok');}
console.log('all passed');
