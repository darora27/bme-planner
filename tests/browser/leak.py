from shot2 import *
src=open('app/scene.js').read()
try:
  i=src.index("      cuts() {"); open('app/scene.js','w').write(src[:i]+"info() { return {...R.info.memory, programs: R.info.programs.length, calls: R.info.render.calls, tris: R.info.render.triangles}; },\n"+src[i:])
  with sync_playwright() as p:
    b=launch(p); er=[]; q=page(b,1360,820); q.on('pageerror',lambda e:er.append(str(e))); q.evaluate("document.querySelector('#tour').hidden=true")
    print('start',q.evaluate("__t.scene.info()"),flush=True)
    for r in range(5):
        q.evaluate("""r=>{const cs=__t.m().cs;for(let i=0;i<40;i++){const c=cs[(i+r*40)%cs.length];__t.go({view:i%9===0?'flat':'stack',sel:c.id,focus:i%7===0?c.t:null});__t.scene.settle()}}""",r)
        q.evaluate("__t.ACT.blankall()"); q.wait_for_timeout(200)
        for _ in range(3): q.click('[data-act=addall]'); q.evaluate("document.querySelector('#side .pri[data-act=bfull]')?.click()")
        q.evaluate("__t.ACT.reset&&0"); [q.click('#side .pri[data-act=addall]') or q.evaluate("document.querySelector('#side .pri[data-act=bfull]')?.click()") for _ in range(5) if q.query_selector('[data-act=addall]')]; q.wait_for_timeout(300)
        print(r,q.evaluate("[__t.scene.info(),Math.round((performance.memory||{}).usedJSHeapSize/1e6)+' MB']"),flush=True)
    t=q.evaluate("(()=>{const a=performance.now();for(let i=0;i<30;i++)__t.go({sel:__t.m().cs[i%5]?.id||null});return (performance.now()-a)/30})()"); print('ms per click, logic only',round(t,1),er)
finally: open('app/scene.js','w').write(src)
