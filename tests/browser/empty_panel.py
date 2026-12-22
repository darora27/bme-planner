from shot2 import *
src=open('app/scene.js').read(); i=src.index("      screen(id) {")
try:
  open('app/scene.js','w').write(src[:i]+"pscreen(t) { const v = new T3.Vector3().setFromMatrixPosition(panels[t].g.matrixWorld).project(cam), b = box(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; },\n"+src[i:])
  with sync_playwright() as p:
    b=launch(p); er=[]; q=page(b,1360,820); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true;__t.ACT.blankall();__t.go({side:null})"); q.wait_for_timeout(500); q.evaluate("__t.scene.settle()")
    for t in (3,5):
        x,y=q.evaluate(f"__t.scene.pscreen({t})"); q.mouse.move(x,y+30); q.wait_for_timeout(400); q.evaluate("__t.scene.settle()"); x,y=q.evaluate(f"__t.scene.pscreen({t})"); q.mouse.click(x,y+30); q.wait_for_timeout(500)
        print(t,q.evaluate("[__t.ui.side,__t.ui.bt,__t.ui.focus]"),q.inner_text('#side')[:120].replace('\n',' / '))
    q.screenshot(path='pc.png')
    # a full panel keeps the old behavior
    q.evaluate("__t.ACT.close&&__t.ACT.close()"); q.evaluate("__t.ACT.blankall();__t.go({side:'build'})"); q.click('[data-act=addall]'); q.evaluate("__t.go({side:null,focus:null})"); q.wait_for_timeout(400); q.evaluate("__t.scene.settle()"); x,y=q.evaluate("__t.scene.pscreen(1)"); q.mouse.click(x,y+30); q.wait_for_timeout(400); print('full panel',q.evaluate("[__t.ui.side,__t.ui.focus]"),er)
finally: open('app/scene.js','w').write(src)
