// The prereq fix, blank plans, tiers and T&M.
const P=require('../app/plan.js'),O=require('../app/optimize.js'),T=require('../app/transcript.js'),A=require('assert');
const row=(c,h,g)=>`${c} Georgia Tech-Atlanta * US Some Title ${g} ${h}.000 0.00`,S={F:'Fall',S:'Spring'};
const text=(terms)=>`Unofficial Academic Transcript Major and Department Biomedical Engineering, Dept Minor TRANSFER CREDIT ACCEPTED BY INSTITUTION 202305: INSTITUTION CREDIT ${terms.map(([s,y,L])=>`Term: ${S[s]} ${y} ${L.map(x=>row(...x,'A')).join(' ')}`).join(' ')} TRANSCRIPT TOTALS Total `;
const std={};for(const c of P.DATA.required)if(c.title)(std[c.std]=std[c.std]||[]).push([c.code.replace('1301/1371','1301').replace('4602/4723','4602'),c.hrs]);
const sw=JSON.parse(JSON.stringify(std));// this student really took BMED 3600 after BMED 3100
sw[4]=sw[4].filter(x=>x[0]!=='BMED 3600');sw[6]=[...sw[6],['BMED 3600',3]];
const r=T.apply(T.suggest(T.parse(text([['F',2023,sw[1]],['S',2024,sw[2]],['F',2024,sw[3]],['S',2025,sw[4]],['F',2025,sw[5]],['S',2026,sw[6]]]))));let p=r.p,cs=P.courses(p);
A.deepEqual(P.issues(cs),{},'real history is not a problem');A.equal(p.real['BMED 2110'],3);
A.equal(P.verdict(cs,'BMED 2110',6).v,'late');A.equal(P.verdict(cs,'BMED 2110',3).v,'ok');A.equal(P.verdict(cs,'BMED 2110',1).v,'early');
for(const t of [4,5,6,7,8])A.notEqual(P.verdict(cs,'BMED 2110',t).v,'ok','2110 in '+t);p=P.clean({...p,sem:{...p.sem,'BMED 2110':6}});A(Object.keys(P.issues(P.courses(p))).length>0);A.equal(P.pushLater(p),null,'past classes are never pushed');
// nothing from a transcript is ever a problem, even with the older class still to come
{let z=r.p;z=P.clean({...z,sem:{...z.sem,'BMED 3600':8},real:Object.fromEntries(Object.entries(z.real).filter(([k])=>k!=='BMED 3600'))});A.deepEqual(P.issues(P.courses(z)),{},'BMED 3100 was taken first and that is fine');}
// rules a student changes
{const f=P.fresh(),put=(x,s)=>P.clean({...f,rules:x,sem:{...f.sem,...s}}),bad=x=>Object.keys(P.issues(P.courses(x)));A(bad(put({},{'BMED 3600':6})).includes('BMED 3100'));
A.deepEqual(bad(put({'BMED 3600>BMED 3100':'off'},{'BMED 3600':7,'BMED 3610':8})).filter(k=>k==='BMED 3100'),[]);const fl=put({'BMED 3600>BMED 3100':'flip'},{});A(bad(fl).includes('BMED 3600'));A.equal(P.verdict(P.courses(fl),'BMED 3600',4).v,'early');
A.deepEqual(bad(put({'BMED 3600>BMED 3100':'with'},{'BMED 3600':5})).filter(k=>k==='BMED 3100'),[]);A(P.courses(put({'ENGL 1102>BMED 2110':'before'},{})).find(c=>c.id==='BMED 2110').before.includes('ENGL 1102'));
A.deepEqual(put({'APPH 1040>MATH 1551':'before','MATH 1551>APPH 1040':'before'},{}).rules,{'APPH 1040>MATH 1551':'before'},'circles are dropped');
const o=O.best(fl,{likes:'',minor:'none',aim:'time',max:17});A(o);const c=P.courses(o.p),at=i=>c.find(x=>x.id===i).t;A.deepEqual(P.issues(c),{});A(at('BMED 3100')<at('BMED 3600'),'the optimizer follows the flipped rule');}
// the same check with no transcript
{const f=P.fresh();f.now=7;const c=P.courses(f);A.equal(P.verdict(c,'BMED 2110',6).v,'late');A.deepEqual(P.issues(c),{});}
// blank
let b=P.blank(P.fresh(),true);A.equal(P.courses(b).length,0);A.equal(P.pool(b).length,45);A.deepEqual(P.clean(JSON.parse(JSON.stringify(b))),b);
let k=O.best(b,{likes:'a',minor:'pick',aim:'time',max:16});A.equal(P.courses(k.p).filter(c=>!c.extra).length,45);A.deepEqual(P.issues(P.courses(k.p)),{});
// place some by hand, then fill the rest without moving them
for(const [id,t] of [['MATH 1551',2],['CHEM 1211K',2],['ENGL 1101',1],['APPH 1040',5],['MATH 1552',3]]){delete b.out[id];b.sem[id]=t;}b=P.clean(b);k=O.best(b,{likes:'',minor:'none',aim:'time',max:17});A(k&&!k.moved);for(const [id,t] of [['MATH 1551',2],['CHEM 1211K',2],['ENGL 1101',1],['APPH 1040',5],['MATH 1552',3]])A.equal(P.courses(k.p).find(c=>c.id===id).t,t,id+' stayed');A.deepEqual(P.issues(P.courses(k.p)),{});
// an impossible hand placement still gives a plan and says so
b=P.blank(P.fresh(),true);delete b.out['MATH 1551'];b.sem['MATH 1551']=7;k=O.best(P.clean(b),{likes:'',minor:'none',aim:'time',max:16});A(k&&(k.moved||k.sooner),'says a shorter plan exists');
// one year done, rest blank
{const z=P.blank(T.apply(T.suggest(T.parse(text([['F',2025,std[1]],['S',2026,std[2]]])))).p);A.equal(P.courses(z).length,std[1].length+std[2].length);A.equal(z.now,3);}
// T&M only starts in a fall and keeps its order
{const z=P.fill(P.fresh(),'engbus',18),c=P.courses(z.p),at=x=>c.find(y=>y.code===x).t;A(z.ok,'t&m fits');A(z.done);A.deepEqual(['MGT 3743','MGT 3744','MGT 4741','MGT 4742'].map(at),[5,6,7,8]);console.log('T&M busiest',z.load,'extra classes',z.extra);}
{const g=P.DATA.required.filter(c=>c.title);A.equal(P.tier('BMED 3310'),1);A.equal(P.tier('BMED 2110'),3);A.equal(P.tier('NONE 1'),0);A(g.every(c=>P.onCC(c.code)&&P.tier(c.code)));for(const n of [1,2,3])console.log(n,g.filter(c=>P.tier(c.code)===n).sort((a,b)=>(P.gpa(a.code)||9)-(P.gpa(b.code)||9)).map(c=>c.code).join(', '));}
console.log('builder tests passed');
