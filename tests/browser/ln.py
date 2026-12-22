from shot2 import *
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820,dark=True); q.evaluate("document.querySelector('#tour').hidden=true;__t.go({sel:'MATH 1552'})"); q.wait_for_timeout(300); q.evaluate("__t.scene.settle()"); n=lambda: q.evaluate("__t.scene.vis()")
    print('stack',n()); q.click('[data-view=flat]'); print('flat during',[ (q.wait_for_timeout(120),n())[1] for _ in range(4)]); q.evaluate("__t.scene.settle()"); print('flat after',n()); q.screenshot(path='g0.png')
    q.click('[data-view=stack]'); print('stack during',n()); q.evaluate("__t.scene.settle()"); print('stack after',n()); q.screenshot(path='g1.png')
    q.select_option('#lines','all'); q.evaluate("__t.scene.settle()"); print('all',n()); q.select_option('#lines','none'); q.evaluate("__t.scene.settle()"); print('off',n()); q.wait_for_timeout(200); q.screenshot(path='g2.png'); q.evaluate("__t.go({sel:'BMED 2110'})"); q.evaluate("__t.scene.settle()"); print('other class, off',n()); q.reload(); q.wait_for_timeout(600); print('kept',q.input_value('#lines')); q.select_option('#lines','direct')
    for w in (1180,1060,900): q.set_viewport_size({'width':w,'height':800}); q.wait_for_timeout(150); print(w,q.evaluate("[document.documentElement.scrollWidth>innerWidth,Math.round(document.querySelector('header').getBoundingClientRect().height)]"))
    q.screenshot(path='g4.png')
    q=page(b,390,844,touch=True); q.evaluate("document.querySelector('#tour').hidden=true"); q.wait_for_timeout(200); q.screenshot(path='g3.png'); print('sideways',q.evaluate("document.documentElement.scrollWidth>innerWidth"))
from PIL import Image
c=Image.new('RGB',(2720,1660)); [c.paste(Image.open(f'g{i}.png').convert('RGB'),xy) for i,xy in ((0,(0,0)),(1,(1360,0)),(2,(0,820)),(3,(1360,820)),(4,(1780,820)))]; c.save('gg.png')
