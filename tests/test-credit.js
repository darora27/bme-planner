const P=require('../app/plan.js'),C=require('../app/credit.js'),O=require('../app/optimize.js'),A=require('assert');
const at0=p=>P.courses(p).filter(c=>c.t===0).map(c=>c.id).sort(),mk=c=>P.blank(C.apply(P.fresh(),{has:[],skip:[],...c}));
let p=mk({ap:{calcbc:5,lang:4,lit:5,physm:4,physe:5,csa:4,chem:5,ush:5,gov:5,macro:4,psych:5,stats:5,bio:4,span:4}});
for(const x of ['MATH 1551','MATH 1552','ENGL 1101','PHYS 2212','CS 1301/1371','CHEM 1211K','Poli Sci/US Hist','Social Science 1','Social Science 2','Social Science 3','Humanities 1','Humanities 2'])A(at0(p).includes(x),x);
A(!at0(p).includes('PHYS 2211'),'a 4 in mechanics is not credit');A.equal(P.courses(p).filter(c=>c.t>0).length,0);A.deepEqual(P.issues(P.courses(p)),{});
const l=C.look(p);A(l.can.some(c=>c.id==='PHYS 2211')&&l.can.some(c=>c.id==='BMED 2110')&&!l.can.some(c=>c.id==='MATH 2551'));A.equal(l.hrs,2+4+3+4+3+4+3+9+6);
A.equal(P.courses(p).find(c=>c.id==='Social Science 1').t,0);
// the optimizer keeps the credit
const b=O.best(p,{likes:'',minor:'none',aim:'time',max:16});A(b);A.deepEqual(P.issues(P.courses(b.p)),{});for(const x of at0(p))A(at0(b.p).includes(x));
// reopen and save again changes nothing, and taking an exam away puts the class back on the list
const f=C.from(p);A.deepEqual(f.has,[]);A.deepEqual(f.skip,[]);A.deepEqual(at0(C.apply(p,f)),at0(p));A.deepEqual(at0(C.apply(b.p,C.from(b.p))),at0(b.p));
const g=C.from(p);delete g.ap.calcbc;const r=C.apply(p,g);A(r.out['MATH 1551']&&r.out['MATH 1552']);
// a class the student would rather take stays that way
{const z=P.clean(JSON.parse(JSON.stringify(b.p)));z.sem['MATH 1552']=1;const h=C.from(z);A.deepEqual(h.skip,['MATH 1552']);A.equal(P.courses(C.apply(z,h)).find(c=>c.id==='MATH 1552').t,1);}
// other credit
p=mk({ap:{},has:['MATH 1551','Social Science 1','PSYC 1101','ENGL 1101']});A.deepEqual(at0(p),['ENGL 1101','MATH 1551','Social Science 1','Social Science 2']);A.deepEqual(C.from(p).has.sort(),['ENGL 1101','MATH 1551','PSYC 1101','Social Science 1']);
A.deepEqual(at0(mk({ap:{calcab:4,calcbc:3}})),['MATH 1551']);A.equal(at0(mk({ap:{world:5,afam:5}})).length,2);A.equal(at0(mk({ap:{}})).length,0);A(at0(mk({ap:{comp:5,gov:5}})).length===1);
for(const a of C.AP)for(const s of [1,2,3,4,5]){const z=mk({ap:{[a.key]:s}});A.deepEqual(P.clean(JSON.parse(JSON.stringify(z))),z);A.deepEqual(at0(C.apply(z,C.from(z))).filter(x=>!/^ap/.test(x)),at0(z).filter(x=>!/^ap/.test(x)),a.key+s);}
{const all=Object.fromEntries(C.AP.map(a=>[a.key,5])),z=mk({ap:all});A.deepEqual(P.issues(P.courses(z)),{});A(O.best(z,{likes:'',minor:'none',aim:'time',max:16}));}
// score reports in a few layouts
const S=t=>Object.fromEntries(C.read(t).map(x=>[x.key,x.score]));
A.deepEqual(S('AP® Score Report 2026 AP Calculus BC Score 5 Calculus AB Subscore 4 AP English Language and Composition 4 May 13, 2026 AP Physics C: Mechanics 3 AP Physics C: Electricity and Magnetism 5 AP United States History (07) 2025 4'),{calcbc:5,lang:4,physm:3,physe:5,ush:4});
A.deepEqual(S('2025 Calculus BC 5 Extremely Qualified 2025 Calculus AB Subgrade 5 2024 World History: Modern 4 Well Qualified 2024 Computer Science Principles 5 2025 Computer Science A 4 Precalculus 3'),{calcbc:5,world:4,csp:5,csa:4,precalc:3});
A.deepEqual(S('AP Chemistry Your Score: 4 out of 5 AP Chemistry Your Score: 5 out of 5'),{chem:5});A.deepEqual(S('AP Biology score pending'),{bio:0});A.deepEqual(S('Government and Politics: United States 4 Government and Politics: Comparative 5 U.S. Government and Politics 3'),{gov:4,comp:5});A.deepEqual(S('my dog ate 4 shoes'),{});
console.log('credit tests passed');
