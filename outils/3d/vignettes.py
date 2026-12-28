"""Dessine les vignettes de la boutique (public/boutique) avec l'atelier de l'app. À relancer quand un article change. python3 vignettes.py [id,id]"""
import base64, http.server, io, os, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = R + '/public/boutique/'
PAGE = "<!DOCTYPE html><meta charset=utf-8><style>@font-face{font-family:Inter;src:url(/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2);font-weight:100 900}</style><body style=\"font-family:Inter\">.<script>window.FIT3D_BASE='/public/3d/'</script>" + ''.join(f'<script src="/public/3d/{n}.js"></script>' for n in ('three.min', 'corps', 'moteur', 'scene', 'exercices', 'tenue', 'vestiaire', 'atelier'))
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p): return R + p.split('?')[0]
    def do_GET(self):
        if self.path == '/vignettes': b = PAGE.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
HAUTS = dict(debardeur='turquoise', logo='noir', tshirt='turquoise', manches='violet', basket='rouge', foot='marine', velo='jaune', veste='marine', sweat='violet')
BAS = dict(short='noir', legging='noir', jogging='marine', shortbasket='rouge')
PIEDS = dict(noires='noir', blanches='blanc', couleur='turquoise', montantes='rouge', argentees='noir')
ACC = dict(bandeau='rouge', casquette='marine', bonnet='jaune', montre='noir', gants='turquoise', lunettes='noir', sac='turquoise', casque='rouge', ceinture='noir', laurier='or')
OBJ = dict(gourde='gourde', serviette='serviette', ballon='ballon', sacsport='sacsport', canne='canne', raquettes='raquettes', disques='disques', bicyclette='velo', ballonor='ballonor', veloor='veloor')
POSES = dict(pouce='pouce', croises='croises', biceps='biceps', victoire='victoire', selfie='selfie', jongle='ballon')
TETE = {'bandeau', 'casquette', 'bonnet', 'lunettes', 'casque', 'laurier'}
L = dict(perso='h', peau=4, cheveux='court', teinte='chatain', haut='tshirt', chaut='blanc', bas='jogging', cbas='marine', pieds='blanches', cpieds='blanc', acc=[])
def vue(az, el, h, f, d=6.0, x=0): return dict(az=az, el=el, d=d, cible=[x, h, 0], f=f, W=640, H=640)
def travaux():
    for i, c in HAUTS.items(): yield i, dict(look={**L, 'haut': i, 'chaut': c}, id='droit', seul='haut', sol=False, vue=vue(16, 6, 1.21 if i not in ('sweat', 'veste', 'manches') else 1.19, 4700 if i not in ('sweat', 'veste', 'manches') else 4300))
    for i, c in BAS.items(): yield i, dict(look={**L, 'bas': i, 'cbas': c}, id='droit', seul='bas', sol=False, vue=vue(24, 5, {'short': .90, 'shortbasket': .80}.get(i, .58), {'short': 6600, 'shortbasket': 5200}.get(i, 3700)))
    for i, c in PIEDS.items(): yield i, dict(look={**L, 'bas': 'short', 'pieds': i, 'cpieds': c}, id='droit', seul='pieds', sol=True, vue=vue(48, 20, .10, 8200))
    for i, c in ACC.items():
        t = i in TETE
        yield i, dict(look={**L, 'acc': [[i, c]], 'cheveux': 'court'}, id='droit', **({} if t else {'seul': i}), sol=False, r=180 if i == 'sac' else 0, vue=vue(26, 5, 1.63, 8600) if t else vue(0 if i == 'sac' else 30, 8, {'sac': 1.24, 'ceinture': 1.08, 'montre': .955, 'gants': .875}[i], {'sac': 6800, 'ceinture': 9000, 'montre': 25000, 'gants': 13500}[i], x={'montre': .325, 'gants': .325}.get(i, 0)))
    G = dict(gourde=(.13, 10500), serviette=(.05, 8000), ballon=(.12, 10500), sacsport=(.17, 5200), canne=(.5, 3300), raquettes=(.28, 5000), disques=(.10, 6300), bicyclette=(.5, 2100), ballonor=(.12, 10500), veloor=(.5, 2100))
    for i, o in OBJ.items(): yield i, dict(look=L, id='droit', vide=True, objets=[[o, -.12 if i == 'canne' else 0, 0, 0]], sol=True, vue=vue(68 if 'velo' in o else 28, 14, *G[i]))
    for i, o in POSES.items(): yield i, dict(look={**L, 'chaut': 'turquoise'}, id=o, r=18, sol=False, vue=vue(38, 4, 1.42 if i not in ('victoire', 'jongle') else 1.55, 3000 if i not in ('victoire', 'jongle') else 2350))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(); g.set_default_timeout(1800000); g.on('pageerror', lambda e: print('ERREUR', e)); g.goto(f'http://localhost:{srv.server_port}/vignettes'); g.evaluate('async()=>{await document.fonts.ready;window.A=await Atelier.ouvrir()}')
    seuls = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    if not seuls: [os.remove(OUT + f) for f in os.listdir(OUT)]
    for i, o in travaux():
        if seuls and i not in seuls: continue
        u = g.evaluate('async o=>(await A.rendre(o)).toDataURL("image/png")', {**o, 'w': 640, 'h': 640, 'ph': 0, 'n': 16})
        im = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))); im.resize((240, 240), Image.LANCZOS).save(f'{OUT}{i}.webp', quality=86, method=6)
    print(len(os.listdir(OUT)), 'vignettes', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) // 1000, 'Ko'); b.close()
