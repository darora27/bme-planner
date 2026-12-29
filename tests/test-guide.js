require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// The two checks on the first lines that name BMED 3110 and BMED 3310 used to say those two "both take a lot of time". Since December 24, 2026 the estimate follows the board's
// 2026-2027 guide, which says BMED 3110 needs little work outside lab and BMED 3310 has little homework. They now use classes the guide does call time consuming.
const {PROGS}=require('../app/plan.js'),P=PROGS.bme,G=require('../app/guide.js'),O=require('../app/optimize.js'),A=require('assert'),C=require('../app/credit.js');
const mk=s=>s.split(',').map((c,i)=>({id:i,code:c,t:1,hrs:(P.DATA.required.find(r=>r.code===c)||{hrs:3}).hrs})),lv=s=>G.size(P,mk(s),1).level;
A.equal(lv('BMED 1000,CHEM 1211K,ENGL 1101,X,MATH 1551,MATH 1553'),2);A(lv('CS 1301/1371,PHYS 2211,MATH 1552,ENGL 1102,APPH 1040')===4);A(lv('BMED 2110,BMED 2310,BMED 4602/4723,X,X')>=4);A(lv('X,X,X,X')===1);
A(lv('MATH 1552,PHYS 2211,CHEM 1211K,CS 1301/1371,ENGL 1101')===4,'four from the hardest tier');A(G.size(P,mk('BMED 2110,BMED 2310,X,X,X'),1).why[0].includes('both take a lot of time'));
// Walk every semester taking every suggestion. It has to end complete, on time and with nothing broken, whatever the starting point.
const walk=(p,max=8)=>{for(let t=O.next(p);t<=max;t+=.5){if(t>p.end&&P.pool(p).length)p=P.clean({...p,end:Math.ceil(t)});if(!P.terms(p).includes(t))continue;for(const i of G.suggest(P,O,p,t)){delete p.out[i];p.sem[i]=t;}p=P.clean(p);}const cs=P.courses(p);A.equal(P.pool(p).length,0,'all placed');A.deepEqual(P.issues(cs),{});return [1,2,3,4,5,6,7,8].map(t=>G.size(P,cs,t)).map(z=>z.hrs+z.word[0]).join(' ');};
const blank=()=>P.blank(P.fresh(),true);console.log('no credit',walk(blank()));
const keys=C.AP.map(a=>a.key);console.log('AP list',keys.length);
let n=0;for(let k=0;k<60;k++){let s=k*7919+13;const rnd=()=>(s=(s*48271)%2147483647)/2147483647,ap={};for(const x of keys)if(rnd()<.18)ap[x]=rnd()<.5?4:5;let b=P.blank(C.apply(P.fresh(),{ap,has:[],skip:[]}));const w=walk(b);if(k<4)console.log(Object.keys(ap).length,'APs',w);n++;}console.log(n,'random starts finished');
// A student who ignores the advice in the first two semesters still gets a way through.
{let b=blank();for(const [i,t] of [['ENGL 1101',1],['APPH 1040',1],['MATH 1551',1],['Social Science 1',1],['Humanities 1',1],['MATH 1552',2],['ENGL 1102',2],['CHEM 1211K',2],['MATH 1553',2],['BMED 1000',2]]){delete b.out[i];b.sem[i]=t;}b=P.clean(b);console.log('slow start',walk(b,10));}
// ---------- the notes about a class come from the board's 2026-2027 guide and from nowhere else (the owner, December 24, 2026)
{ const fs=require('fs'),path=require('path'),ui=fs.readFileSync(path.join(__dirname,'..','app','ui.js'),'utf8'),src=fs.readFileSync(path.join(__dirname,'..','app','guide.js'),'utf8');
  // The classes with a page of their own in the bmedSAB Course Guide 2026-2027 that the planner has, read from the guide's table of contents.
  const IN=['BMED 1000','BMED 2110','BMED 2250','BMED 2310','BMED 2400','BMED 3100','BMED 3110','BMED 3310','BMED 3410','BMED 3520','BMED 3600','BMED 3610','BMED 4000','BMED 4602','BMED 4739','BMED 4751','BMED 4783','BMED 4813','ECE 2026'];
  for(const [code,k] of Object.entries(G.LIKE)){ if(k.d||k.g){A.ok(IN.includes(code),`${code} has a note, and the 2026-2027 guide has no page for it.`);A.equal(k.g,'2026-2027',`${code}: the note has to say which guide it is from.`);A.ok(Array.isArray(k.d)&&k.d.length>=2&&k.d.length<=4&&k.d.every(x=>x.length>=8&&x.length<=110&&/^[A-Z]/.test(x)&&!/[.:]$/.test(x)&&!/\u2014|--/.test(x)),`${code}: the note should be two to four short bullets, each starting with a capital and ending with no period.`);} else A.ok(!IN.includes(code),`${code} is in the guide and has no note.`); }
  for(const code of IN.filter(c=>/^BMED [1-4]\d\d\d$/.test(c)&&P.DATA.required.some(r=>r.code===c||r.code.startsWith(c))))A.ok(G.LIKE[code]&&G.LIKE[code].d,`${code} is a required class with a page in the guide, so it should have a note.`);
  A.ok(G.like('BMED 4602/4723')===G.LIKE['BMED 4602'],'Capstone under either number shows the note from the guide page for BMED 4602.');
  A.ok(ui.includes('<li title="From the bmedSAB Course Guide ${k.g}.">'),'A bullet from the guide should name the guide when the mouse rests on it.');
  A.ok(!/2018 to 2023|2018-19|2022-23/.test(ui),'ui.js still names guides nobody could produce.');
  A.ok(!ui.includes("'Steady work.'")&&!ui.includes("'Light work.'"),'The note should not open with this site\'s own reading of how much time a class takes. The board\'s Time rating says that.');
  // Changed on purpose on December 25, 2026: the sentence gives the owner's hour bands now. It still names the guide, for the classes that take a lot of time.
  A.ok(ui.includes('12 hours or fewer is light, 13 to 15 is moderate, 16 or more is heavy.')&&ui.includes('two that take a lot of time by the bmedSAB Course Guide 2026-2027'),'"How is this decided?" should give the hour bands and name the guide the work numbers follow.');
  // The numbers the estimate runs on follow the guide since December 24, 2026 (the owner: "Im fine with things following the guide"). h is 2 only where the guide says so.
  const H=Object.fromEntries(Object.entries(G.LIKE).filter(([c,k])=>k.g).map(([c,k])=>[c,k.h]));
  A.deepEqual(Object.keys(H).filter(c=>H[c]===2).sort(),['BMED 2110','BMED 2310','BMED 4602','BMED 4813'],'Only the classes the guide calls time consuming, or gives hours for, count as taking a lot of time.');
  A.deepEqual(Object.keys(H).filter(c=>H[c]===0).sort(),['BMED 1000','BMED 3610','BMED 4000'],'The classes the guide calls light, and the one hour seminar, add nothing.');
  A.ok(!G.LIKE['CS 1331'],'CS 1331 is in no guide, so the estimate has no number for it.');
  // Changed on purpose on December 25, 2026: the level goes by the owner's hour bands, 16 and up is heavy, and three of the hardest classes move a semester up a step.
  // So the plan the site opens with reads Moderate at 15 hours, Heavy at 16 and 17, and Very heavy in the second semester, which is 16 hours with three such classes.
  const std=P.courses(P.clean(P.fresh()));A.deepEqual([1,2,3,4,5,6,7,8].map(t=>G.size(P,std,t).level),[2,4,2,3,3,3,2,3],'The estimate of the plan the site opens with is not what the hour bands give.');
  A.ok([1,2,3,4,5,6,7,8].every(t=>G.size(P,std,t).level>1),'A semester of the plan the site opens with reads Light.');
  // The bands themselves, with one class that is not in any list so nothing but its hours counts: 12 and under Light, 13 to 15 Moderate, 16 and up Heavy, 20 Very heavy.
  { const at=h=>G.size(P,[{id:'x',code:'ZZZ 1000',t:1,hrs:h}],1).word;A.deepEqual([9,12,13,15,16,17,19,20].map(at),['Light','Light','Moderate','Moderate','Heavy','Heavy','Heavy','Very heavy']);
    // What is in a semester moves it up one step and no more: three of the hardest classes, or two that take a lot of time.
    const cls=(code,hrs,i)=>({id:'c'+i,code,t:1,hrs}),hard3=pad=>[cls('MATH 1552',4,1),cls('PHYS 2211',4,2),cls('CS 1301/1371',3,3),...(pad?[cls('ZZZ 1000',pad,4)]:[])];
    A.deepEqual([0,4,5].map(pad=>{const z=G.size(P,hard3(pad),1);return z.hrs+' '+z.word;}),['11 Moderate','15 Heavy','16 Very heavy']);
    const big2=pad=>[cls('BMED 2110',3,1),cls('BMED 2310',3,2),cls('ZZZ 1000',pad,3)];A.deepEqual([6,9,10].map(pad=>{const z=G.size(P,big2(pad),1);return z.hrs+' '+z.word;}),['12 Moderate','15 Heavy','16 Very heavy']);
    A.equal(G.WORD[2],'Moderate');A.equal(G.CUT,undefined,'the old cut points are still handed out'); }
  // Optimize still builds a full plan with the semester Georgia Tech has BMED 2310 and BMED 2400 in together. With BMED 2400 counted as 2 it pulled them apart and left a spot empty.
  { const r=O.best(P.fresh(),{likes:'',minor:'none',aim:'time',max:16}),cs=P.courses(r.p),at=c=>cs.find(x=>x.code===c).t;A.equal(at('BMED 2310'),at('BMED 2400'));A.equal(cs.filter(c=>c.slot&&!c.filled).length,0,'Optimize left an elective spot empty.'); } }
// ---------- About this class as short bullets (the owner, December 25, 2026: only what helps a student decide)
{ const fs=require('fs'),path=require('path'),read=f=>fs.readFileSync(path.join(__dirname,'..','app',f),'utf8'),ui=read('ui.js').split('\n').filter(l=>!/^\s*\/\//.test(l)).join('\n');
  // Changed on purpose the same day, a few hours later: "get rid of all things that say ran in summers or whatever those bullets are useless". The bullet that counted a
  // class's summers is gone from the list, and the list is what the work is like and, where it is not every fall and spring, when the class runs.
  for(const w of ['likeBox','runsLine','summerLine','summerItem','of the last 4 summers','${runsText(l)}.${','From the bmedSAB Course Guide ${k.g}.</p>'])A.ok(!ui.includes(w),`This should be gone from ui.js: ${w}`);
  for(const w of ['<ul class="bul s">',"const PLAIN = 'Runs every fall and spring'","...(l && runsText(l) !== PLAIN ? [`<li>${runsText(l)}</li>`] : [])",
    "from = esc(gpaLine(code, Plan.info(code) || {}).trim())",'title="${hover || tell}"',"(blank ? '' : bullets(c.code, l, true))",'${offDepthLine(code)}${bullets(code, l)}<details'])A.ok(ui.includes(w),`ui.js should have, letter for letter: ${w}`);
  A.ok(read('style.css').includes('.bul{list-style:disc;padding-left:19px;display:grid;gap:4px}'),'style.css should draw the bullets.');
  // A card that says nothing about fall and spring means the class runs in both. That is only safe to leave unsaid because every required class does.
  // If one stops, its card says so by itself, and the note above bullets() in ui.js has to be written again.
  const miss=P.DATA.required.filter(c=>c.title).filter(c=>{const l=P.info(c.code);return !l||!(l.f>=P.LIST.falls&&l.s>=P.LIST.springs);}).map(c=>c.code);
  A.deepEqual(miss,[],'A required class no longer runs every fall and spring.');
  // The sentence that left the card is what the GPA ring says to a resting mouse, so it has to be written as it was.
  A.ok(ui.includes('Over all semesters it is ${gpaWords(code)}. Both are on Course Critique, read ${Plan.ccRead}.'),'The hover of the GPA ring should say where both averages are from and when they were read.'); }
// The "It can wait" line when the semester a class would land in is very heavy. Semester 2 of the plan the site opens with is very heavy as it stands, so a class
// that waits into it and adds hours says "is already very heavy". Semester 4 is heavy, and a class that makes it very heavy says so the way it always did.
// A class that waits into semester 2 and adds no hours, because another class moves out, says nothing about how heavy it is.
{ const p=P.fresh(),w=id=>G.waitText(G.wait(P,p,id));
  A.equal(w('CHEM 1211K'),'It can wait until semester 2, but semester 2 is already very heavy.');
  A.equal(w('MATH 2551'),'It can wait until semester 4, but that would make semester 4 very heavy.');
  A.equal(w('ENGL 1101'),'If it waits until semester 2, ENGL 1102 moves later too. You still finish in Spring 2030.');
  const h=G.wait(P,p,'CHEM 1211K').heavy; A.deepEqual(h,[{t:2,word:'very heavy',was:true}]); }
console.log('guide tests passed');
