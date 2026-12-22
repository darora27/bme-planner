from shot2 import *
from PIL import Image
t=lambda q,s:q.inner_text(s).replace('\n',' / ')
with sync_playwright() as p:
    b=launch(p); er=[]; q=page(b,1360,900,dark=True); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true"); q.evaluate("document.querySelector('#gpa').click()"); q.screenshot(path='j0.png'); print(t(q,'#side')[:300])
    q.click('[data-gr="MATH 1551"][data-g=A]'); q.click('[data-gr="CHEM 1211K"][data-g=B]'); q.fill('#gt','3.8'); q.keyboard.press('Tab'); print(t(q,'#side')[:200]); print(t(q,'#side')[-900:-500]); q.screenshot(path='j1.png'); q.click('[data-gr="MATH 1551"][data-g=A]'); print('cleared',q.evaluate("Object.keys(__t.plan().grades)")); q.click('#undo'); print('undo',q.evaluate("Object.keys(__t.plan().grades)"))
    q.evaluate("document.querySelectorAll('#side details')[document.querySelectorAll('#side details').length-1].open=true"); q.fill('#gb','3.8'); q.fill('#gh','66'); q.click('[data-act=gbase]'); print(t(q,'#side')[:160]); q.wait_for_timeout(700); q.reload(); q.wait_for_timeout(600); q.evaluate("document.querySelector('#gpa').click()"); print('kept',t(q,'.big'))
    q.evaluate("__t.go({side:'minor',minor:'aiml'})"); q.evaluate("[...document.querySelectorAll('#side details')].forEach(d=>d.open=true)"); q.wait_for_timeout(100); q.evaluate("document.querySelector('#side details').scrollIntoView()"); q.screenshot(path='j2.png'); print(t(q,'#side')[-900:])
    q=page(b,390,844,touch=True); q.evaluate("document.querySelector('#tour').hidden=true"); q.screenshot(path='j4.png'); q.evaluate("document.querySelector('#gpa').click()"); q.wait_for_timeout(300); q.screenshot(path='j3.png'); print('side',q.evaluate("document.documentElement.scrollWidth>innerWidth"),er)
c=Image.new('RGB',(2720,1800)); [c.paste(Image.open(f'j{i}.png').convert('RGB'),xy) for i,xy in ((0,(0,0)),(1,(1360,0)),(2,(0,900)),(3,(1360,900)),(4,(1780,900)))]; c.save('jj.png')
