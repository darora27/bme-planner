// Run: node test-optimize.js
const P=require('../app/plan.js'),O=require('../app/optimize.js'),A=require('assert');let n=0,worst=0,ms=0;
const check=(r,name,pref)=>{A(r,name+' no plan');const cs=P.courses(r.p);A.deepEqual(P.issues(cs),{},name);A.deepEqual(cs.filter(c=>c.wrong).map(c=>c.code+'@'+c.t),[],name+' wrong term');A.equal(cs.filter(c=>c.slot&&!c.filled&&!c.done&&!(r.p.live&&c.t===r.p.now)).length,0,name+' blank left');const cnt={};for(const c of cs)if(!c.gone)cnt[c.code]=(cnt[c.code]||0)+1;A.deepEqual(Object.keys(cnt).filter(k=>cnt[k]>1),[],name+' repeats');A(r.busy<=18,name+' busy '+r.busy);A.deepEqual(P.clean(JSON.parse(JSON.stringify(r.p))),P.clean(r.p));worst=Math.max(worst,r.busy);n++;return r};
for(const now of [1,2,3,5,7])for(const live of [false,true])for(const likes of ['','a','mt','db','n'])for(const minor of ['pick','none','aiml'])for(const aim of ['time','light','early']){const p=P.fresh();p.now=now;p.live=live;const t0=Date.now(),r=O.best(p,{likes,minor,aim,max:aim==='light'?14:16});ms=Math.max(ms,Date.now()-t0);check(r,[now,live,likes,minor,aim].join());for(const c of P.courses(p))if(c.t<now||live&&c.t===now)A.equal(P.courses(r.p).find(x=>x.id===c.id).t,c.t,'past moved');}
const a=P.fresh();let r=check(O.best(a,{likes:'a',minor:'pick',aim:'time',max:16}),'ai');A.equal(r.minor,'aiml');A(P.minor(r.p,'aiml').done);r=check(O.best(a,{likes:'m',minor:'premed',med:true,aim:'time',max:18}),'med');A(P.minor(r.p,'premed').done);
// running it again replaces its own picks and keeps the student's
{const p=P.fresh();p.pick['Breadth Elective 1']='PHIL 3101';const x=O.best(p,{likes:'n',minor:'none',aim:'time',max:16}),y=O.best(x.p,{likes:'b',minor:'none',aim:'time',max:16});A.equal(y.p.pick['Breadth Elective 1'],'PHIL 3101');A(!y.p.sug['Breadth Elective 1']);}
// spots: dropping keeps everything else still
{const cs=P.courses(P.fresh()),base=P.spots(cs,P.rows(cs,P.links(cs)),null);for(const c of cs)for(const t of [1,2,5,8])for(const s of [0,2,5,7]){const z=cs.map(x=>x.id===c.id?{...x,t}:x),row=P.drop(cs,base,c.id,t,s),out=P.spots(z,base,row);const n=Math.max(6,z.filter(x=>x.t===t).length);A.equal(out[c.id],Math.min(s,n-1));for(const x of z)if(x.t!==t)A.equal(out[x.id],base[x.id],'other panel moved');const u=z.filter(x=>x.t===t).map(x=>out[x.id]);A.equal(new Set(u).size,u.length);}}
console.log('optimizer tests passed',n,'plans, busiest',worst,'slowest ms',ms);
// Quality, not just validity: checked against the official plans (Dec 20, 2026).
{ const {PROGS} = require('../app/plan.js'), P = PROGS.bme, O = require('../app/optimize.js'), G = require('../app/guide.js'), A = require('assert');
  const r = O.best(P.blank(P.fresh(), true), {likes: '', minor: 'none', aim: 'time', max: 17}), cs = P.courses(r.p), links = P.links(cs);
  A.equal(cs.find(c => c.code === 'BMED 1000').t, 1, 'BMED 1000 stays a first semester class');
  for (const c of cs) if (P.STD[c.id] !== undefined) A(Math.abs(c.t - P.STD[c.id]) < 2, c.code + ' strays from the official plan');
  for (let t = 1; t <= 8; t++) A(G.size(P, cs, t).big.length < 2, 'two time heavy classes in semester ' + t);
  const dep = {}, deep = id => dep[id] ?? (dep[id] = Math.max(0, ...links.filter(l => l.a === id && l.strict && l.b !== id).map(l => 1 + deep(l.b))));
  for (const c of cs) if (c.t >= 1 && deep(c.id)) A(c.t + deep(c.id) < 8 || c.t + deep(c.id) <= 8 && c.code.startsWith('BMED 4'), c.code + ' leaves no semester to spare'); console.log('optimizer quality passed'); }
