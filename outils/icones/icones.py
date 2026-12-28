"""Refait les icônes de l'app : le drapeau de l'enseigne, sur fond turquoise pour ne pas confondre avec fit-app (public/icones),
et sur fond jaune pour la version d'essai (essai/icones).

python3 outils/icones/icones.py   (demande playwright et Chromium)
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

NUIT, BLANC, TURQUOISE, JAUNE = '#11283E', '#F4FBFA', '#3FD6CD', '#FFD21F'
CASES = [(-36, -40), (4, -40), (-16, -20), (24, -20), (-36, 0), (4, 0), (-16, 20), (24, 20)]
DRAPEAU = (
    f'<line x1="-43" y1="-45" x2="-43" y2="50" stroke="{NUIT}" stroke-width="4" stroke-linecap="round"/><g transform="skewY(-5)">'
    f'<rect x="-36" y="-40" width="80" height="80" fill="{NUIT}"/>'
    + ''.join(f'<rect x="{x}" y="{y}" width="20" height="20" fill="{BLANC}"/>' for x, y in CASES)
    + f'<rect x="-36" y="-40" width="80" height="80" fill="none" stroke="{BLANC}" stroke-width="3.5" stroke-linejoin="round"/>'
    f'<rect x="4" y="-20" width="20" height="20" fill="{JAUNE}" stroke="{TURQUOISE}" stroke-width="3.2"/>'
    f'<rect x="20" y="-4" width="8" height="8" fill="{TURQUOISE}" stroke="#0A1A2B" stroke-width="1.6"/></g>'
)


def svg(taille: int, echelle: float, fond: str) -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{taille}" height="{taille}" style="display:block">'
            f'<rect width="512" height="512" fill="{fond}"/><g transform="translate(256 261) scale({echelle})">{DRAPEAU}</g></svg>')


# l'icône « masque » est plus petite : le téléphone en coupe les bords
SORTIES = {'icone-180': (180, 3.2), 'icone-192': (192, 3.2), 'icone-512': (512, 3.2), 'icone-masque-512': (512, 2.6)}
racine = Path(__file__).resolve().parents[2]
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    for dossier, fond in ((racine / 'public' / 'icones', TURQUOISE), (racine / 'essai' / 'icones', JAUNE)):
        dossier.mkdir(exist_ok=True)
        for nom, (taille, echelle) in SORTIES.items():
            page.set_viewport_size({'width': taille, 'height': taille})
            page.set_content(f'<body style="margin:0">{svg(taille, echelle, fond)}')
            page.screenshot(path=dossier / f'{nom}.png')
