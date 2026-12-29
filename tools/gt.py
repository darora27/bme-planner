# Builds app/listings.js from public Georgia Tech class schedules (GT Scheduler's crawler) and official grade averages 2014 to 2017.
import json,glob,re,csv,collections,html,subprocess
T=sorted(f[3:9] for f in glob.glob('gt/20*.json')); D={t:json.load(open(f'gt/{t}.json')) for t in T}
base=json.loads(subprocess.check_output(['node','-e',"const P=require('./app/plan.js'),D=P.DATA;console.log(JSON.stringify({req:D.required.filter(c=>c.title).map(c=>c.code),depth:D.depth.map(c=>c.code),min:Object.keys(P.MIN.courses),soc:D.social,hum:D.humanities}))"]))
want=set(sum(base.values(),[]))
for t in T:
    for c in D[t]['courses']:
        if re.match(r'BMED (3|4)\d\d\d$',c) and not re.match(r'BMED [34]9',c): want.add(c)
alias={'CS 1301/1371':['CS 1301','CS 1371'],'BMED 4602/4723':['BMED 4602','BMED 4723'],'BIOS 1107+L':['BIOS 1107'],'BIOS 1108+L':['BIOS 1108']}
def hrs(al): return max((q[2] for t in T[-4:] for a in al if a in D[t]['courses'] for q in D[t]['courses'][a][1].values()),default=0)
nice=lambda s:html.unescape(re.sub(r'\s+',' ',s)).strip()
def clock(p):
    m=re.match(r'(\d\d)(\d\d) - (\d\d)(\d\d)',p)
    if not m: return ''
    f=lambda h,mi:f"{(int(h)-1)%12+1}:{mi}"; return f(m[1],m[2])+' to '+f(m[3],m[4])+(' pm' if int(m[3])>=12 else ' am')
def secs(d,c):
    out=[]
    x=d['courses'].get(c)
    if not x: return out
    for k,s in x[1].items():
        camp=d['caches']['campuses'][s[4]]
        # An online summer section counts too, when any student can pick it. Q sections are the online program or high school students. Freshman summer session and study abroad stay out.
        tags=[d['caches']['attributes'][i] for i in (s[5] or [])]
        if 'Atlanta' not in camp and (k.startswith('Q') or 'Summer Online Course' not in tags): continue
        out.append((k,s))
    paid=[q for q in out if q[1][2]]
    timed=lambda q:any(x[1] for x in q[1][1])
    return [q for q in paid if timed(q)] or [q for q in out if timed(q)] or paid or out
g=collections.defaultdict(lambda:[0,0])
for r in csv.DictReader(open('gt/gr/gatech/data/combined_irp_data.csv')):
    try: e=float(r['enrollment']); v=float(r['gpa'])
    except: continue
    if e>0 and 0<v<=4: g[r['course_num']][0]+=v*e; g[r['course_num']][1]+=e
last=T[-1]; out={}; rep=[]
for c in sorted(want):
    al=alias.get(c,[c]); on=[t for t in T if any(secs(D[t],a) for a in al)]
    if not on: rep.append(c); continue
    f=[t for t in on if t[4:]=='08']; s=[t for t in on if t[4:]=='02']; u=[t for t in on if t[4:]=='05']
    nF=len([t for t in T if t[4:]=='08']); nS=len([t for t in T if t[4:]=='02'])
    sec=[]; topics=set()
    for a in al:
        d=D[last]
        for k,q in secs(d,a):
            m=[x for x in q[1] if x[1]] or q[1]; mt=m[0] if m else None
            who=''
            if mt: 
                w=[n for n in mt[4] if n.endswith('(P)')] or mt[4]; who=nice(w[0].replace('(P)','')) if w else ''
            title=nice(q[7] or ''); sp=re.search(r' \d[89]\d\d$',a)
            days=mt[1] if mt else ''; when=clock(d['caches']['periods'][mt[0]]) if mt and days else ''
            row=[k,q[0],days,when,who]+([title] if sp and title else [])
            if len(al)>1: row[0]=a+' '+k
            sec.append(row)
    # lecture rows with a real meeting time first
    sec.sort(key=lambda r:(not r[2],r[0])); x=next(D[t]['courses'][a] for t in reversed(on) for a in al if a in D[t]['courses'])
    o={'t':nice(x[0]),'h':hrs(al) or max(q[2] for t in on[-1:] for a in al for _,q in secs(D[t],a)),'f':len(f),'s':len(s),'u':len(u),'n':sec[:6],'m':len(sec),'l':on[-1]}
    # summers that had no section on campus, only online ones
    uo=sum(not any('Atlanta' in D[t]['caches']['campuses'][q[4]] for a in al for q in D[t]['courses'].get(a,[0,{}])[1].values()) for t in u)
    if uo: o['uo']=uo
    a=al[0]; G=[g[a],g[al[-1]]]; tot=sum(z[1] for z in (G if len(al)>1 else G[:1])); 
    if tot>=60: o['g']=round(sum(z[0] for z in (G if len(al)>1 else G[:1]))/tot,2)
    out[c]=o
P={}
for r in open('pitch.txt'):
    c,tg,w=r.rstrip('\n').split('|'); P[c]=1
    if c in out: out[c]['w']=w; out[c]['k']=tg
    else: out[c]={'t':'','h':3,'f':0,'s':0,'u':0,'n':[],'m':0,'w':w,'k':tg}
# Official prerequisites, kept as small nested lists: ['&',...] all, ['|',...] any. Only for classes whose rule the planner does not already hold.
core=set(base['req'])|set(base['depth'])|{'CS 1301','CS 1371','BMED 4602','BMED 4723'}
def tree(x):
    if isinstance(x,dict): return x['id']
    if not x: return None
    if x[0] in('and','or'):
        k=[y for y in map(tree,x[1:]) if y]; 
        if not k: return None
        return k[0] if len(k)==1 else ['&' if x[0]=='and' else '|']+k
    k=[y for y in map(tree,x) if y]; return None if not k else k[0] if len(k)==1 else ['&']+k
for c,o in out.items():
    if c in core: continue
    a=alias.get(c,[c])[0]
    for t in reversed(T):
        if a in D[t]['courses']:
            z=tree(D[t]['courses'][a][2]); 
            if z: o['q']=z
            break
js='// Made by gt.py. Public Georgia Tech class schedules, Spring 2023 to Spring 2027, saved by GT Scheduler on '+D[last]['updatedAt'][:10]+'.\n// t title, h hours, f s u = how many of the last falls, springs and summers it ran, uo = how many of those summers were online only, n = Spring 2027 sections [section, crn, days, time, teacher, topic], m = how many sections, g = average grade 2014 to 2017, q = official prerequisites.\n'
js+='var BME_LIST = '+json.dumps({'term':last,'saved':D[last]['updatedAt'][:10],'falls':nF,'springs':nS,'c':out},separators=(',',':'),ensure_ascii=False)+";\nif (typeof module !== 'undefined') module.exports = BME_LIST;\n"
open('app/listings.js','w').write(js); print(len(out),len(js),T); print('never',rep)
json.dump({c:[D[t]['courses'][c][2] for t in reversed(T) if c in D[t]['courses']][:1] for c in want},open('gt/pre.json','w'))
# Every Atlanta section of the newest term, for building a week. [id, crn, credit, kind, [[days, start, end]...], teacher, topic?]. Times are minutes after midnight.
W={}; d=D[last]; need=sorted({a for c in out for a in alias.get(c,[c])}|{'BIOS 1107L','BIOS 1108L'})
mins=lambda s:int(s[:2])*60+int(s[2:])
# The class card names a section with no hours by the first letter of its schedule type (SIDE in app/ui.js). This stops when a letter could mean something else,
# so the card never calls a seminar a lab. A new kind needs words there and a line here.
SIDE={'S':{'Studio*','Supervised Laboratory*'},'M':{'Mixed Laboratory*'},'U':{'Unsupervised Laboratory*'},'L':{'Lecture*'},'B':{'Breakout*'},'R':{'Recitation*'},'C':{'Common Exam*'},'D':{'Directed Study*'}}
for a in need:
    x=d['courses'].get(a)
    if not x: continue
    rows=[]
    for k,s in x[1].items():
        if 'Atlanta' not in d['caches']['campuses'][s[4]]: continue
        mt=[]; who=''
        for q in s[1]:
            m=re.match(r'(\d{4}) - (\d{4})',d['caches']['periods'][q[0]])
            if q[1] and m and [q[1],mins(m[1]),mins(m[2])] not in mt: mt.append([q[1],mins(m[1]),mins(m[2])])
            if not who and q[4]: who=nice(([n for n in q[4] if n.endswith('(P)')] or q[4])[0].replace('(P)',''))
        ty=d['caches']['scheduleTypes'][s[3]] if s[3]>=0 else 'Lecture*'
        if not s[2]: assert ty in SIDE.get(ty[0],()), f'{a} {k} has no hours and is a "{ty}". The class card has no words for that yet: see SIDE in app/ui.js.'
        r=[k,s[0],s[2],ty[0],mt,who]
        if re.search(r' \d[89]\d\d$',a): r.append(nice(s[7] or ''))
        rows.append(r)
    if rows: W[a]=rows
js='// Made by gt.py. Every '+last+' section on the Atlanta campus for the classes in listings.js, saved '+d['updatedAt'][:10]+'.\nvar BME_WEEK = '+json.dumps(W,separators=(',',':'),ensure_ascii=False)+";\nif (typeof module !== 'undefined') module.exports = BME_WEEK;\n"
open('app/times.js','w').write(js); print('times',len(W),len(js))
