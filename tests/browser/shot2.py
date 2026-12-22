# Loads the page in a headless browser, straight from the app folder. three.js, the font and pdf.js are in app/vendor, so nothing else is needed.
import sys,time,os
from playwright.sync_api import sync_playwright
def route(r):
    u=r.request.url
    if u.startswith('file') or u.startswith('blob') or u.startswith('data'): r.continue_()
    else: print('BLOCK',u); r.abort()
def page(b,w,h,dark=False,touch=False):
    c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if dark else 'light',has_touch=touch); q=c.new_page()
    q.on('console',lambda m:print('C',m.text[:300]) if m.type in('error','warning') and 'GPU stall' not in m.text and 'GL Driver' not in m.text else None); q.on('pageerror',lambda e:print('ERR',e.message,(e.stack or '')[:400]))
    q.route('**/*',route); q.goto('file://'+os.path.abspath('app')+'/index.html'); q.wait_for_function('window.__t'); q.wait_for_timeout(600); q.evaluate('__t.scene.settle()'); return q
def snap(q,n): q.wait_for_timeout(250); q.evaluate('__t.scene.settle()'); q.screenshot(path=n)
def launch(p): return p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
