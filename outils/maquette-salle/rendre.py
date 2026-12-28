import functools, http.server, threading, base64, io, json, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
R='/home/claude/fit-app-v2-travail'; ICI='/home/claude/salle-fribourg/'
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def translate_path(self,p):
        p=p.split('?')[0]; return ICI+p[6:] if p.startswith('/hall/') else R+p
    def do_GET(self):
        # les postures du canapé s'ajoutent à la volée : l'app n'est pas modifiée
        if self.path.startswith('/public/3d/exercices.js'):
            t=open(R+'/public/3d/exercices.js').read(); i=t.rindex('})();'); d=(t[:i]+open(ICI+'postures.js').read()+t[i:]).encode()
            self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d); return
        super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),S); threading.Thread(target=srv.serve_forever,daemon=True).start()
V=lambda **k:{'vide':True,**k}; C='halt'
exec(open(ICI+'postes.py').read())
quoi=sys.argv[1]; k=float(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--ignore-gpu-blocklist']); g=b.new_page(); g.set_default_timeout(900000); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:m.type=='error' and print(m.text[:300])); g.goto(f'http://localhost:{srv.server_port}/hall/salle.html'); t=time.time(); g.evaluate('init()'); print('prêt',round(time.time()-t))
    def image(w,h,vue,postes=None):
        u,bul=g.evaluate('a=>rendre(a[0],a[1],a[2],a[3])',[w,h,postes or POSTES,vue]); return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB'),bul
    if quoi in('salle','tout'):
        q=lambda x:round(x*k); im,bul=image(q(3000),q(3000),{**VUE,'f':VUE['f']*k,'W':q(3000),'H':q(3500)}); im.save('/tmp/vues/salle-f.png') if k<1 else im.save(ICI+'sortie/salle.png'); json.dump(bul,open(ICI+'sortie/bulles.json','w'),ensure_ascii=False); print(round(time.time()-t),bul)
    if quoi in('amis','tout') or quoi.startswith('ami:'):
        for n,(az,el,d,h,elf,*ff) in GROS.items():
            if quoi.startswith('ami:') and n not in quoi[4:].split(','): continue
            a=next(x for x in POSTES if x.get('nom')==n); w,hh=(1080,760) if n!='Toi' else (1200,1020)
            im,bul=image(w,hh,{'az':az,'el':el,'d':d,'cible':[a['x'],h,a['z']],'f':ff[0] if ff else 2150 if n!='Toi' else 2000,'elf':3,'yk':.22}); im.save(ICI+'sortie/ami-%s.png'%n.lower().replace('é','e').replace('è','e')); im.resize((im.width//2,im.height//2),Image.LANCZOS).save('/tmp/vues/g-%s.png'%n.lower()); print(n,round(time.time()-t),[x for x in bul if x['nom']==n])
    b.close()
