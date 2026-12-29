"""La case de manga de « Soutenir l'app » : le kettlebell costaud, sa bulle et la signature au pinceau.

    python3 outils/dessins/merci.py

Écrit src/dessin-merci.ts. Dessin original, sans modèle : aucun personnage existant. Le mouvement (rebond, signature) est dans style.css.
"""
import math
import pathlib
import random

ENCRE, TURQUOISE, OMBRE, CLAIR, JAUNE, BLANC, ROSE, ROUGE = '#0b1f33', '#3fd6cd', '#1f9f9c', '#a9f3ee', '#ffd21f', '#fff', '#ff9fae', '#d63a4c'
L, H = 353, 262
CX, CY = 112, 140
SORTIE = pathlib.Path(__file__).resolve().parents[2] / 'src/dessin-merci.ts'

n = lambda x: f'{x:.1f}'.rstrip('0').rstrip('.')
trait = lambda e, c=ENCRE: f'fill="none" stroke="{c}" stroke-width="{e}" stroke-linecap="round" stroke-linejoin="round"'
bord = lambda c, e=5: f'fill="{c}" stroke="{ENCRE}" stroke-width="{e}" stroke-linejoin="round"'


# ---- la signature : une ligne au milieu, et une épaisseur qui varie comme au pinceau ----
def courbe(p, t):
    while len(p) > 1: p = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(p, p[1:])]
    return p[0]

def pinceau(segments, largeur, graine, pas=13):
    hasard, pts = random.Random(graine), []
    for k, s in enumerate(segments): pts += [courbe(s, i / pas) for i in range(pas + (k == len(segments) - 1))]
    gauche, droite, m = [], [], len(pts)
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(m - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        d, e = math.hypot(dx, dy) or 1, largeur(i / (m - 1)) / 2 * (1 + 0.05 * hasard.uniform(-1, 1))
        gauche.append((x - dy / d * e, y + dx / d * e))
        droite.append((x + dy / d * e, y - dx / d * e))
    milieu = f'M{n(segments[0][0][0])} {n(segments[0][0][1])}' + ''.join('C' + ' '.join(f'{n(x)} {n(y)}' for x, y in s[1:]) for s in segments)
    return 'M' + 'L'.join(f'{n(x)} {n(y)}' for x, y in gauche + droite[::-1]) + 'Z', milieu

DEPART = 900  # la signature commence quand le rebond est fini, en millisecondes
point = lambda t: 7 * math.sin(math.pi * t) + 1.6
SIGNATURE = [  # dans l'ordre où la main les fait, avec le moment et la durée de chacun, en secondes
    (pinceau([[(8, 82), (26, 70), (44, 34), (60, 8)]], lambda t: 1.6 + 5.4 * t, 2), 0, 0.16),
    (pinceau([[(59, 6), (62, 34), (66, 62), (74, 84)], [(74, 84), (76, 90), (82, 90), (88, 84)]], lambda t: 8.6 - 1.2 * t if t < 0.7 else 7.8 * (1 - t) / 0.3 + 0.8, 3), 0.16, 0.18),
    (pinceau([[(20, 60), (40, 50), (66, 50), (92, 56)]], lambda t: 1.4 + 5 * math.sin(math.pi * min(1, t * 1.1)) ** 0.8 if t < 0.9 else 1.4 + 3 * (1 - t), 4), 0.42, 0.14),
    (pinceau([[(97, 80), (99, 77), (103, 78), (102, 83)]], point, 5, 9), 0.6, 0.05),
    (pinceau([[(168, 22), (160, 2), (128, 8), (118, 42)], [(118, 42), (110, 72), (132, 92), (166, 72)]], lambda t: 2.2 + 7.4 * math.sin(math.pi * t) ** 0.9, 6), 0.72, 0.3),
    (pinceau([[(176, 78), (178, 75), (182, 76), (181, 81)]], point, 7, 9), 1.08, 0.05),
    (pinceau([[(196, 92), (140, 98), (70, 98), (22, 106)], [(22, 106), (8, 109), (18, 114), (60, 110)], [(60, 110), (110, 106), (160, 106), (214, 100)]], lambda t: 1.1 + 3.6 * math.sin(math.pi * t) ** 0.7, 8), 1.2, 0.36),
]

def signature():
    masques = traits = ''
    for k, ((forme, milieu), debut, duree) in enumerate(SIGNATURE):
        # le masque suit la ligne du milieu : l'encre apparaît dans le sens de l'écriture
        masques += f'<mask id="merci-m{k}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="250" height="140"><path d="{milieu}" pathLength="1" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="square" style="animation-delay:{round(DEPART + debut * 1000)}ms;animation-duration:{round(duree * 1000)}ms"/></mask>'
        traits += f'<path mask="url(#merci-m{k})" d="{forme}" stroke-width="{0 if k == 6 else 2.6}"/>'
    paraphe = SIGNATURE[6][0][0]
    return f'<g transform="translate({L - 152} {H - 87}) rotate(-6) scale(.6)" stroke-linejoin="round">{masques}<path d="{paraphe}" fill="#fff" stroke="#fff" stroke-width="10"/><g class="encre" fill="{ENCRE}" stroke="{ENCRE}">{traits}</g></g>'


# ---- le décor : la case, les traits de vitesse, la trame ----
def vitesse(combien=64, creux=(118, 84), loin=520):
    hasard, d = random.Random(3), ''
    for i in range(combien):
        a = 2 * math.pi * (i + hasard.uniform(-0.35, 0.35)) / combien
        e, k = hasard.uniform(0.006, 0.026), hasard.uniform(0.94, 1.32)
        bout = lambda b: f'{round(CX + math.cos(b) * loin)} {round(CY + math.sin(b) * loin)}'
        d += f'M{n(CX + math.cos(a) * creux[0] * k)} {n(CY + math.sin(a) * creux[1] * k)}L{bout(a - e)}L{bout(a + e)}Z'
    return d

def trame(x0, y0, nx, ny, pas):
    d = ''
    for j in range(ny):
        for i in range(nx):
            r = pas * 0.42 * (i / nx + j / ny - 0.55)
            x, y = x0 + i * pas + (j % 2) * pas / 2, y0 + j * pas * 0.87
            if r > 0.5 and not (x < 334 and y < 232): d += f'M{n(x - r)} {n(y)}a{n(r)} {n(r)} 0 1 0 {n(2 * r)} 0a{n(r)} {n(r)} 0 1 0 {n(-2 * r)} 0'
    return d

def etoile(x, y, r, c=JAUNE, e=4):
    k = r * 0.2
    contour = f' stroke="{ENCRE}" stroke-width="{e}" stroke-linejoin="round"' if e else ''
    return f'<path d="M{n(x)} {n(y - r)}Q{n(x + k)} {n(y - k)} {n(x + r)} {n(y)}Q{n(x + k)} {n(y + k)} {n(x)} {n(y + r)}Q{n(x - k)} {n(y + k)} {n(x - r)} {n(y)}Q{n(x - k)} {n(y - k)} {n(x)} {n(y - r)}Z" fill="{c}"{contour}/>'


# ---- la mascotte, dans un carré de 200 environ ----
membre = lambda d, e=20: f'<path d="{d}" {trait(e + 10)}/><path d="{d}" {trait(e, TURQUOISE)}/>'

def poing(x, y, a, s):
    # fermé, le pouce couché devant : aucun doigt ne dépasse, et il ne faut pas que ça change
    return f'<g transform="translate({x} {y}) rotate({a}) scale({s} 1)" stroke="{ENCRE}" stroke-linecap="round" stroke-linejoin="round"><path d="M-16-4C-17-13-10-16-5-14.5C-1-18 6-17 8-13.5C14-14 18-9 17-2C17 9 10 15 0 15C-10 15-16 8-16-4Z" fill="#fff" stroke-width="5"/><path d="M-5-14V-6M5-14V-6" stroke-width="3.5"/><path d="M-15 1C-8-3 4-3 9 0C12 3 9 7 5 7H-4" fill="#fff" stroke-width="4"/></g>'

def chaussure(x, y, s):
    return f'<g transform="translate({x} {y}) scale({s} 1)"><path d="M-12-9C-12-16 8-17 11-8C24-7 28 2 26 9H-13C-15 3-14-4-12-9Z" {bord(JAUNE)}/><path d="M-13 9H26" stroke="#fff" stroke-width="3.5"/><path d="M-14 11.5H27" {trait(5)}/></g>'

def oeil(x, y, regard=0):
    return (f'<ellipse cx="{x}" cy="{y}" rx="15" ry="20" fill="{ENCRE}"/><ellipse cx="{x + regard}" cy="{y + 5}" rx="11" ry="12" fill="#1c5f86"/><path d="M{x - 10} {y + 9}a10.5 9 0 0 0 20 0c-3 3-17 3-20 0Z" fill="{CLAIR}"/>'
            f'<ellipse cx="{x - 5}" cy="{y - 8}" rx="6" ry="7.5" fill="#fff" transform="rotate(14 {x - 5} {y - 8})"/><circle cx="{x + 6}" cy="{y + 4}" r="3" fill="#fff"/>{etoile(x + 1, y + 10, 4.2, BLANC, 0)}'
            f'<path d="M{x - 17} {y - 12}C{x - 10} {y - 25} {x + 10} {y - 25} {x + 17} {y - 12}" {trait(5.5)}/>')

joue = lambda x, y: f'<ellipse cx="{x}" cy="{y}" rx="13" ry="8" fill="{ROSE}"/><path d="M{x - 6} {y + 4}l4-8M{x} {y + 4}l4-8M{x + 6} {y + 4}l3-6" {trait(2.2, ROUGE)}/>'

def corps():
    poignee = 'M56 100C62 84 46 66 46 50C46 34 58 28 74 28H126C142 28 154 34 154 50C154 66 138 84 144 100'
    boule = 'M100 70C145 70 172 100 172 138C172 170 152 196 132 200H68C48 196 28 170 28 138C28 100 55 70 100 70Z'
    grain = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in [(150, 120, 2.6), (142, 134, 3), (154, 136, 3), (144, 150, 3.4), (120, 160, 2.4), (132, 164, 3.2), (104, 170, 2.2), (116, 176, 3), (98, 184, 2.6)])
    return (f'<path d="{poignee}" {trait(37)}/><path d="{poignee}" {trait(25, TURQUOISE)}/><path d="M43 58C40 42 48 26 68 23M96 22H112" {trait(5, BLANC)} opacity=".9"/><path d="M160 52C160 66 148 82 150 94" {trait(6, OMBRE)}/>'
            f'<clipPath id="merci-boule"><path d="{boule}"/></clipPath><path d="{boule}" fill="{TURQUOISE}"/>'
            f'<g clip-path="url(#merci-boule)"><g fill="{OMBRE}"><path d="M180 90C176 150 150 186 84 206H190Z"/>{grain}</g><path d="M20 98C60 80 140 80 180 98L180 121C140 103 60 103 20 121Z" {bord(BLANC)}/></g>'
            f'<path d="{boule}" {trait(7)}/>'
            # le damier du drapeau, sur le bandeau
            f'<g transform="translate(100 98)"><path d="M-14-9h9v8h-9zM-5-1h9v8h-9zM4-9h9v8H4z" fill="{ENCRE}"/><path d="M-5-9h9v8h-9z" fill="{JAUNE}"/><path d="M-14-9h27v16h-27z" fill="none" stroke="{ENCRE}" stroke-width="2"/></g>')

def mascotte():
    noeud = f'<g transform="translate(168 106)"><path d="M0 0C16-14 30-6 46-20C44-6 34 4 22 6C12 8 6 6 0 0Z" {bord(BLANC)}/><path d="M0 2C16 6 26 20 44 18C34 30 16 28 6 18Z" {bord(BLANC)}/><circle cx="1" cy="1" r="7" {bord(BLANC)}/></g>'
    return (membre('M76 196V212', 17) + membre('M126 196V212', 17) + chaussure(70, 222, -1) + chaussure(130, 222, 1) + noeud
            + membre('M40 138C14 146 4 130 12 106') + membre('M160 138C186 146 196 130 188 106') + f'<path d="M17 130C19 120 28 117 34 123M183 130C181 120 172 117 166 123" {trait(4.5)}/>'
            + poing(16, 95, 10, 1) + poing(184, 95, -10, -1) + corps() + oeil(72, 142) + oeil(128, 142, -1) + f'<path d="M50 114L86 122M150 114L114 122" {trait(7)}/>' + joue(48, 166) + joue(152, 166)
            + f'<path d="M80 166C90 176 112 176 122 163C124 176 114 184 102 184C90 184 82 178 80 166Z" {bord(BLANC)}/><path d="M84 173H119" stroke="{ENCRE}" stroke-width="2.5"/>')


def case():
    cadre = f'M5 12L{L - 9} 4L{L - 4} {H - 14}L10 {H - 5}Z'
    return (f'<defs><clipPath id="merci-cadre"><path d="{cadre}"/></clipPath><radialGradient id="merci-halo" gradientUnits="userSpaceOnUse" cx="{CX}" cy="{CY}" r="190"><stop offset=".25" stop-color="#fff6c9"/><stop offset=".75" stop-color="#fff"/></radialGradient></defs>'
            f'<path d="M10 18L{L - 3} 10L{L + 1} {H - 7}L16 {H + 2}Z" fill="{TURQUOISE}"/>'
            f'<g clip-path="url(#merci-cadre)"><path d="M0 0H{L}V{H}H0Z" fill="url(#merci-halo)"/><path d="{vitesse()}" fill="{ENCRE}"/><path d="{trame(L - 120, H - 92, 13, 12, 9.6)}" fill="{TURQUOISE}"/><path d="M196 176C222 158 300 156 330 172C346 182 346 222 326 236C300 248 226 250 204 238C184 226 182 190 196 176Z" fill="#fff"/></g>'
            f'<path d="{cadre}" fill="none" stroke="{ENCRE}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M206 60C206 30 242 20 276 20C314 20 344 34 344 66C344 98 314 110 278 110C262 110 250 108 240 104C230 116 216 122 200 122C210 114 216 104 216 92C209 84 206 74 206 60Z" {bord(BLANC, 5.5)}/>'
            f'<g class="bulle-merci" transform="rotate(-3 276 66)" fill="{ENCRE}" text-anchor="middle"><text x="276" y="58" font-size="33" font-weight="900" letter-spacing="-1.2">Merci</text><text x="276" y="80" font-size="14.5" font-weight="750">d’utiliser</text><text x="276" y="98" font-size="17" font-weight="850">Fit App !</text></g>'
            f'<ellipse cx="{CX}" cy="{H - 20}" rx="62" ry="8" fill="{ENCRE}" opacity=".28"/><g transform="translate({CX - 94} 25) scale(.94)"><g class="mascotte">{mascotte()}</g></g>'
            + etoile(28, 40, 13) + etoile(236, 148, 11) + etoile(262, 136, 6, e=3) + signature())


if __name__ == '__main__':
    svg = case()
    SORTIE.write_text(f"/** Fabriqué par outils/dessins/merci.py : la case de manga de « Soutenir l’app », sans son <svg>. */\nexport const TAILLE_MERCI = '0 0 {L + 2} {H + 4}'\nexport const MERCI = '{svg}'\n")
    print(f'{SORTIE.name} : {len(svg)} signes')
