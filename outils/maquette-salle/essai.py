import functools, http.server, threading
from PIL import Image
from playwright.sync_api import sync_playwright
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory='/home/claude/carte/page')); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    nav = p.chromium.launch(); c = nav.new_context(viewport={'width':385,'height':752}, device_scale_factor=2, has_touch=True, is_mobile=True); g = c.new_page(); er=[]; g.on('pageerror', lambda e: er.append(str(e))); g.on('console', lambda m: m.type=='error' and er.append(m.text)); g.on('response', lambda r: r.status>=400 and er.append(r.url)); g.goto(f'http://localhost:{srv.server_port}/'); g.wait_for_timeout(1800)
    v=[]
    def vue(): f=f'/tmp/vues/j{len(v)}.png'; g.screenshot(path=f); v.append(f)
    def larg(): return g.evaluate("document.documentElement.scrollWidth")
    vue(); g.locator('#tout').click(); g.wait_for_timeout(800); vue()
    print('vide autour', g.evaluate("(()=>{const r=salle.getBoundingClientRect(),s=scene.getBoundingClientRect();return [r.left<=s.left+1.5,r.top<=s.top+1.5,r.right>=s.right-1.5,r.bottom>=s.bottom-1.5]})()"))
    n = g.locator('#amis button').count(); mauvais=[]
    for i in range(n):
        b=g.locator('#amis button').nth(i); nom=b.evaluate("b=>b.childNodes[1].textContent"); b.click(); g.wait_for_timeout(600)
        if nom in ('Théo','Anna','Marc'): vue()
        r=g.evaluate("n=>{const b=[...document.querySelectorAll('.bulle')].find(b=>b.textContent===n).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2+44]}", nom); g.touchscreen.tap(*r); g.wait_for_timeout(420)
        t=g.locator('#fond h2').first.inner_text(); h=g.evaluate("[fond.scrollHeight,fond.clientHeight]")
        if t!=nom and nom!='Toi' or h[0]>h[1]: mauvais.append((nom,t,h))
        if nom in ('Marc','Eva'): vue()
        g.locator('[data-ferme]').first.click(); g.wait_for_timeout(150)
    print(n,'personnes, à revoir :',mauvais)
    g.locator('[data-vue=seul]:visible').click(); g.wait_for_timeout(300); vue()
    g.locator('[data-choix]:visible').click(); g.wait_for_timeout(350); vue(); g.locator('[data-m=sport]').click(); g.wait_for_timeout(250); vue()
    g.locator('[data-s=basket]').click(); g.wait_for_timeout(500); vue(); print('moi sport', g.evaluate("(()=>{const c=document.querySelector('.corps.moi');return [c.scrollHeight,c.clientHeight]})()"), larg())
    g.locator('#ajouter').click(); g.wait_for_timeout(300); g.locator('[data-s=velo]').click(); g.locator('[data-d="15"]').click(); vue(); print('ajout', g.evaluate("[fond.scrollHeight,fond.clientHeight]"), g.locator('#duree').inner_text())
    g.locator('#garder').click(); g.wait_for_timeout(500); vue(); print(g.locator('.faites li').first.inner_text().replace('\n',' '), g.evaluate("(()=>{const c=document.querySelector('.corps.moi');return [c.scrollHeight,c.clientHeight]})()"))
    g.locator('[data-vue=amis]:visible').click(); g.wait_for_timeout(200); g.locator('#amis button').first.click(); g.wait_for_timeout(600); vue()
    for s in ('foot','unihockey','course','raquettes'):
        g.locator('[data-vue=seul]:visible').click(); g.locator('#ajouter').click(); g.wait_for_timeout(200); g.locator(f'[data-s={s}]').click(); g.locator('#garder').click(); g.wait_for_timeout(300)
        print(s, g.locator('#moi-image').get_attribute('src'), g.locator('#pose').get_attribute('src'))
        if s in('raquettes','foot'): vue()
        g.locator('[data-vue=amis]:visible').click(); g.wait_for_timeout(100)
        if s in('raquettes','unihockey'): g.locator('#amis button').first.click(); g.wait_for_timeout(600); vue()
    g.locator('[data-choix]:visible').click(); g.wait_for_timeout(200); g.locator('[data-m=salle]').click(); g.wait_for_timeout(300); print('retour', g.locator('[data-titre]:visible').inner_text(), g.locator('#pose').get_attribute('src'))
    print('erreurs', er, len(v)); nav.close()
for k in range(0,len(v),6):
    ims=[Image.open(x).convert('RGB') for x in v[k:k+6]]; o=Image.new('RGB',(3*780,2*1514),'#888')
    for j,i in enumerate(ims): o.paste(i,(j%3*780,j//3*1514))
    o.save(f'/tmp/vues/jp{k//6}.png')
