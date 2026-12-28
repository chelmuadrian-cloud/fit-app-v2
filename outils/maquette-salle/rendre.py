import functools, http.server, threading, base64, io, json, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
R='/home/claude/fit-app-v2-travail'
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def translate_path(self,p):
        p=p.split('?')[0]; return '/tmp/hall/'+p[6:] if p.startswith('/hall/') else R+p
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),S); threading.Thread(target=srv.serve_forever,daemon=True).start()
W,H=int(sys.argv[1]),int(sys.argv[2]); sortie=sys.argv[3]; V=lambda **k:{'vide':True,**k}; C='halt'
exec(open('/tmp/hall/postes.py').read())
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--ignore-gpu-blocklist']); g=b.new_page(); g.set_default_timeout(500000); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:m.type=='error' and print(m.text[:300])); g.goto(f'http://localhost:{srv.server_port}/hall/salle.html'); t=time.time(); g.evaluate('init()'); print('prêt',round(time.time()-t))
    def image(w,h,vue): 
        u,bul=g.evaluate('a=>rendre(a[0],a[1],a[2],a[3])',[w,h,POSTES,vue]); return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB'),bul
    im,bul=image(W,H,VUE); im.resize((W*4//5,H*4//5),Image.LANCZOS).save(sortie,quality=86); json.dump(bul,open('/tmp/hall/bulles.json','w'),ensure_ascii=False); print(round(time.time()-t),bul)
    for q in [x for x in POSTES if 'nom' in x]:
        v={'az':{'Jonas':-28,'Malik':44,'Toi':20,'Nora':30}.get(q['nom'],26),'el':11,'d':7.6,'fov':20,'cible':[q['x'],.95 if q['id'] in('tapis','velo') else .72,q['z']]}
        im,_=image(1080,760,v); im.resize((720,507),Image.LANCZOS).save('/tmp/hall/ami-%s.jpg'%q['nom'].lower().replace('é','e').replace('è','e'),quality=84); print(q['nom'],round(time.time()-t))
    b.close()
