from shot2 import *
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820); er=[]; q.on('pageerror',lambda e:er.append(str(e)))
    q.evaluate("document.querySelector('#modal [data-act=shut]')?.click()")
    S=lambda t:q.evaluate("t=>__t.m().cs.filter(c=>c.t===t).map(c=>[__t.m().rows[c.id],c.id]).sort((a,b)=>a[0]-b[0]).map(x=>x.join(':'))",t)
    A=lambda:{t:S(t) for t in range(1,9)}
    def diff(a): z=A(); return {t:z[t] for t in z if z[t]!=a[t]}
    a=A(); print('before',a[5],a[6])
    q.evaluate("__t.scene.settle()"); f=q.evaluate("__t.scene.screen('BMED 2310')"); z=q.evaluate("__t.scene.panelScreen(6)")
    q.mouse.move(*f[:2]); q.mouse.down(); q.mouse.move(f[0]+12,f[1]+5); q.mouse.move(z[0],z[1],steps=8); q.wait_for_timeout(200); q.mouse.up(); q.wait_for_timeout(500); print('drag out',diff(a)); q.screenshot(path='cu1.png')
    a=A(); q.evaluate("__t.move('MATH 1553',0)"); print('to AP',diff(a))
    a=A(); q.evaluate("__t.go({sel:'PHYS 2211'})"); q.wait_for_timeout(200); q.evaluate("document.querySelector('[data-act=unplace]').click()"); print('take out',diff(a))
    a=A(); c=S(8)[0].split(':')[1]; q.evaluate("c=>__t.move(c,8,6)",c); print('within panel',diff(a))
    q.evaluate("document.querySelector('#undo').click()"); print('undo',diff(a),er)
