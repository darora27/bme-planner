from shot2 import *
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820); er=[]; q.on('pageerror',lambda e:er.append(str(e)))
    q.evaluate("document.querySelector('#modal [data-act=shut]')?.click()"); T=lambda:q.inner_text('#toast').replace('\n',' ')
    q.click('#tiers'); q.wait_for_timeout(500); q.evaluate("__t.scene.settle()"); q.wait_for_timeout(200); q.screenshot(path='w1.png'); print(q.inner_text('#side').replace('\n',' / ')[:500])
    q.click('#side .x'); q.wait_for_timeout(200); print('key stays',q.is_visible('#key')); q.click('#tiers'); q.wait_for_timeout(200); print('off', q.is_visible('#side'), q.is_visible('#key'))
    q.evaluate("__t.go({tier:false,side:null})"); q.evaluate("document.querySelector('#work').click()"); q.wait_for_timeout(300); q.select_option('#jk','coop'); q.wait_for_timeout(200); q.evaluate("__t.scene.settle()"); q.screenshot(path='w2.png')
    q.fill('#jn','Boston Scientific'); q.press('#jn','Tab'); q.click('[data-act=addwork]'); q.wait_for_timeout(600); q.evaluate("__t.scene.settle()"); q.wait_for_timeout(200); print(T()); q.screenshot(path='w3.png')
    W=q.evaluate("__t.plan().work.map(w=>[w.id,w.t])"); print(W,q.evaluate("Object.keys(__t.m().bad)"))
    q.evaluate(f"__t.move('BMED 3610',{W[0][1]})"); print('block:',T())
    q.evaluate(f"__t.move('{W[1][0]}',6)"); q.wait_for_timeout(200); print('move job:',T(),q.evaluate("__t.plan().work.map(w=>w.t)"))
    q.evaluate(f"__t.go({{sel:'{W[0][0]}',side:null}})"); q.wait_for_timeout(300); q.evaluate("__t.scene.settle()"); q.screenshot(path='w4.png'); q.click('[data-act=rmcoop]'); q.wait_for_timeout(200); print(T()); q.click('#toast button >> nth=0'); q.wait_for_timeout(300); print(T(),q.evaluate("Math.max(...__t.m().cs.map(c=>c.t))"),q.evaluate("Object.keys(__t.m().bad)"))
    q.evaluate("document.querySelector('#work').click()"); q.click('[data-act=addwork]'); print('summer:',T())
    for w,h in((1180,760),(820,900),(390,800)):
        q.set_viewport_size({'width':w,'height':h}); q.evaluate("__t.go({side:null,sel:null})"); q.click('#tiers'); q.wait_for_timeout(400); q.evaluate("__t.scene.settle()"); q.screenshot(path=f'w{w}.png'); print(w,q.evaluate("[document.documentElement.scrollWidth,document.querySelector('header').scrollWidth]")); q.click('#tiers')
    print(er)
