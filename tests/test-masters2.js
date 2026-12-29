require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
const {PROGS}=require('../app/plan.js'),{OPTS}=require('../app/optimize.js'),W=require('../app/week.js'),A=require('assert'),S=t=>t===2.5?'U':t===2?'S':'F';
for(const [k,tot] of [['bmems',30],['msa',36]]){const P=PROGS[k],O=OPTS[k],f=P.fresh();A.equal(P.TOTAL,tot);A.deepEqual(P.clean(JSON.parse(JSON.stringify(f))),f);A.deepEqual(P.issues(P.courses(f)),{});let open=0,n=0,seen=new Set();
 for(const ar of P.DATA.areas?P.DATA.areas.map(a=>a.key):[''])for(const l of ['','a','b','m','d','t','n','i','s','h','ab','mn','td']){const r=O.best(f,{likes:l,area:ar}),cs=P.courses(r.p);n++;open+=r.left;if(r.left)console.log('OPEN',k,ar,l,cs.filter(c=>c.slot&&!c.filled).map(c=>c.id).join());
  A.deepEqual(P.issues(cs),{});A.deepEqual(cs.filter(c=>c.wrong).map(c=>c.code),[]);A.equal(new Set(cs.map(c=>c.code)).size,cs.length);A.equal(cs.reduce((a,c)=>a+c.hrs,0),tot);A.deepEqual(P.clean(JSON.parse(JSON.stringify(r.p))),r.p);
  for(const c of cs){if(c.slot&&c.filled){A(O.pool(P.kindOf(c),r.p).includes(c.code),c.code);A.equal(P.lacks(cs,c.code,c.t),'',c.code);seen.add(c.code)}}
  for(const t of [1,2,2.5])A(!W.solve(cs.filter(c=>c.t===t&&!(c.slot&&!c.filled)).map(c=>c.code),{},0,S(t)).clash,k+ar+l+t);
  const tw=['CS 7641','CSE 6740','ISYE 6740'];A(cs.filter(c=>tw.includes(c.code)).length<2);if(!l||l==='ab')console.log(k,ar,l||'-',cs.filter(c=>c.slot).map(c=>c.code+'@'+c.t).join(' '));
  const again=O.best(r.p,{likes:'a',area:ar});A.equal(again.left,r.left);}
 console.log(k,n,'runs, open',open,'different classes',seen.size);}
{const P=PROGS.msa,cs=P.courses(P.fresh());A.notEqual(P.verdict(cs,'MGT 6748',2).v,'ok');const e={...P.fresh(),end:3};A.deepEqual(P.terms(P.clean(e)),[1,2,2.5,3]);}
{const P=PROGS.bmems,O=OPTS.bmems,r=O.best(P.fresh(),{likes:'',area:'img'}),q=O.setArea(JSON.parse(JSON.stringify(r.p)),'neuro');A(!['1','2','3'].some(i=>q.pick['Focus Area '+i]));}
console.log('masters 2 tests passed');
