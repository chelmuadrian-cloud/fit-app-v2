"""Dessine les décors livrés avec l'app (public/3d/lieux) et la carte (public/carte).
   python3 rendre.py lieux [nom,nom] | carte [échelle] ; PASSAGES=24 par défaut. Il faut Playwright et Pillow."""
import base64, http.server, io, json, os, sys, threading, time
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); N = int(os.environ.get('PASSAGES', 24)); BRUT = os.environ.get('BRUT', '/tmp/brut'); os.makedirs(BRUT, exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p): return R + p.split('?')[0]
def ouvrir():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = sync_playwright().start().chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(7200000); g.on('pageerror', lambda e: print('ERREUR', e, flush=True)); g.goto(f'http://localhost:{srv.server_port}/outils/carte/monde.html'); g.evaluate('init()'); return g
image = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])))
VUE = {'az': 42, 'el': 36, 'd': 150, 'f': 9300, 'fb': 3600, 'cible': [17.2, -.2, 10.2], 'elf': 19.2, 'x0': -95, 'y0': -190, 'W': 3500, 'H': 4100}
if __name__ == '__main__':
    g = ouvrir(); t = time.time(); quoi = sys.argv[1]
    if quoi == 'lieux':
        L = g.evaluate('Atelier.LIEUX'); os.makedirs(R + '/public/3d/lieux', exist_ok=True)
        for nom in (sys.argv[2].split(',') if len(sys.argv) > 2 else L):
            o = L[nom]; v = dict(o['vue'])
            if o['neige']: v['cible'][1] += g.evaluate('a=>sol(...a)', [o['x'], o['z']])
            i = image(g.evaluate('a=>decor(...a)', [v['W'], v['H'], {**v, 'elf': o['elf'], 'yk': o['yk'], 'n': N}])).convert('RGB'); i.save(f'{BRUT}/lieu-{nom}.png'); i.save(f'{R}/public/3d/lieux/{nom}.webp', quality=80, method=6); print(nom, round(time.time() - t), 's', flush=True)
    if quoi == 'carte':
        # par bandes : une image de 3500 x 4090 d'un coup prend trop de mémoire
        k = float(sys.argv[2]) if len(sys.argv) > 2 else 1; q = lambda x: round(x * k); W, H = q(3500), q(4090); im = Image.new('RGB', (W, H)); B = 5; h = -(-H // B)
        for b in range(B):
            y = b * h; hh = min(h, H - y); o = {**VUE, 'f': VUE['f'] * k, 'fb': VUE['fb'] * k, 'W': q(3500), 'H': q(4100), 'x0': q(-95), 'y0': q(-190) + y, 'n': N}
            im.paste(image(g.evaluate('a=>decor(...a)', [W, hh, o])).convert('RGB'), (0, y)); im.save(f'{BRUT}/carte.png'); print('bande', b + 1, round(time.time() - t), 's', flush=True)
