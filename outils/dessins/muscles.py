"""Fabrique les images du corps de face et de dos pour « Par muscle » (public/muscles-homme-face.webp, etc.),
et le contour de chaque muscle sur l'image, écrit dans src/corps-muscles.ts. Le corps est neutre : le muscle choisi se voit bien.
Usage : python3 outils/dessins/muscles.py          (demande Playwright, Chrome, numpy et opencv-python)"""
import asyncio, base64, functools, http.server, json, threading
import cv2, numpy as np
from playwright.async_api import async_playwright
import dessiner as D

RENDU, HAUTEUR = 1900, 900
# chaque famille de MUSCLES ou partie de PRECISIONS (src/donnees/exercices.ts), et ses régions sur le personnage
REGIONS = {'pectoraux': 'pec', 'epaule-avant': 'dav', 'epaule-cote': 'dla', 'epaule-arriere': 'dar', 'biceps': 'bic', 'triceps': 'tri', 'avantbras': 'avb', 'abdos': 'abd obl', 'trapezes': 'tra rho',
           'dorsaux': 'dor', 'lombaires': 'lom', 'fessiers': 'fes moy', 'cuisses': 'qua add', 'ischios': 'isc', 'mollets': 'mol'}
NEUTRE = {**D.COULEURS, 'peau': ('#eadfd6', '#cfc0b4'), 'muscle': ('#eadfd6', '#cfc0b4'), 'haut': ('#f4f7f8', '#d6e0e5'), 'bas': ('#dbe5ea', '#b9c9d2'), 'cheveux': ('#6b5a50', '#54463e'), 'chaussures': ('#f4f7f8', '#c3d2da')}
POSE = '''() => { for (const [id, lacet] of [['face', 0], ['derriere', 180]])
  MOUV[id] = {mu: [[], [], []], dur: 3000, vue: [lacet, .9, 7.6, 2, 0, .5], at(ph, B) {
    const P = Salle.pose(0, B, 0, {br: 0}), a = (B.La + B.Lf) / .55, d = id == 'face'
    P.t = 0; P.tp = 0; P.hd = 0
    P.hand = [1, 1].map(() => ({rel: [.150 * a, -.515 * a, .02 * a], pole: [1, .1, -.6], pal: d ? [0, 0, 1] : [-.5, 0, -1], curl: .15}))
    P.foot = [1, 1].map(() => ({x: .125, y: 0, z: 0, p: 0, yaw: 14, out: .25}))
    return P } } }'''
MASQUE = '''([regions, n]) => { S.B.muscles(regions, [], []); Fit3D.uni.uNu.value = 1; uPasse.value = 0; S.draw(0, n, n, 0, 1, true, 1); Fit3D.uni.uNu.value = 0; return S.r.domElement.toDataURL('image/png') }'''
lire = lambda u: cv2.imdecode(np.frombuffer(base64.b64decode(u.split(',')[1]), np.uint8), cv2.IMREAD_UNCHANGED)
boite = lambda m: (lambda y, x: (x.min(), x.max(), y.min(), y.max()))(*np.nonzero(m))

def contours(masque, brut, dedans):
    """Les formes du muscle, sans les miettes, en unités de l'image."""
    m = cv2.GaussianBlur(cv2.morphologyEx(masque.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 3) > .5
    formes = []
    for c in cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        q = np.array([dedans(p[0], brut) for p in c], np.float32)
        if cv2.contourArea(q) < 110: continue
        q = np.rint(cv2.approxPolyDP(q[:, None], 1.1, True)[:, 0]).astype(int)
        formes.append('M' + 'L'.join(f'{x} {y}' for x, y in q) + 'Z')
    return ''.join(formes)

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8140), functools.partial(D.Muet, directory=D.RACINE))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        g = await b.new_page()
        g.on('pageerror', lambda e: print('erreur', e))
        await g.goto('http://127.0.0.1:8140/outils/dessins/page.html')
        await g.evaluate('init()')
        await g.evaluate(POSE)
        sortie = {}
        for s, nom in (('h', 'homme'), ('f', 'femme')):
            sortie[nom] = {}
            for id, vue in (('face', 'face'), ('derriere', 'dos')):
                r = await g.evaluate('([a,b,c,d])=>{window.LACET=0;window.ZOOM=1;window.CACHE=[];window.VUE=null;return poser(a,b,c,d)}', [id, s, 0, RENDU])
                passes = [lire(u) for u in r]
                brut = boite(passes[0][:, :, 3] > 8)
                im = D.dessiner(passes, st=NEUTRE, sortie=1000, trait=2.2)
                x0, x1, y0, y1 = boite(im[:, :, 3] > 40)
                marge = 10
                im = im[y0 - marge:y1 + marge + 1, x0 - marge:x1 + marge + 1]
                h, l = im.shape[:2]
                e = HAUTEUR / h
                dedans = lambda q, k: [((q[0] - k[0]) / (k[1] - k[0]) * (x1 - x0) + marge) * e, ((q[1] - k[2]) / (k[3] - k[2]) * (y1 - y0) + marge) * e]
                taille = (round(l * e), HAUTEUR)
                cv2.imwrite(str(D.RACINE / f'public/muscles-{nom}-{vue}.webp'), cv2.resize(im, taille, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 84])
                formes = {}
                for cle, regions in REGIONS.items():
                    m = lire(await g.evaluate(MASQUE, [regions.split(), RENDU]))
                    d = contours((np.rint(m[:, :, 2].astype(np.float32) * 16 / 255) == 6) & (m[:, :, 3] > 8), brut, dedans)
                    if d: formes[cle] = d
                await g.evaluate('S.B.mk=null')
                sortie[nom][vue] = {'taille': taille, 'formes': formes}
        await b.close()
    t = lambda x: '\n'.join(f"    {v}: {{ taille: {json.dumps(y['taille'])}, formes: {{\n" + '\n'.join(f"      '{k}': '{d}'," for k, d in y['formes'].items()) + '\n    } },' for v, y in x.items())
    (D.RACINE / 'src/corps-muscles.ts').write_text("import type { Muscle, Precision } from './donnees/exercices'\n\n/** Fabriqué par outils/dessins/muscles.py : le corps de face et de dos, et le contour de chaque muscle qu’on y voit. */\ntype Vue = { taille: readonly [number, number]; formes: Partial<Record<Muscle | Precision, string>> }\nexport const CORPS_MUSCLES: Record<'homme' | 'femme', { face: Vue; dos: Vue }> = {\n" + '\n'.join(f'  {n}: {{\n{t(x)}\n  }},' for n, x in sortie.items()) + '\n}\n')

if __name__ == '__main__': asyncio.run(main())
