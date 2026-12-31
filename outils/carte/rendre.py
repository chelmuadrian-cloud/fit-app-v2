"""Dessine les décors livrés avec l'app (public/3d/lieux) et la carte (public/carte).
   python3 rendre.py lieux [nom,nom] | depart | carte | machines | assembler | avion ; PASSAGES=24 par défaut. Il faut Playwright et Pillow.
   « carte » compile le décor de Fribourg. « machines » puis « assembler » préparent la planche des appareils et src/amis/planche.json."""
import base64, http.server, io, json, math, os, subprocess, sys, threading, time
from PIL import Image
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); N = int(os.environ.get('PASSAGES', 24)); BRUT = os.environ.get('BRUT', '/tmp/brut'); os.makedirs(BRUT, exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p): return R + p.split('?')[0]
def ouvrir(monde=True, dessin2d=False):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = sync_playwright().start().chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=[] if dessin2d else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.set_default_timeout(7200000); g.on('pageerror', lambda e: print('ERREUR', e, flush=True)); g.goto(f'http://localhost:{srv.server_port}/outils/carte/monde.html'); monde and g.evaluate('init()'); return g
image = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])))
VUE = {'az': 42, 'el': 36, 'd': 150, 'f': 9300, 'fb': 3600, 'cible': [17.2, -.2, 10.2], 'elf': 19.2, 'x0': -95, 'y0': -190, 'W': 3500, 'H': 4100}
def places():
    """Les machines, telles que l'app les place (src/amis/carte.ts)."""
    js = "import('vite').then(async v => { const r = await v.build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'src/amis/carte.ts', name: 'Carte', formats: ['iife'] } } }); process.stdout.write([r].flat()[0].output[0].code) })"
    return subprocess.run(['node', '-e', js], cwd=R, capture_output=True, text=True, check=True).stdout
def assembler():
    """La planche des appareils reste indépendante du décor."""
    S = R + '/public/3d/'
    # chaque machine est coupée au plus juste, puis rangée sur une seule planche ; les mesures sont en points de la carte
    pieces = [(i, Image.open(f'{BRUT}/machine-{i}.png').convert('RGBA'), r[:2], 2) for i, r in json.load(open(f'{BRUT}/machines.json'))]
    g = Image.open(f'{BRUT}/carte-devant.png').convert('RGBA'); pieces.append(('guirlandes', g.resize((1425, 1275), Image.LANCZOS), [1250, 1850], 1.5))
    # les ombres presque invisibles ne servent qu'à alourdir
    for _, p, _, _ in pieces: p.putalpha(p.getchannel('A').point(lambda v: 0 if v < 9 else v))
    plan, L, x, y, h = {}, 1500, 0, 0, 0; planche = Image.new('RGBA', (L, 3000))
    for i, p, (cx, cy), k in sorted(pieces, key=lambda a: -a[1].getchannel('A').getbbox()[3] + a[1].getchannel('A').getbbox()[1]):
        a, b, c, d = p.getchannel('A').getbbox(); q = p.crop((a, b, c, d))
        if x + q.width > L: x, y, h = 0, y + h + 4, 0
        planche.paste(q, (x, y)); plan[i] = [x, y, q.width, q.height, round(cx + a / k, 2), round(cy + b / k, 2), round(q.width / k, 2), round(q.height / k, 2)]; x += q.width + 4; h = max(h, q.height)
    planche.crop((0, 0, L, y + h)).save(S + 'machines.webp', quality=82, method=6); print('planche', L, y + h)
    open(R + '/src/amis/planche.json', 'w').write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(plan.items())) + '\n}\n')
if __name__ == '__main__':
    quoi = sys.argv[1]
    if quoi == 'assembler': assembler(); sys.exit()
    if quoi == 'carte':
        g = ouvrir(False, dessin2d=True)
        g.add_script_tag(path=R + '/outils/carte/fribourg/plan.js')
        for nom, contenu in g.evaluate('fribourg()').items():
            with open(f'{R}/public/{nom}.webp', 'wb') as sortie:
                sortie.write(base64.b64decode(contenu))
        sys.exit()
    g = ouvrir(quoi in ('machines', 'lieux')); t = time.time()
    if quoi == 'avion':
        image(g.evaluate('avionImage()')).save(R + '/public/3d/avion.webp', quality=88, method=6); sys.exit()
    if quoi == 'machines':
        g.evaluate(places() + ';window.Carte = Carte')
        l = g.evaluate('Carte.MACHINES.map(q => [q.id, Carte.rectDe(q), Carte.devant(q)])')
        for i, r, z in l:
            u = g.evaluate("async i => { const q = Carte.MACHINES.find(q => q.id === i), A = await Atelier.ouvrir(); return (await A.place({ ...q, vide: true, rect: Carte.rectDe(q), k: 2, n: 24 })).toDataURL() }", i); image(u).save(f'{BRUT}/machine-{i}.png'); print(i, flush=True)
        json.dump([[i, r] for i, r, z in sorted(l, key=lambda a: a[2])], open(f'{BRUT}/machines.json', 'w'))
        image(g.evaluate('a=>decor(...a)', [1900, 1700, {**VUE, 'f': VUE['f'] * 2, 'fb': VUE['fb'] * 2, 'W': 7000, 'H': 8200, 'x0': -190 + 2500, 'y0': -380 + 3700, 'n': N, 'couche': 'devant'}])).save(f'{BRUT}/carte-devant.png'); print('devant', round(time.time() - t), 's', flush=True)
    if quoi == 'depart':
        # La photo d'accueil est composée avec le même décor que les portraits,
        # et deux personnages de l'atelier, à leurs places sur la terrasse.
        L = g.evaluate('Atelier.LIEUX.salle'); v = L['vue']; w, h = v['W'], v['H']
        fond = Image.open(R + '/public/3d/lieux/salle.webp').convert('RGBA')
        a = math.radians(v['az'])
        for k, geste, ecart, tenue in [
            ('f', 'droit', -.62, dict(cheveux='queue', haut='debardeur', chaut='turquoise', bas='legging', cbas='noir')),
            ('h', 'croises', .62, dict(cheveux='court', haut='tshirt', chaut='noir', bas='short', cbas='noir')),
        ]:
            look = dict(perso=k, peau=3, teinte='chatain', pieds='blanches', cpieds='blanc', acc=[], **tenue)
            o = dict(look=look, id=geste, ph=0, w=w, h=h, n=max(8,N), vue=v, x=L['x']+ecart*math.cos(a), y=L['y'], z=L['z']-ecart*math.sin(a), r=v['az']-15)
            fond.alpha_composite(image(g.evaluate('async o=>(await (await Atelier.ouvrir()).rendre(o)).toDataURL()', o)).convert('RGBA'))
        fond.convert('RGB').save(R + '/public/3d/lieux/depart.webp', quality=82, method=6)
        print('depart', round(time.time() - t), 's', flush=True); sys.exit()
    if quoi == 'lieux':
        # À hauteur des personnages, une carte d'ombres de 4096 suffit.
        # Les lumières fixes de la ville n'ont pas besoin de recalculer leur ombre à chaque passage.
        g.evaluate("()=>{HS.traverse(o=>{if(o.isDirectionalLight&&o.castShadow)o.shadow.mapSize.set(4096,4096)});FB.traverse(o=>{if(o.isDirectionalLight&&o.castShadow){o.shadow.autoUpdate=false;o.shadow.needsUpdate=true}})}")
        L = g.evaluate('Atelier.LIEUX'); os.makedirs(R + '/public/3d/lieux', exist_ok=True)
        for nom in (sys.argv[2].split(',') if len(sys.argv) > 2 else L):
            # La terrasse de Fribourg est le fond de référence, aussi utilisé par « depart ».
            if nom == 'salle':
                print('salle : illustration conservée')
                continue
            o = L[nom]; v = dict(o['vue'])
            if o['neige']: v['cible'][1] += g.evaluate('a=>sol(...a)', [o['x'], o['z']])
            i = image(g.evaluate('a=>decor(...a)', [v['W'], v['H'], {**v, 'elf': o['elf'], 'yk': o['yk'], 'n': N}])).convert('RGB'); i.save(f'{BRUT}/lieu-{nom}.png'); i.save(f'{R}/public/3d/lieux/{nom}.webp', quality=80, method=6); print(nom, round(time.time() - t), 's', flush=True)
