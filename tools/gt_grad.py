# Builds app/masters.js: the Biomedical Innovation and Development masters, its electives, and real times for the last posted fall, spring and summer.
import json,glob,re,html
T=sorted(f[3:9] for f in glob.glob('gt/20*.json')); D={t:json.load(open(f'gt/{t}.json')) for t in T}
nice=lambda s:html.unescape(re.sub(r'\s+',' ',s)).strip(); mins=lambda s:int(s[:2])*60+int(s[2:])
def rows(t,c):
    d=D[t]; x=d['courses'].get(c); out=[]
    if not x: return out
    for k,s in x[1].items():
        if 'Atlanta' not in d['caches']['campuses'][s[4]]: continue
        mt=[]; who=''
        for q in s[1]:
            m=re.match(r'(\d{4}) - (\d{4})',d['caches']['periods'][q[0]])
            if q[1] and m and [q[1],mins(m[1]),mins(m[2])] not in mt: mt.append([q[1],mins(m[1]),mins(m[2])])
            if not who and q[4]: who=nice(([n for n in q[4] if n.endswith('(P)')] or q[4])[0].replace('(P)',''))
        out.append([k,s[0],s[2],d['caches']['scheduleTypes'][s[3]][0] if s[3]>=0 else 'L',mt,who])
    return out
ck=lambda a:f"{(a//60+11)%12+1}:{a%60:02d}"
def line(r): # same shape as listings.js
    m=r[4][0] if r[4] else None; return [r[0],r[1],m[0] if m else '',f"{ck(m[1])} to {ck(m[2])} {'pm' if m[2]>=720 else 'am'}" if m else '',r[5]]
def tree(x):
    if isinstance(x,dict): return x['id']
    if not x: return None
    k=[y for y in map(tree,x[1:] if x[0] in('and','or') else x) if y]
    return None if not k else k[0] if len(k)==1 else ['|' if x[0]=='or' else '&']+k
FULL={'BMED 6501':'Fundamentals of Biomedical Innovation and Development','BMED 6502':'Clinical Literacy and Experience','BMED 6503':'Medical Markets and Clinical Specialties','BMED 6504':'Financial Planning for Development Projects','BMED 6505':'Product Planning and Project Management','BMED 6506':'Professional Communications','BMED 6507':'Medical Device Regulatory Requirements','BMED 6508':'Team Masters Project I','BMED 6509':'Masters Project II','MGT 6667':'Strategic Entrepreneurship','ECE 6001':'Technology Entrepreneurship','MGT 6114':'Emerging Leadership Development'}
L={}; el=[]; SEAS={'F':[t for t in T if t.endswith('08')],'S':[t for t in T if t.endswith('02')],'U':[t for t in T if t.endswith('05')]}; times={k:{'term':v[-1],'c':{}} for k,v in SEAS.items()}
for r in open('grad.txt'):
    c,kind,tag,w=r.rstrip('\n').split('|'); on=[t for t in T if rows(t,c)]; t=on[-1]; R=rows(t,c); x=D[t]['courses'][c]; n=lambda k:len([1 for q in SEAS[k] if q in on])
    shown=[q for q in R if q[2] and q[4]] or [q for q in R if q[2]]; o={'t':FULL.get(c,nice(x[0])),'h':max(q[2] for q in R),'f':n('F'),'s':n('S'),'u':n('U'),'n':[line(q) for q in shown][:6],'m':len(shown),'lt':t,'w':w,'k':tag,'grad':1}
    q=tree(x[2]); 
    if q and kind=='el': o['q']=q
    L[c]=o
    if kind=='el': el.append(c)
    for k,v in times.items():
        z=rows(v['term'],c)
        if z: v['c'][c]=z
core=[('BMED 6501',3,'tech',1,[]),('BMED 6502',3,'body',1,[]),('BMED 6503',3,'soc',1,[]),('BMED 6505',3,'comp',1,[]),('BMED 6504',3,'comp',2,[]),('BMED 6508',3,'design',2,['BMED 6501']),('Graduate Elective 1',3,'breadth',2,[]),('Graduate Elective 2',3,'breadth',2,[]),('BMED 6509',6,'design',2.5,['BMED 6508']),('BMED 6506',3,'eng',2.5,[]),('BMED 6507',3,'tech',2.5,[])]
note={'BMED 6505':'OSCAR lists BMED 6504 as a prereq, but the official plan puts this one first. If registration blocks you, ask the program office.'}
req=[{'code':c,'title':L[c]['t'] if c in L else '','hrs':h,'fam':f,'std':s,'before':b,'with':[],'note':note.get(c,''),**({'only':'S'} if c not in L else {})} for c,h,f,s,b in core]
data={'key':'mbid','name':"Biomedical Innovation and Development master's",'short':'Innovation masters','required':req,'depth':[],'social':[],'humanities':[],'grad':el,'start':2027,'last':2,'tail':True,
 'kinds':{'grad':['Graduate Elective','Graduate elective']},'fam':{'tech':'Innovation and rules','body':'Clinical','soc':'Medical markets','comp':'Business and planning','design':'Team project','breadth':'Electives','eng':'Communication'},
 'have':['BMED 3310','BMED 3600','BMED 3100','BMED 2400','MATH 2551','MATH 2552','PHYS 2211','PHYS 2212'],
 'source':"From the Georgia Tech catalog and the program's study plan, read December 2026. Confirm with the program office.",'url':'https://catalog.gatech.edu/programs/master-biomedical-innovation-development'}
# ---- the two other Georgia Tech masters, from grad2.txt. Letters: B bioscience, D data science, E engineering, X other BME elective, 1 to 4 focus areas, S statistics, O operations research, Z business.
HARD={'BMED 6210':'BMED 6786','ECE 6552':'ECE 6550','ECE 6553':'ECE 6550','ISYE 6679':'ISYE 6669'}; P2={}
FULL.update({'BMED 6211':'Biomedical AI and Health Informatics','BMED 6517':'Machine Learning in Biosciences','ECE 6250':'Advanced Digital Signal Processing','ECE 6500':'Fourier Techniques and Signal Analysis','ECE 7750':'Mathematical Foundations of Machine Learning','AE 6511':'Optimal Guidance and Control','BMED 6754':'Computational Biotissue Mechanics','CHBE 6500':'Mathematical Modeling of Chemical Processes','ECE 6550':'Linear Systems and Controls','ME 6201':'Principles of Continuum Mechanics','ME 6441':'Dynamics of Mechanical Systems','ME 6449':'Transducers and Signals','ME 6601':'Introduction to Fluid Mechanics','ISYE 6404':'Nonparametric Data Analysis','ISYE 6405':'Statistical Methods for Manufacturing Design and Improvement','ISYE 6413':'Design and Analysis of Experiments','ISYE 6333':'Operations Research for Supply Chain Engineering I','ISYE 6334':'Operations Research for Supply Chain Engineering II','MGT 6046':'Applications of Data Analytics in Accounting','MGT 6086':'Entrepreneurial Finance and Private Equity','MGT 6314':'Understanding Markets with Data Science','MGT 6655':'Business Data Preparation and Visualization','MGT 6725':'Information Security Strategies and Policies','MGT 6726':'Privacy, Technology, Policy, and Law','MGT 6310':'Marketing Research','ISYE 6650':'Probabilistic Models and Their Applications','BMED 7610':'Quantitative Neuroscience','ISYE 6740':'Computational Data Analysis','CSE 6740':'Computational Data Analysis','CSE 6040':'Computing for Data Analysis'})
words=lambda q:q if isinstance(q,str) else (' and ' if q[0]=='&' else ' or ').join(words(x) if isinstance(x,str) else '('+words(x)+')' for x in q[1:])
for r in open('grad2.txt'):
    c,k,tag,w=r.rstrip('\n').split('|'); on=[t for t in T if rows(t,c)]; assert on,c; t=on[-1]; R=rows(t,c); x=D[t]['courses'][c]; n=lambda z:len([1 for q in SEAS[z] if q in on])
    if c not in L:
        shown=[q for q in R if q[2] and q[4]] or [q for q in R if q[2]]; L[c]={'t':FULL.get(c,nice(x[0])),'h':max(q[2] for q in R),'f':n('F'),'s':n('S'),'u':n('U'),'n':[line(q) for q in shown][:6],'m':len(shown),'lt':t,'w':w,'k':tag,'grad':1}
        assert L[c]['h']==3,c
        for kk,v in times.items():
            z=rows(v['term'],c)
            if z: v['c'][c]=z
    if c in HARD: L[c]['q']=HARD[c]
    elif k!='core':
        q=L[c].pop('q',None) or tree(x[2]); g=lambda z:z if isinstance(z,str) and int(z.split()[1][:1])>=6 else None if isinstance(z,str) else (lambda y:None if not y else y[0] if len(y)==1 else [z[0]]+y)([a for a in map(g,z[1:]) if a])
        o=g(q) if q else None
        if isinstance(o,list) and o[0]=='|' and any(isinstance(a,str) and int(a.split()[1][:1])<6 for a in q[1:]): o=None
        if o: L[c]['oq']=words(o if isinstance(o,str) else o[:4])
    P2.setdefault(c,k)
for c,w in (('MGT 8803','Accounting, finance, marketing and operations basics for people who did not study business.'),('MGT 6748','Two classes worth of credit for one real project with a company, usually next to an internship.')):
    L[c]={'t':{'MGT 8803':'Introduction to Business for Analytics','MGT 6748':'Applied Analytics Practicum'}[c],'h':6 if c=='MGT 6748' else 3,'f':4,'s':5,'u':4,'n':[],'m':1,'lt':T[-1],'w':w,'k':'b','grad':1}
of=lambda ch:[c for c,k in P2.items() if ch in k and k!='core']
def slot(c,fam,std,note='',hrs=3): return {'code':c,'title':'','hrs':hrs,'fam':fam,'std':std,'before':[],'with':[],'note':note}
def need(c,fam,std,before=(),note=''): return {'code':c,'title':L[c]['t'],'hrs':L[c]['h'],'fam':fam,'std':std,'before':list(before),'with':[],'note':note}
F1,F2,F3,F4=of('1'),of('2'),of('3'),of('4'); every=[c for c,k in P2.items() if set(k)&set('BDEX1234') and k!='core']
bmems={'key':'bmems','name':"Biomedical Engineering master's",'short':'BME masters','start':2027,'last':2,'tail':True,'depth':[],'social':[],'humanities':[],'grad':every,'have':[],
 'required':[slot('Bioscience','body',1),slot('Data Science','comp',1),slot('Engineering','tech',1),slot('Focus Area 1','design',1),slot('Focus Area 2','design',2),slot('Focus Area 3','design',2),slot('Elective 1','breadth',2),slot('Elective 2','breadth',2),slot('Elective 3','breadth',2.5),slot('Elective 4','breadth',2.5)],
 'pools':{'bio':of('B'),'data':of('D'),'eng':of('E'),'grad':every},'areas':[{'key':'mech','name':'Biomechanics','c':F1},{'key':'img','name':'Biomedical imaging','c':F2},{'key':'cell','name':'Cells, tissue and biomaterials','c':F3},{'key':'neuro','name':'Neuroengineering','c':F4}],
 'kinds':{'focus':['Focus Area','Focus area'],'bio':['Bioscience','Bioscience'],'data':['Data Science','Data science'],'eng':['Engineering','Engineering'],'grad':['Elective','Elective']},
 'hint':{'Foc':'A class in your focus area','Bio':'One approved bioscience class','Dat':'One approved data science class','Eng':'One approved engineering class','Ele':'Any approved graduate class'},
 'blank':{'focus':'You take three classes in one focus area. You can change the area in Set up.','bio':'One class from the approved bioscience list.','data':'One class from the approved data science list.','eng':'One class from the approved engineering list.','grad':'Graduate classes from engineering, science or computing. Your program has to approve them.'},
 'fam':{'body':'Bioscience','comp':'Data science','tech':'Engineering','design':'Focus area','breadth':'Electives'},
 'ask':'It is 30 hours, all classes and no thesis. You pick a focus area, then one class each in bioscience, data science and engineering, and four electives.','go':'Fill it in for me',
 'setup':'Every class here is a choice. Summer has few graduate BME classes, so the summer spots lean on signals, controls and statistics.',
 'browse':'From the approved lists, plus a few classes from computing and statistics that can work as electives.',
 'source':'From the Georgia Tech catalog and the 2025 to 2026 masters handbook, read December 2026. This is the version without a thesis. Electives need approval from the program.','url':'https://catalog.gatech.edu/programs/biomedical-engineering-ms'}
msa={'key':'msa','name':"Analytics master's, business track",'short':'Analytics masters','start':2027,'last':2,'tail':True,'depth':[],'social':[],'humanities':[],'grad':of('Z'),'have':[],
 'required':[need('CSE 6040','comp',1),need('ISYE 6501','tech',1),need('MGT 8803','soc',1,(),'MGT 8803 is a shared number, so pick the section called Introduction to Business for Analytics. MGT 6201 or MGT 6753 can also count.'),slot('Statistics 1','body',1),slot('Operations Research','design',1),need('CSE 6242','comp',2),need('MGT 6203','soc',2),slot('Statistics 2','body',2),slot('Business Elective 1','breadth',2),slot('Business Elective 2','breadth',2),need('MGT 6748','eng',2.5,('CSE 6242','MGT 6203'),'CSE 6748 and ISYE 6748 are the same practicum.')],
 'pools':{'stat':of('S'),'or':of('O'),'biz':of('Z')},'kinds':{'stat':['Statistics','Statistics'],'or':['Operations Research','Operations research'],'biz':['Business Elective','Business elective']},
 'hint':{'Sta':'One approved statistics class','Ope':'One approved operations research class','Bus':'One approved business analytics class'},
 'blank':{'stat':'A class from the approved statistics and machine learning list. You need two.','or':'One class from the approved operations research list.','biz':'A business analytics class. The track asks for three, and MGT 6203 is one of them.'},
 'fam':{'comp':'Computing','tech':'Modeling','soc':'Business core','body':'Statistics','design':'Operations research','breadth':'Business electives','eng':'Practicum'},
 'ask':'It is 36 hours over a fall, a spring and a summer. Six classes are set. You choose two in statistics, one in operations research and two in business.','go':'Pick five for me',
 'setup':'The practicum comes last. You need seven classes done first, with CSE 6242 and MGT 6203 among them.',
 'browse':'From the approved lists for the business track.',
 'source':'From the Georgia Tech catalog and the analytics program site, read December 2026. Confirm with the program office.','url':'https://catalog.gatech.edu/programs/analytics-ms'}
open('app/masters.js','w').write('// Made by gt_grad.py from the Georgia Tech catalog, the program study plan and public class schedules saved '+D[T[-1]]['updatedAt'][:10]+'.\nvar GT_MASTERS = '+json.dumps({'mbid':data,'bmems':bmems,'msa':msa,'list':L,'times':times},separators=(',',':'),ensure_ascii=False)+";\nif (typeof module !== 'undefined') module.exports = GT_MASTERS;\n"); print(sum(r['hrs'] for r in bmems['required']),sum(r['hrs'] for r in msa['required']),{k:len(v) for k,v in {**bmems['pools'],**msa['pools']}.items()},[len(a['c']) for a in bmems['areas']]); print(sum(r['hrs'] for r in req),len(el),{k:(v['term'],len(v['c'])) for k,v in times.items()})
