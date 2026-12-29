require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
const {PROGS}=require('../app/plan.js'),P=PROGS.bme,G=require('../app/gpa.js'),T=require('../app/transcript.js'),A=require('assert');
A.equal(G.cut(28,8),3.5);A.equal(G.cut(2,3),.66);A.equal(G.cut(11.97,3),3.99);A.equal(G.cut(0,0),null);A.equal(G.cut(3.8*66,66),3.8);
let p=P.fresh();p.now=2;p.grades={'MATH 1551':{c:'MATH 1551',p:[['A',2]]},'CHEM 1211K':{c:'CHEM 1211K',p:[['C',4]]},'PHYS 2211':{c:'PHYS 2211',p:[['B',4]]},'Social Science 1':{c:'PSYC 1101',p:[['A',3]]},bad:{c:'X',p:[['Z',3]]},'MATH 1553':{c:'MATH 1553',p:'A'}};p=P.clean(p);A.deepEqual(Object.keys(p.grades).sort(),['CHEM 1211K','MATH 1551','PHYS 2211','Social Science 1']);A.deepEqual(P.clean(JSON.parse(JSON.stringify(p))),p);
let c=G.calc(P,p);A.equal(c.doneH,6);A.equal(c.done,2.66);A.equal(c.allH,10);A.equal(c.all,2.8); // a grade for a class that is no longer in the spot is ignored
A(Math.abs((c.allQ+G.need(c,3.5)*c.open)/(c.allH+c.open)-3.5)<1e-9);
p.base={h:60,q:228};c=G.calc(P,P.clean(p));A.equal(c.done,3.8);A.equal(c.allH,64);A.equal(P.clean({...p,base:{h:10,q:90}}).base,null);
const row=(a,n,t,g,h,q,f='')=>`${a} ${n} Georgia Tech US ${t} ${g} ${h}.000 ${q}.00 ${f} `;
const tx='Unofficial Academic Transcript Major and Department Biomedical Engineering INSTITUTION CREDIT Term: Fall 2024 '+row('MATH','1551','Differential Calculus','D',2,2,'E')+row('CHEM','1211K','Chem Principles I','B',4,12)+row('BIOS','1107','Bio Principles','A',3,12)+row('BIOS','1107L','Bio Lab','B',1,3)+row('APPH','1040','Health','S',2,0)+row('ENGL','1101','Comp','W',3,0)+'Term: Spring 2025 '+row('MATH','1551','Differential Calculus','A',2,8,'I')+row('PHYS','2211','Physics','F',4,0,'A')+'Term: Fall 2025 '+row('PHYS','2211','Physics','B',4,12,'A')+' TRANSCRIPT TOTALS Total Institution 25.000 18.000 18.000 18.000 47.00 2.61 ';
const r=T.parse(tx);A.deepEqual(r.gpa,{h:18,q:47});const z=T.apply(T.suggest(r)).p,k=G.calc(P,z);A.equal(k.doneH,18);A.equal(k.done,2.61);
const s=T.suggest(r);s.keep=false;A.deepEqual(T.apply(s).p.grades,{});console.log('gpa tests passed');
