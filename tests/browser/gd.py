from shot2 import *
from PIL import Image
t=lambda q,s:q.inner_text(s).replace('\n',' / ')
with sync_playwright() as p:
    b=launch(p); er=[]; q=page(b,1440,900,dark=True); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true;__t.ACT.blankall()"); q.wait_for_timeout(500); q.screenshot(path='g0.png'); print(t(q,'#side')[:900])
    q.click('[data-act=addall]'); q.wait_for_timeout(700); q.screenshot(path='g1.png'); q.click('#side .pri[data-act=bfull]'); q.click('[data-act=addall]'); q.wait_for_timeout(600); q.screenshot(path='g2.png'); print(t(q,'.feel')); 
    q.click('[data-take]'); print('took out',t(q,'.feel')[:120]); q.click('#undo'); q.wait_for_timeout(200)
    for i in range(6): q.click('#side .pri[data-act=bfull]'); q.click('[data-act=addall]')
    q.wait_for_timeout(900); q.screenshot(path='g3.png'); print(t(q,'#side')[:300]); print('left',q.evaluate("Plan.pool(__t.plan()).length"))
    q.evaluate("__t.go({side:'check'})"); print(t(q,'#side')[:500]); q.evaluate("__t.go({side:null,sel:'BMED 3110'})"); print(t(q,'#side')[:500])
    # by hand
    q.evaluate("__t.ACT.blankall()"); q.wait_for_timeout(300); q.evaluate("[...document.querySelectorAll('#side details summary')].find(x=>/pick your own/.test(x.textContent)).click()"); 
    for c in ('MATH 1552','CHEM 1211K','MATH 1551'): 
        e=q.query_selector(f'#side details [data-place="{c}"]'); print(c, bool(e)); e and e.click(); q.evaluate("document.querySelectorAll('#side details').forEach(d=>d.open=true)")
    q.screenshot(path='g4.png')
    q=page(b,390,844,touch=True); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true;__t.ACT.blankall()"); q.wait_for_timeout(400); q.screenshot(path='g5.png'); q.click('[data-act=addall]'); q.wait_for_timeout(500); q.screenshot(path='g6.png'); print('side scroll',q.evaluate("document.documentElement.scrollWidth>innerWidth"),er)
c=Image.new('RGB',(2880,1800)); [c.paste(Image.open(f'g{i}.png').convert('RGB'),xy) for i,xy in ((0,(0,0)),(2,(1440,0)),(3,(0,900)),(4,(1440,900)))]; c.save('gg.png')
c=Image.new('RGB',(780,844)); c.paste(Image.open('g5.png').convert('RGB'),(0,0)); c.paste(Image.open('g6.png').convert('RGB'),(390,0)); c.save('gp.png')
