import functools, http.server, threading, base64, io, json, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
R='/home/claude/fit-app-v2-travail'; ICI='/home/claude/carte/'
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
    q=lambda x:round(x*k)
    G={**VUE,'f':VUE['f']*k,'fb':VUE['fb']*k,'W':q(W),'H':q(HH),'x0':q(VUE['x0']),'y0':q(VUE['y0'])}
    fixes=[x for x in POSTES if x.get('nom')!='Toi']
    if quoi in('carte','tout'):
        im,bul=image(q(W),q(H),G,fixes); im.save('/tmp/vues/carte.png') if k<1 else im.save(ICI+'sortie/carte.png'); print('carte',round(time.time()-t))
        lieux={}
        for n,x in TOI.items():
            _,b2=image(q(W)//8,q(H)//8,{**VUE,'f':VUE['f']/8*k,'fb':VUE['fb']/8*k,'W':q(W)//8,'H':q(HH)//8,'x0':VUE['x0']/8*k,'y0':VUE['y0']/8*k},[x]); a=b2[0]
            # le morceau d'image où l'on pose la personne, au pixel près
            x0=max(0,min(W-T0,round(a['cx']*W-T0/2))); y0=max(0,min(H-T0,round(a['cy']*H-T0/2))); lieux[n]={**{c:a[c] for c in('x','y','cx','cy')},'x0':x0,'y0':y0}
            if k==1: p2,_=image(T0,T0,{**G,'x0':x0+VUE['x0'],'y0':y0+VUE['y0']},fixes+[x]); p2.save(ICI+'sortie/pose-%s.png'%n)
        if k==1: json.dump({'amis':bul,'toi':lieux},open(ICI+'sortie/bulles.json','w'),ensure_ascii=False)
        print('poses',round(time.time()-t)); [print(x) for x in bul]
    if quoi in('gros','tout') or quoi.startswith('gros:'):
        for n,(az,el,d,h,f,dx,dz) in GROS.items():
            if quoi.startswith('gros:') and n not in quoi[5:].split(','): continue
            moi=n.startswith('toi-'); a=TOI[n[4:]] if moi else next(x for x in POSTES if x.get('nom')==n); w,hh=(1200,1020) if moi else (1080,760)
            im,_=image(w,hh,{'az':az,'el':el,'d':d,'cible':[a['x']+dx,a['y']+h if 'y' in a else h,a['z']+dz],'f':f,'elf':3,'yk':.22,'neige':'yn' in a},fixes+[a] if moi else fixes+[TOI['salle']])
            nn=n.lower().replace('é','e').replace('è','e'); im.save(ICI+'sortie/gros-%s.png'%nn); im.resize((im.width//2,im.height//2),Image.LANCZOS).save('/tmp/vues/g-%s.png'%nn); print(n,round(time.time()-t))
    b.close()
