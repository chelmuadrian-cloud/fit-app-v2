import functools, http.server, threading
from PIL import Image
from playwright.sync_api import sync_playwright
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory='/home/claude/salle-fribourg/page')); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    nav = p.chromium.launch(); c = nav.new_context(viewport={'width':385,'height':752}, device_scale_factor=2, has_touch=True, is_mobile=True); g = c.new_page(); er=[]; g.on('pageerror', lambda e: er.append(str(e))); g.on('console', lambda m: m.type=='error' and er.append(m.text)); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_timeout(1500)
    v=[]
    def vue(): f=f'/tmp/vues/i{len(v)}.png'; g.screenshot(path=f); v.append(f)
    vue(); g.locator('#tout').click(); g.wait_for_timeout(700); vue()
    print('vide autour', g.evaluate("(()=>{const r=salle.getBoundingClientRect(),s=scene.getBoundingClientRect();return [r.left<=s.left+1.5,r.top<=s.top+1.5,r.right>=s.right-1.5,r.bottom>=s.bottom-1.5]})()"))
    for nom in ['Léa','Sam','Inès','Malik','Nora','Maya','Jonas','Toi']:
        g.locator('#amis button').nth(['Toi','Léa','Sam','Inès','Malik','Nora','Maya','Jonas'].index(nom)).click(); g.wait_for_timeout(650)
        if nom in ('Jonas','Sam'): vue()
        r=g.evaluate("n=>{const b=[...document.querySelectorAll('.bulle')].find(b=>b.textContent===n).getBoundingClientRect(),s=scene.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2+46]}", nom); g.touchscreen.tap(*r); g.wait_for_timeout(450)
        print(nom,'->',g.locator('#fond h2').first.inner_text(), g.evaluate("[fond.scrollHeight,fond.clientHeight]"))
        if nom in ('Jonas','Léa','Nora','Toi'): vue()
        g.locator('[data-ferme]').first.click(); g.wait_for_timeout(200)
    g.locator('[data-vue=seul]:visible').click(); g.wait_for_timeout(300); vue(); print('moi', g.evaluate("(()=>{const c=document.querySelector('.corps.moi');return [c.scrollHeight,c.clientHeight]})()"))
    g.locator('nav button').nth(3).click(); g.wait_for_timeout(300)
    g.locator('#lignes button').nth(1).click(); g.wait_for_timeout(400); vue(); g.locator('#oui').click(); g.wait_for_timeout(200); print('Karim', g.locator('#fond li').first.inner_text().replace('\n',' '), g.evaluate("[fond.scrollHeight,fond.clientHeight]")); g.locator('[data-ferme]').first.click(); g.wait_for_timeout(200)
    vue(); g.locator('#ouvrir-don').click(); g.wait_for_timeout(300); g.locator('#copier').click(); g.wait_for_timeout(300); vue()
    print('erreurs', er, len(v)); nav.close()
for k in range(0,len(v),6):
    ims=[Image.open(x).convert('RGB') for x in v[k:k+6]]; o=Image.new('RGB',(3*780,2*1514),'#888')
    for j,i in enumerate(ims): o.paste(i,(j%3*780,j//3*1514))
    o.save(f'/tmp/vues/ip{k//6}.png')
