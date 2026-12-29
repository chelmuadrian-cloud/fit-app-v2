"""Montre des mouvements image par image, sur une seule planche : pour vérifier les gestes, les mains et le matériel.
Usage : python3 outils/3d/film.py curl,dipb [h|f|hf] [phases] [angles en plus] [sortie.jpg]     (demande Playwright, Chrome et Pillow)
Exemple : python3 outils/3d/film.py legcurl hf 0,.2,.4 0,60 /tmp/film.jpg"""
import base64, functools, http.server, io, pathlib, sys, threading
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

RACINE, N = pathlib.Path(__file__).parents[2], 360
PAGE = "<!DOCTYPE html><meta charset=utf-8><body><script>window.FIT3D_BASE='/public/3d/'</script>" + ''.join(f'<script src="/public/3d/{n}.js"></script>' for n in ('three.min', 'corps', 'moteur', 'scene', 'exercices')) + """<script>
let S;window.init=async()=>{S=new Fit3D.Scene();S.corps('h');S.corps('f');Salle.ambiance(S);S.r.setClearColor('#20415c',1);await S.pret();S.k.intensity=1.8;S.avant=()=>{S.k.position.set(1.9,3.7,2.7);S.k.target.position.set(0,.7,0)}};
window.image=(id,s,ph,angle,n)=>{S.load(id,s);const c=[...(MOUV[id].vue||MOUV[id].cam)];c[0]+=angle;S.M={...MOUV[id],cam:c};Fit3D.uni.uZ.value=1;S.tm=0;S.draw(ph,n,n,0,1,true,1);return S.r.domElement.toDataURL('image/jpeg',.9)}</script>"""

class Serveur(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path != '/film': return super().do_GET()
        b = PAGE.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)

args = sys.argv[1:] + [''] * 5
ids, qui, sortie = args[0].split(','), args[1] or 'h', args[4] or 'film.jpg'
phases, angles = [[float(x) for x in (a or d).split(',')] for a, d in ((args[2], '0,.15,.3,.45,.7'), (args[3], '0'))]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Serveur, directory=RACINE)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page()
    g.on('pageerror', lambda e: print('ERREUR', e)); g.goto(f'http://127.0.0.1:{srv.server_port}/film'); g.evaluate('init()')
    lignes = [(i, s, a) for i in ids for s in qui for a in angles]; W = Image.new('RGB', (N * len(phases), N * len(lignes))); d = ImageDraw.Draw(W)
    for r, (i, s, a) in enumerate(lignes):
        for c, ph in enumerate(phases): W.paste(Image.open(io.BytesIO(base64.b64decode(g.evaluate('a=>image(...a)', [i, s, ph, a, N]).split(',')[1]))), (c * N, r * N))
        d.text((6, r * N + 6), f'{i} {s} {a:g}', fill='#fff')
    W.save(sortie, quality=88); b.close()
