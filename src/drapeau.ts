/**
 * Le logo « Outils numériques » : le drapeau à damier, sur fond sombre. Les mêmes mesures que outils/3d/drapeau.svg et outils/icones/icones.py.
 * Son centre est à 0,0 ; il va d'environ −45 à 45. Fixe dans un titre, il peut onduler à l'ouverture de l'app.
 */
export const CLAIR = '#f4fbfa', TURQUOISE = '#3fd6cd', JAUNE = '#ffd21f', NUIT = '#0b1f33'
/** Les cases claires, [colonne, rang]. Les autres laissent voir le fond. */
export const CLAIRES: [number, number][] = [[0, 0], [2, 0], [1, 1], [3, 1], [0, 2], [2, 2], [1, 3], [3, 3]]
const PENTE = Math.tan((5 * Math.PI) / 180)

/** Le drapeau immobile, en SVG : dans la page d'ouverture (index.html), et à côté du nom. */
const pt = (x: number, y: number) => `${x} ${+(y - x * PENTE).toFixed(2)}`
const carre = (x: number, y: number, c: number) => `M${pt(x, y)}L${pt(x + c, y)}L${pt(x + c, y + c)}L${pt(x, y + c)}Z`
export const DRAPEAU = {
  mat: 'M-43 -45V50',
  cases: CLAIRES.map(([q, r]) => carre(-36 + q * 20, -40 + r * 20, 20)).join(''),
  bord: carre(-36, -40, 80), jaune: carre(4, -20, 20), petit: carre(20, -4, 8),
}

/** ampleur, phase : le vent. onde : la lumière qui traverse les cases, de 0 à 1. brille : la case jaune, de 0 à 1. Immobile sans rien. */
export type Vent = { ampleur?: number; phase?: number; onde?: number; brille?: number }
export function peindreDrapeau(g: CanvasRenderingContext2D, { ampleur = 0, phase = 0, onde = 0, brille = 0 }: Vent = {}) {
  // plus on s'éloigne du mât, plus le tissu bouge
  const creux = (x: number) => (6.6 * (x + 36)) / 80 - phase
  const point = (x: number, y: number): [number, number] => [x, y - x * PENTE + ((ampleur * (x + 36)) / 80) * Math.sin(creux(x))]
  const toile = (x0: number, y0: number, x1: number, y1: number) => {
    const p = new Path2D(), n = ampleur ? 6 : 1
    for (let i = 0; i <= n; i++) p[i ? 'lineTo' : 'moveTo'](...point(x0 + ((x1 - x0) * i) / n, y0))
    for (let i = n; i >= 0; i--) p.lineTo(...point(x0 + ((x1 - x0) * i) / n, y1))
    p.closePath()
    return p
  }
  g.lineJoin = g.lineCap = 'round'
  g.strokeStyle = CLAIR
  g.lineWidth = 4
  g.stroke(new Path2D(DRAPEAU.mat))
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const x = -36 + q * 20, y = -40 + r * 20
    if (CLAIRES.some(([a, b]) => a === q && b === r)) {
      // le pli met une ombre légère
      const o = Math.max(0, Math.min(1, -ampleur * Math.cos(creux(x + 10)) * 0.055))
      g.fillStyle = `rgb(${244 - 90 * o} ${251 - 62 * o} ${250 - 48 * o})`
      g.fill(toile(x, y, x + 20, y + 20))
    } else if (onde > 0 && onde < 1) {
      g.globalAlpha = 0.95 * Math.exp(-((q + r * 0.55 - (onde * 8.4 - 1.6)) ** 2) / 0.75)
      g.fillStyle = TURQUOISE
      g.fill(toile(x, y, x + 20, y + 20))
      g.globalAlpha = 1
    }
  }
  g.lineWidth = 3.5
  g.stroke(toile(-36, -40, 44, 40))
  if (brille > 0) {
    const [x, y] = point(14, -10), halo = g.createRadialGradient(x, y, 0, x, y, 34)
    halo.addColorStop(0, `rgb(255 233 138 / ${0.95 * brille})`)
    halo.addColorStop(1, 'rgb(255 210 31 / 0)')
    g.fillStyle = halo
    g.fillRect(x - 34, y - 34, 68, 68)
  }
  const c = 10 * (1 + 0.42 * brille), jaune = toile(14 - c, -10 - c, 14 + c, -10 + c), petit = toile(20, -4, 28, 4)
  g.fillStyle = JAUNE
  g.fill(jaune)
  g.strokeStyle = TURQUOISE
  g.lineWidth = 3.2
  g.stroke(jaune)
  g.fillStyle = TURQUOISE
  g.fill(petit)
  g.strokeStyle = '#0a1a2b'
  g.lineWidth = 1.6
  g.stroke(petit)
}
