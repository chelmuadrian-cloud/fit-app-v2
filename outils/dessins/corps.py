"""Fabrique public/corps-homme.webp et public/corps-femme.webp : le personnage vu de dos, pour la page Gênes,
et la place de chaque zone sur l'image, écrite dans src/corps.ts. Le dessin suit la même recette que les exercices.
Usage : python3 outils/dessins/corps.py          (demande Playwright, Chrome, numpy et opencv-python)"""
import asyncio, base64, functools, http.server, json, threading
import cv2, numpy as np
from playwright.async_api import async_playwright
import dessiner as D

RENDU, HAUTEUR = 1900, 900
POSE = '''() => {
  const {pose, MOUV: _} = {pose: Salle.pose}
  MOUV.dos = {mu: [[], [], []], dur: 3000, vue: [180, .9, 7.6, 2, 0, .5], at(ph, B) {
    const P = pose(0, B, 0, {br: 0}), a = (B.La + B.Lf) / .55
    P.t = 0; P.tp = 0; P.hd = 0
    P.hand = [1, 1].map(() => ({rel: [.235 * a, -.49 * a, .02 * a], pole: [1, .1, -.6], pal: [-.4, 0, -1], curl: .12}))
    P.foot = [1, 1].map(() => ({x: .15, y: 0, z: 0, p: 0, yaw: 14, out: .25}))
    return P } } }'''
POINTS = '''(n) => { const w = S.B.w, v = (p) => { const q = p.clone().project(S.c); return [(q.x + 1) / 2 * n, (1 - q.y) / 2 * n] }
  const os = (k) => S.B.b[Fit3D.bi[k]].position, r = {cou: v(os('neck')), torse: v(os('chest')), dos: v(os('spine')), bassin: v(os('pelvis'))}
  for (const [c, k] of [['g', 'L'], ['d', 'R']]) { r['epaule' + c] = v(w[k].sh); r['coude' + c] = v(w[k].el); r['main' + c] = v(w[k].hand); r['cuisse' + c] = v(os('thigh' + k)); r['genou' + c] = v(w[k].kneeP); r['pied' + c] = v(w[k].foot) }
  return r }'''

def zones(p):
    """La place de chaque zone, à partir des articulations."""
    m = lambda a, b, k: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    z = {'nuque': p['cou'], 'haut-dos': m(p['torse'], p['cou'], .5), 'bas-dos': m(p['torse'], p['bassin'], .62)}
    for c in 'gd':
        z |= {f'epaule-{c}': p['epaule' + c], f'coude-{c}': p['coude' + c], f'poignet-{c}': p['main' + c], f'hanche-{c}': m(p['bassin'], p['cuisse' + c], 1.55), f'cuisse-{c}': m(p['cuisse' + c], p['genou' + c], .52),
              f'genou-{c}': p['genou' + c], f'mollet-{c}': m(p['genou' + c], p['pied' + c], .42), f'cheville-{c}': m(p['genou' + c], p['pied' + c], 1.0)}
    return z

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8139), functools.partial(D.Muet, directory=D.RACINE))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        g = await b.new_page()
        g.on('pageerror', lambda e: print('erreur', e))
        await g.goto('http://127.0.0.1:8139/outils/dessins/page.html')
        await g.evaluate('init()')
        await g.evaluate(POSE)
        sortie = {}
        for s, nom in (('h', 'homme'), ('f', 'femme')):
            r = await g.evaluate('([a,b,c,d])=>{window.LACET=0;window.ZOOM=1;window.CACHE=[];window.VUE=null;return poser(a,b,c,d)}', ['dos', s, 0, RENDU])
            points = await g.evaluate(POINTS, RENDU)
            passes = [cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]), np.uint8), cv2.IMREAD_UNCHANGED) for u in r]
            boite = lambda m: (lambda y, x: (x.min(), x.max(), y.min(), y.max()))(*np.nonzero(m))
            brut = boite(passes[0][:, :, 3] > 8)
            im = D.dessiner(passes, sortie=1000, trait=2.4)
            x0, x1, y0, y1 = boite(im[:, :, 3] > 40)
            marge = 14
            im = im[y0 - marge:y1 + marge + 1, x0 - marge:x1 + marge + 1]
            h, l = im.shape[:2]
            place = lambda q: [round(((q[0] - brut[0]) / (brut[1] - brut[0]) * (x1 - x0) + marge) / l * 100, 1), round(((q[1] - brut[2]) / (brut[3] - brut[2]) * (y1 - y0) + marge) / h * 100, 1)]
            taille = (round(l * HAUTEUR / h), HAUTEUR)
            cv2.imwrite(str(D.RACINE / f'public/corps-{nom}.webp'), cv2.resize(im, taille, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])
            sortie[nom] = {'taille': taille, 'zones': {k: place(q) for k, q in zones(points).items()}}
        await b.close()
    lignes = [f"  {n}: {{\n    taille: {json.dumps(x['taille'])},\n    zones: {json.dumps(x['zones'])},\n  }}," for n, x in sortie.items()]
    (D.RACINE / 'src/corps.ts').write_text('/** Fabriqué par outils/dessins/corps.py : la taille de l’image du corps vu de dos, et la place de chaque zone en pour cent. */\nexport const CORPS = {\n' + '\n'.join(lignes) + '\n} as const\n')

if __name__ == '__main__': asyncio.run(main())
