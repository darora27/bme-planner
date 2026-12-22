const {PROGS}=require('../app/plan.js'),P=PROGS.bme,G=require('../app/guide.js'),O=require('../app/optimize.js'),A=require('assert'),C=require('../app/credit.js');
const mk=s=>s.split(',').map((c,i)=>({id:i,code:c,t:1,hrs:(P.DATA.required.find(r=>r.code===c)||{hrs:3}).hrs})),lv=s=>G.size(P,mk(s),1).level;
A.equal(lv('BMED 1000,CHEM 1211K,ENGL 1101,X,MATH 1551,MATH 1553'),2);A(lv('CS 1301/1371,PHYS 2211,MATH 1552,ENGL 1102,APPH 1040')===3);A(lv('BMED 2110,BMED 3110,BMED 3310,X,X')>=4);A(lv('X,X,X,X')===1);
A(lv('MATH 1552,PHYS 2211,CHEM 1211K,CS 1301/1371,ENGL 1101')===4,'four from the hardest tier');A(G.size(P,mk('BMED 3110,BMED 3310,X,X,X'),1).why[0].includes('both take a lot of time'));
// Walk every semester taking every suggestion. It has to end complete, on time and with nothing broken, whatever the starting point.
const walk=(p,max=8)=>{for(let t=O.next(p);t<=max;t+=.5){if(t>p.end&&P.pool(p).length)p=P.clean({...p,end:Math.ceil(t)});if(!P.terms(p).includes(t))continue;for(const i of G.suggest(P,O,p,t)){delete p.out[i];p.sem[i]=t;}p=P.clean(p);}const cs=P.courses(p);A.equal(P.pool(p).length,0,'all placed');A.deepEqual(P.issues(cs),{});return [1,2,3,4,5,6,7,8].map(t=>G.size(P,cs,t)).map(z=>z.hrs+z.word[0]).join(' ');};
const blank=()=>P.blank(P.fresh(),true);console.log('no credit',walk(blank()));
const keys=C.AP.map(a=>a.key);console.log('AP list',keys.length);
let n=0;for(let k=0;k<60;k++){let s=k*7919+13;const rnd=()=>(s=(s*48271)%2147483647)/2147483647,ap={};for(const x of keys)if(rnd()<.18)ap[x]=rnd()<.5?4:5;let b=P.blank(C.apply(P.fresh(),{ap,has:[],skip:[]}));const w=walk(b);if(k<4)console.log(Object.keys(ap).length,'APs',w);n++;}console.log(n,'random starts finished');
// A student who ignores the advice in the first two semesters still gets a way through.
{let b=blank();for(const [i,t] of [['ENGL 1101',1],['APPH 1040',1],['MATH 1551',1],['Social Science 1',1],['Humanities 1',1],['MATH 1552',2],['ENGL 1102',2],['CHEM 1211K',2],['MATH 1553',2],['BMED 1000',2]]){delete b.out[i];b.sem[i]=t;}b=P.clean(b);console.log('slow start',walk(b,10));}
console.log('guide tests passed');
