"""Dessine les décors livrés avec l'app (public/3d/lieux) et la carte (public/carte).
   python3 rendre.py lieux [nom,nom] | carte | machines | assembler ; PASSAGES=24 par défaut. Il faut Playwright et Pillow.
   La carte : « carte » dessine les 20 morceaux (une heure), « machines » les machines vides, « assembler » écrit les images de l'app."""
import base64, http.server, io, os, subprocess, sys, threading, time
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); N = int(os.environ.get('PASSAGES', 24)); BRUT = os.environ.get('BRUT', '/tmp/brut'); os.makedirs(BRUT, exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p): return R + p.split('?')[0]
def ouvrir(monde=True):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = sync_playwright().start().chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(7200000); g.on('pageerror', lambda e: print('ERREUR', e, flush=True)); g.goto(f'http://localhost:{srv.server_port}/outils/carte/monde.html'); monde and g.evaluate('init()'); return g
image = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])))
VUE = {'az': 42, 'el': 36, 'd': 150, 'f': 9300, 'fb': 3600, 'cible': [17.2, -.2, 10.2], 'elf': 19.2, 'x0': -95, 'y0': -190, 'W': 3500, 'H': 4100}
def places():
    """Les machines, telles que l'app les place (src/amis/carte.ts)."""
    js = "import('vite').then(async v => { const r = await v.build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'src/amis/carte.ts', name: 'Carte', formats: ['iife'] } } }); process.stdout.write([r].flat()[0].output[0].code) })"
    return subprocess.run(['node', '-e', js], cwd=R, capture_output=True, text=True, check=True).stdout
def assembler():
    S = R + '/public/carte/'; os.makedirs(S, exist_ok=True); im = Image.new('RGB', (7000, 8180))
    for y in range(5):
        for x in range(4): im.paste(Image.open(f'{BRUT}/carte-{x}-{y}.png'), (x * 1750, y * 1636))
    im.resize((2400, 2804), Image.LANCZOS).save(S + 'carte.webp', quality=76, method=6)
    for y in range(10):
        for x in range(8): im.crop((x * 875, y * 818, x * 875 + 875, y * 818 + 818)).save(f'{S}{x}-{y}.webp', quality=74, method=6)
    Image.open(f'{BRUT}/carte-devant.png').save(S + 'guirlandes.webp', quality=80, method=6)
    print(sum(os.path.getsize(S + f) for f in os.listdir(S)) // 1024, 'Ko')
if __name__ == '__main__':
    quoi = sys.argv[1]
    if quoi == 'assembler': assembler(); sys.exit()
    g = ouvrir(quoi != 'machines'); t = time.time()
    if quoi == 'machines':
        g.evaluate(places() + ';window.Carte = Carte')
        for i in g.evaluate('Carte.MACHINES.map(q => q.id)'):
            u = g.evaluate("async i => { const q = Carte.MACHINES.find(q => q.id === i), A = await Atelier.ouvrir(); return (await A.place({ ...q, vide: true, rect: Carte.rectDe(q), k: 2, n: 24 })).toDataURL() }", i); image(u).save(f'{R}/public/carte/{i}.webp', quality=82, method=6); print(i, flush=True)
    if quoi == 'lieux':
        L = g.evaluate('Atelier.LIEUX'); os.makedirs(R + '/public/3d/lieux', exist_ok=True)
        for nom in (sys.argv[2].split(',') if len(sys.argv) > 2 else L):
            o = L[nom]; v = dict(o['vue'])
            if o['neige']: v['cible'][1] += g.evaluate('a=>sol(...a)', [o['x'], o['z']])
            i = image(g.evaluate('a=>decor(...a)', [v['W'], v['H'], {**v, 'elf': o['elf'], 'yk': o['yk'], 'n': N}])).convert('RGB'); i.save(f'{BRUT}/lieu-{nom}.png'); i.save(f'{R}/public/3d/lieux/{nom}.webp', quality=80, method=6); print(nom, round(time.time() - t), 's', flush=True)
    if quoi == 'carte':
        # deux fois plus fin que la carte de 3500 x 4090, par morceaux de 1750 x 1636 : refaire un morceau suffit d'effacer son image
        # ENVERS=1 : un deuxième rendu part de la fin, pour aller deux fois plus vite
        for y, x in sorted(((y, x) for y in range(5) for x in range(4)), reverse=bool(os.environ.get('ENVERS'))):
            f = f'{BRUT}/carte-{x}-{y}.png'
            if os.path.exists(f): continue
            o = {**VUE, 'f': VUE['f'] * 2, 'fb': VUE['fb'] * 2, 'W': 7000, 'H': 8200, 'x0': -190 + x * 1750, 'y0': -380 + y * 1636, 'n': N, 'couche': 'decor'}
            image(g.evaluate('a=>decor(...a)', [1750, 1636, o])).convert('RGB').save(f); print(x, y, round(time.time() - t), 's', flush=True)
        image(g.evaluate('a=>decor(...a)', [1900, 1700, {**VUE, 'f': VUE['f'] * 2, 'fb': VUE['fb'] * 2, 'W': 7000, 'H': 8200, 'x0': -190 + 2500, 'y0': -380 + 3700, 'n': N, 'couche': 'devant'}])).save(f'{BRUT}/carte-devant.png'); print('devant', round(time.time() - t), 's', flush=True)
