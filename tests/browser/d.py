from shot2 import *
def sem(q,i): return q.evaluate("i=>__t.plan().sem[i]",i)
def drag(q,a,b,shot=None):
    q.mouse.move(*a); q.mouse.down(); q.mouse.move(a[0]+12,a[1]-8,steps=3); q.mouse.move(*b,steps=8); q.wait_for_timeout(500)
    if shot: q.screenshot(path=shot)
    q.mouse.up(); q.wait_for_timeout(300); q.evaluate('__t.scene.settle()')
with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820)
    q.evaluate('__t.scene.open(1);__t.scene.settle()'); S=lambda i:q.evaluate("i=>__t.scene.screen(i)",i); PP=lambda t:q.evaluate("t=>__t.scene.panelScreen(t)",t)
    q.mouse.click(*S('BMED 3600')); q.wait_for_timeout(200); print('click picks',q.evaluate('__t.ui.sel')); q.evaluate('__t.scene.settle()')
    q.keyboard.press('Escape'); q.wait_for_timeout(200); q.evaluate('__t.scene.settle()')
    drag(q,S('MATH 2552'),PP(6),'d1.png'); print('2552->',sem(q,'MATH 2552'),'|',q.inner_text('#toast').replace('\n',' / ')); snap(q,'d2.png')
    q.click('#toast .go'); q.wait_for_timeout(200); print('bad after push',q.evaluate('Object.keys(__t.m().bad).length')); q.evaluate('__t.scene.settle()')
    q.keyboard.press('Control+z'); q.keyboard.press('Control+z'); print('undo',sem(q,'MATH 2552'),q.is_disabled('#undo'),q.is_disabled('#redo'))
    q.keyboard.press('Escape');q.keyboard.press('Escape'); q.evaluate('__t.scene.settle()')
    # A summer has no panel until something is in it. A computer no longer has the row of semester buttons to drop onto, so this goes through Move it in the class card.
    q.evaluate("__t.go({sel:'BMED 2400',side:null,focus:null})"); q.click('#side summary:has-text("Move it")'); q.select_option('#mv','4.5'); q.wait_for_timeout(300); q.screenshot(path='d3.png'); q.evaluate('__t.scene.settle()'); print('2400->',sem(q,'BMED 2400'),q.evaluate('__t.m().terms')); q.keyboard.press('Escape'); snap(q,'d4.png')
    # extras, electives, search, setup
    q.keyboard.press('7'); q.wait_for_timeout(200); q.click('#side summary:has-text("Add a class")'); q.fill('#xn','VIP <b>'); q.click('[data-act=add]'); print('extra',q.evaluate('__t.plan().extra.length')); snap(q,'d5.png'); q.keyboard.press('Escape')
    q.keyboard.press('/'); q.keyboard.type('depth elective 1'); q.keyboard.press('Enter'); print('search',q.evaluate('__t.ui.sel')); q.select_option('#pick','BMED 4739'); print('pick',q.evaluate("__t.plan().pick['Depth Elective 1']"),q.inner_text('#toast').replace('\n',' / ')); q.wait_for_timeout(100); snap(q,'d6.png')
    q.keyboard.press('Escape');q.keyboard.press('Escape'); q.evaluate("document.querySelector('#setup').click()"); q.click('#side [data-act=credits]'); q.click('[data-fr=has][data-k="MATH 1551"]'); q.click('[data-fr=has][data-k="ENGL 1101"]'); q.click('[data-act=apsave]'); q.evaluate("document.querySelector('#setup').click()"); q.click('[data-act=build]'); q.wait_for_timeout(300); print('build',q.inner_text('#toast').replace('\n',' / ')); snap(q,'d7.png')
    q.click('#plans'); q.click('[data-act=dup]'); q.wait_for_timeout(100); print('plans',q.locator('[data-plan]').count(),q.inner_text('#pname')); snap(q,'d8.png')
    q.click('#check'); snap(q,'d9.png'); q.reload(); q.wait_for_function('window.__t'); print('kept',q.inner_text('#pname'),sem(q,'MATH 1551'),q.evaluate('__t.plan().extra[0].name'))
    # fuzz
    print(q.evaluate("""async()=>{const ids=()=>__t.m().cs.map(c=>c.id),r=a=>a[Math.floor(Math.random()*a.length)];const key=k=>dispatchEvent(new KeyboardEvent('keydown',{key:k}));Object.defineProperty(KeyboardEvent.prototype,'target',{get(){return document.body}});for(let i=0;i<400;i++){const x=Math.random();if(x<.35)__t.move(r(ids()),r(__t.m().all));else if(x<.5)__t.go({sel:r(ids()),side:null});else if(x<.6)__t.go({focus:r(__t.m().terms),sel:null});else if(x<.7)__t.go({view:r(['row','stack','flat']),focus:null});else if(x<.8)__t.ACT.fix();else if(x<.85)__t.ACT.build();else if(x<.9)__t.go({side:r(['setup','plans','check',null]),sel:null});else if(x<.95)document.getElementById('undo').click();else __t.ACT.tight();if(i%40==0)await new Promise(f=>setTimeout(f,60))}return JSON.stringify(__t.scene.stats())}"""))
