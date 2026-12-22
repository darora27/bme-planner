from shot2 import *
with sync_playwright() as p:
    b=launch(p); er=[]; q=page(b,1200,760); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true;__t.go({sel:'MATH 1552'})"); q.wait_for_timeout(700); q.screenshot(path='r0.png')
    q.evaluate("window.X=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');X.loseContext()"); q.wait_for_timeout(500); q.evaluate("X.restoreContext()"); q.wait_for_timeout(1500); q.screenshot(path='r1.png'); print(q.inner_text('#hint')[:80])
    q.evaluate("X.loseContext()"); q.wait_for_timeout(3000); print('lost:',q.inner_text('#hint')[:80]); q.evaluate("X.restoreContext()"); q.wait_for_timeout(800); print('back:',q.inner_text('#hint')[:60],er)
from PIL import Image,ImageChops
a,c=[Image.open(f'r{i}.png').convert('RGB') for i in (0,1)]; import functools
h=ImageChops.difference(a,c).convert('L').histogram(); print('pixels that differ by over 12:',sum(h[13:]),'of',a.width*a.height)
