from shot2 import *
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,900,dark=True); q.click('#tour [data-act=begin]'); q.wait_for_timeout(200); q.screenshot(path='f0.png'); q.click('[data-act=fresh]'); q.wait_for_timeout(200)
    for k,s in (('calcbc',5),('physm',4),('lang',5),('chem',5),('bio',4),('gov',5),('stats',5)): q.click(f'[data-fr=ap][data-k={k}]'); q.click(f'[data-fr=score][data-k={k}][data-v="{s}"]')
    q.click('[data-fr=has][data-k="CS 1301/1371"]'); q.fill('#hx','psyc1101'); q.keyboard.press('Enter'); q.wait_for_timeout(150); q.screenshot(path='f1.png'); q.evaluate("document.querySelector('.sheet').scrollTop=9999"); q.wait_for_timeout(100); q.screenshot(path='f2.png'); print(q.inner_text('#frsum'))
    q.click('[data-act=apsave]'); snap(q,'f3.png'); print(q.inner_text('#check').replace('\n',' '), q.evaluate("__t.m().cs.map(c=>c.code+'@'+c.t).join(', ')"))
    q.evaluate("__t.ACT.credits()"); q.wait_for_timeout(150); print('reopen',q.inner_text('#frsum')); q.click('.rev [data-fr=ap][data-k=calcbc]'); q.click('[data-act=apsave]'); print(q.inner_text('#toast').replace('\n',' '),q.evaluate("[__t.plan().out['MATH 1551'],__t.plan().sem['CS 1301/1371']]"))
    q.evaluate("undefined"); q.click('#toast button >> nth=0'); print('undo',q.evaluate("__t.plan().sem['MATH 1551']"))
    q.evaluate("__t.ACT.opt()"); q.click('[data-act=runopt]'); q.wait_for_timeout(500); print(q.inner_text('#toast').replace('\n',' '),'|',q.inner_text('#check').replace('\n',' ')); snap(q,'f4.png')
    q.reload(); q.wait_for_timeout(600); q.evaluate("__t.ACT.credits()"); print('after reload',q.inner_text('#frsum')[:60]); q.click('[data-act=shut]')
    q.evaluate("__t.ACT.setup&&__t.ACT.setup();__t.go({side:'setup',sel:null})"); q.wait_for_timeout(150); q.screenshot(path='f5.png')
    # files
    q=page(b,1360,900); q.click('#tour [data-act=begin]'); q.click('[data-act=fresh]'); q.click('[data-act=apfile]'); open('/tmp/ap.txt','w').write('AP Score Report 2026 AP Calculus AB Score 4 AP Chemistry Score 4 AP Psychology')
    q.set_input_files('#file','/tmp/ap.txt'); q.wait_for_timeout(300); print(q.inner_text('#toast').replace('\n',' '),q.locator('.rev li').count()); q.click('[data-act=apsave]'); print(q.inner_text('#toast').replace('\n',' '))
    open('/tmp/x.png','wb').write(b'\x89PNG'); q.click('[data-act=apfile]'); q.set_input_files('#file','/tmp/x.png'); q.wait_for_timeout(300); print(q.inner_text('#toast').replace('\n',' ')[:90],q.locator('.rev li').count())
    q.click('[data-act=appaste]'); q.fill('#ptext','Macroeconomics 5'); q.click('[data-act=apread]'); print(q.locator('.rev li').count()); q.click('[data-fr=score][data-k=psych][data-v="4"]'); q.click('[data-act=apbuild]'); q.wait_for_timeout(200); q.click('[data-act=runopt]'); q.wait_for_timeout(400); print(q.inner_text('#check').replace('\n',' '))
    q=page(b,390,844,touch=True); q.click('#tour [data-act=begin]'); q.click('[data-act=fresh]'); q.click('[data-fr=ap][data-k=calcbc]'); q.click('[data-fr=score][data-k=calcbc][data-v="4"]'); q.wait_for_timeout(150); q.screenshot(path='f6.png'); print('sideways',q.evaluate("document.documentElement.scrollWidth>innerWidth||document.querySelector('.sheet').scrollWidth>document.querySelector('.sheet').clientWidth"))
from PIL import Image
I=[Image.open(f'f{i}.png').convert('RGB') for i in range(7)]; c=Image.new('RGB',(2720,2700)); [c.paste(I[i],((i%2)*1360,(i//2)*900)) for i in range(6)]; c.paste(I[6],(0,1800)); c.resize((2040,2025)).save('fr.png')
