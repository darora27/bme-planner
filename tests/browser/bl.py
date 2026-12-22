from shot2 import *
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820); q.click('#tour [data-act=begin]'); q.wait_for_timeout(200); q.screenshot(path='a0.png'); q.select_option('#bsy','2027'); q.click('[data-act=blankall]'); snap(q,'a1.png'); print(q.inner_text('#check').replace('\n',' '),'|',q.inner_text('#side').replace('\n',' / ')[:700])
    for c in ('CHEM 1211K','MATH 1551','ENGL 1101'): q.click(f'[data-place="{c}"]')
    # drag from list to semester 2 and to an impossible one
    q.evaluate('__t.scene.settle()')
    def drag(sel,x,y):
        r=q.locator(sel).first.bounding_box(); q.mouse.move(r['x']+60,r['y']+12); q.mouse.down(); q.mouse.move(x,y,steps=6); q.mouse.up(); q.wait_for_timeout(250)
    P=q.evaluate('[1,2,3].map(t=>__t.scene.panelScreen(t))'); print(P)
    drag('[data-place="MATH 1553"]',P[1][0],P[1][1]); print('drag ok ->',q.evaluate("__t.plan().out['MATH 1553']||__t.plan().sem['MATH 1553']"),q.inner_text('#toast').replace('\n',' '))
    q.evaluate("__t.ui.bt=3;__t.go({})"); q.wait_for_timeout(200); snap(q,'a2.png'); print(q.locator('#side details').last.inner_text()[:60]); drag('[data-place="APPH 1040"]',P[0][0],P[0][1]); print(q.inner_text('#toast').replace('\n',' '))
    q.click('[data-hold=soc]'); q.click('[data-choose=hum]'); q.wait_for_timeout(150); q.click('#side .idea >> nth=2'); q.wait_for_timeout(100); print(q.inner_text('#side').replace('\n',' / ')[-260:]); q.click('[data-bput]'); print(q.inner_text('#toast').replace('\n',' '))
    q.evaluate("__t.ACT.minors()"); q.click('[data-minor=engbus]'); snap(q,'a3.png'); q.click('[data-act=fill]'); q.click('#side summary:has-text("Minor classes")'); q.locator('#side').evaluate('e=>e.scrollTop=900'); snap(q,'a4.png'); print(q.locator('[data-mplace]').all_inner_texts())
    q.evaluate("__t.ACT.opt()"); q.click('[data-act=runopt]'); q.wait_for_timeout(500); print(q.inner_text('#toast').replace('\n',' '),q.inner_text('#check').replace('\n',' '),q.evaluate("['CHEM 1211K','MATH 1551','ENGL 1101','APPH 1040'].map(i=>__t.plan().sem[i])"))
    # BMED 2110 must not go anywhere it breaks
    q.evaluate("__t.go({side:null,sel:'BMED 2110'})"); snap(q,'a5.png'); print(q.inner_text('#rail').replace('\n',' ')); w=q.evaluate("__t.plan().sem['BMED 2110']"); q.evaluate("__t.move('BMED 2110',7)"); print(w,q.evaluate("__t.plan().sem['BMED 2110']"),q.inner_text('#toast').replace('\n',' '))
    q.evaluate("__t.go({side:null,sel:'BMED 2310'})"); q.evaluate("__t.move('BMED 2310',__t.plan().sem['BMED 2310']+1)"); print(q.inner_text('#toast').replace('\n',' '))
    q.evaluate("document.querySelector('#classes').click()"); q.click('[data-bk=req]'); snap(q,'a6.png'); q.click('[data-bk=depth]'); print('depth list',q.locator('#side .idea').count())
    q.evaluate("__t.go({side:null,sel:'BMED 4000'})"); q.click('#side summary:has-text("Change it")'); q.click('[data-act=unplace]'); print(q.inner_text('#check').replace('\n',' '),q.is_visible('#build')); q.click('#plans'); print(q.inner_text('#side .list').replace('\n',' ')); q.reload(); q.wait_for_timeout(600); print('reload',q.inner_text('#check').replace('\n',' '))
    q=page(b,390,844,touch=True); q.click('#tour [data-act=begin]'); q.click('[data-act=blankall]'); snap(q,'b1.png'); q.click('.sug [data-place="CHEM 1211K"]'); snap(q,'b2.png'); print('sideways',q.evaluate("document.documentElement.scrollWidth>innerWidth"))
