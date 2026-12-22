from shot2 import *
from PIL import Image
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,700); q.evaluate("document.querySelector('#tour').hidden=true"); I=[]
    for w in (1500,1280,1060,960,900,830,390,360):
        q.set_viewport_size({'width':w,'height':700}); q.wait_for_timeout(200); r=q.evaluate("[...document.querySelectorAll('header button,header input,header select')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).reduce((a,r)=>Math.max(a,r.right),0)"); print(w,round(r),q.evaluate("Math.round(document.querySelector('header').getBoundingClientRect().height)")); q.screenshot(path='h.png'); I.append(Image.open('h.png').convert('RGB').crop((0,0,w,130)))
c=Image.new('RGB',(1500,1040)); [c.paste(x,(0,i*130)) for i,x in enumerate(I)]; c.save('hh.png')
