import sys; pass
from shot2 import *
src=open('app/scene.js').read()
probe="""      clear() { const a = V(), out = []; for (const k in lines) { const L = lines[k]; if (!L.m.visible || !'fb'.includes(L.way)) continue; const P = L.m.material.uniforms.p.value, ends = new Set(); for (const i of [0, N - 1]) { a.set(P[i].x, P[i].y, P[i].z); let bt = null, bd = 9e9; for (const t in panels) { const q = a.clone().applyMatrix4(panels[t].g.matrixWorld.clone().invert()), d = Math.hypot(Math.max(0, Math.abs(q.x) - PW / 2), Math.max(0, Math.abs(q.y) - PH / 2), q.z); if (d < bd) { bd = d; bt = t; } } ends.add(bt); }
        for (const t in panels) { if (ends.has(t)) continue; const M4 = panels[t].g.matrixWorld.clone().invert(); let mn = 9; for (let i = 1; i < N; i++) for (let j = 0; j < 4; j++) { const f = j / 4; a.set(P[i-1].x + (P[i].x - P[i-1].x) * f, P[i-1].y + (P[i].y - P[i-1].y) * f, P[i-1].z + (P[i].z - P[i-1].z) * f).applyMatrix4(M4); if (Math.abs(a.x) < PW / 2 + .1 && Math.abs(a.y) < PH / 2 + .1) mn = Math.min(mn, Math.abs(a.z)); } if (mn < 9) out.push([k, t, +mn.toFixed(2)]); } } return out; },
"""
i=src.index("      cuts() {"); s=src[:i]+probe+src[i:]
try:
  open('app/scene.js','w').write(s)
  with sync_playwright() as p:
    b=launch(p); q=page(b,1360,820); q.evaluate("document.querySelector('#tour').hidden=true")
    print(q.evaluate("""()=>{const R={};for(const yaw of [-1.1,-.6,0,.2,.35,.5,.7,.9,1.1]){const all=[];let cuts=0;for(const c of __t.m().cs){__t.go({view:'stack',focus:null,sel:c.id});__t.scene.nudge(-9,1);__t.scene.nudge(1.15+yaw,1);__t.scene.settle();all.push(...__t.scene.clear());cuts+=__t.scene.cuts().length}all.sort((a,b)=>a[2]-b[2]);R[yaw]=[all.length,'under .5: '+all.filter(x=>x[2]<.5).length,'cuts '+cuts,JSON.stringify(all.slice(0,4))]}return Object.entries(R).map(x=>x.join(' ')).join('\\n')}"""))
finally: open('app/scene.js','w').write(src)
