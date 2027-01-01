/**
 * L'ouverture de l'app : le drapeau ondule, la lumière passe de case en case, la case jaune brille, « Fit App » arrive,
 * puis l'écran devient un damier qui s'efface en diagonale sur l'accueil. Un toucher permet de passer l’animation.
 * La page (index.html) montre le drapeau immobile avant même que l'app soit chargée ; l'animation repart exactement de là.
 */
import { peindreDrapeau, NUIT } from './drapeau'
import { NOM, PREFIXE } from './identite'

export const DUREE = 1700
export const RAPIDE = 450
/** Le nom est en place : l'accueil n'apparaît pas avant d'être prêt. */
export const DAMIER = DUREE - 380
export const LOGO_FIXE = 1240
/** Points d'écran par unité du drapeau, au départ : la taille qu'il a sur l'écran d'ouverture d'Android. */
export const TAILLE = 1.6
const DEJA = `${PREFIXE}ouverte`
const VUE = `${PREFIXE}animation-vue`

/** anime : une vraie ouverture. fixe : le téléphone demande moins d'animations. non : on y revient, ou la page se recharge. */
export const commentOuvrir = (x: { deja: boolean; recharge: boolean; calme: boolean }): 'anime' | 'fixe' | 'non' => (x.deja || x.recharge ? 'non' : x.calme ? 'fixe' : 'anime')

const cl = (x: number) => Math.max(0, Math.min(1, x))
const doux = (x: number) => { const y = cl(x); return y * y * (3 - 2 * y) }
const bosse = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x))
const entre = (a: number, b: number, x: number) => a + (b - a) * x

/** Où en est chaque mouvement, à un instant donné. Au début, tout est immobile. */
export const moment = (t: number) => ({
  vent: { ampleur: 7.5 * bosse(t / 1150), phase: t / 105, onde: doux(t / 1000), brille: bosse((t - 640) / 560) },
  /** 0 : le drapeau seul au centre. 1 : le drapeau, puis le nom. */
  nom: doux((t - 760) / 480), lettres: doux((t - 920) / 320),
  /** 0 : l'écran est plein. 1 : l'accueil est découvert. */
  damier: cl((t - DAMIER) / (DUREE - DAMIER)),
})

let finir = () => {}
/** Se règle quand l'accueil est découvert : rien ne s'ouvre par-dessus l'animation. */
export const ouvertureFinie = new Promise<void>((ok) => { finir = ok })
/** Le portrait peut se calculer pendant que le logo est immobile, ou dès que l’ouverture est passée. */
let lancerPortrait = () => {}
export const placeAuPortrait = new Promise<void>((ok) => { lancerPortrait = ok })
void ouvertureFinie.then(lancerPortrait)
let accueilPret = false, couper = () => {}
/** L'app a lu ses données. Une séance est en cours : pas d'animation, on y va. */
export function direPret(seance: boolean) {
  accueilPret = true
  if (seance) couper()
}

export function ouvrirApp() {
  const voile = document.getElementById('ouverture')
  const partir = () => { voile?.remove(); finir() }
  if (!voile) return partir()
  let deja = false, vue = false
  // sans stockage de session, l'animation se joue : sans gravité
  try { deja = !!sessionStorage.getItem(DEJA); sessionStorage.setItem(DEJA, '1') } catch { /* sans gravité */ }
  const recharge = ['reload', 'back_forward'].includes((performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? '')
  const comment = commentOuvrir({ deja, recharge, calme: matchMedia('(prefers-reduced-motion: reduce)').matches })
  if (comment === 'non') return partir()
  try { vue = !!localStorage.getItem(VUE); localStorage.setItem(VUE, '1') } catch { /* stockage facultatif */ }

  let id = 0, fini = false
  couper = () => { if (fini) return; fini = true; cancelAnimationFrame(id); partir() }
  // un toucher la passe. Le voile, invisible, reste sous le doigt jusqu'à ce qu'il se lève : rien ne se touche dessous.
  voile.addEventListener('pointerdown', () => {
    if (fini || !accueilPret) return
    fini = true
    cancelAnimationFrame(id)
    voile.classList.add('part')
    finir()
    for (const e of ['pointerup', 'pointercancel']) voile.addEventListener(e, () => setTimeout(partir, 160))
  })
  if (comment === 'fixe' || vue) {
    // Au retour, garder brièvement le drapeau immobile. Aucun canvas ni dessin à relancer.
    const fin = performance.now() + (comment === 'fixe' ? 0 : RAPIDE)
    const voir = () => (accueilPret && performance.now() >= fin ? couper() : (id = requestAnimationFrame(voir)))
    return voir()
  }
  const toile = document.createElement('canvas'), g = toile.getContext('2d')
  if (!g) return couper()
  const dpr = Math.min(2, devicePixelRatio || 1)
  let l = 0, h = 0, dy = 0, fixe = false
  const mesurer = () => { fixe = false; l = voile.clientWidth; h = voile.clientHeight; dy = decalage(h); toile.width = l * dpr; toile.height = h * dpr }
  mesurer()
  addEventListener('resize', mesurer)
  void ouvertureFinie.then(() => removeEventListener('resize', mesurer))
  void document.fonts?.load('700 46px "Inter"').catch(() => {})
  let depart = 0, dernier = -Infinity
  const image = (m: number) => {
    depart ||= m
    // pas encore prête : on reste sur le nom, le damier attend
    if (!accueilPret && m - depart > DAMIER - 1) depart = m - DAMIER + 1
    const t = m - depart
    if (t >= DUREE) return couper()
    // Aucun dessin répété pendant la pause du logo.
    if (t >= DAMIER || (!fixe && (t >= LOGO_FIXE || t - dernier >= 1000 / 30))) {
      peindre(g, l, h, dpr, t, dy)
      dernier = t
    }
    if (!fixe && t >= LOGO_FIXE) { fixe = true; lancerPortrait() }
    if (!toile.isConnected) { voile.replaceChildren(toile); voile.classList.add('peinte') }
    id = requestAnimationFrame(image)
  }
  id = requestAnimationFrame(image)
}

/** Android centre son drapeau sur l'écran entier, la page commence sous la barre d'état : on remonte de la moitié. Le même calcul est dans index.html. */
const decalage = (h: number) => (matchMedia('(display-mode: standalone)').matches && /Android/.test(navigator.userAgent) ? -Math.max(0, Math.min(40, (screen.height - h) / 2)) : 0)

function peindre(g: CanvasRenderingContext2D, l: number, h: number, dpr: number, t: number, dy: number) {
  const x = moment(t), cx = l / 2, cy = h / 2 + dy
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, l, h)
  if (t < DAMIER) { g.fillStyle = NUIT; g.fillRect(0, 0, l, h) }
  else {
    const c = Math.max(l / 6, h / 13), Q = Math.ceil(l / c), R = Math.ceil(h / c), clair = doux(x.damier / 0.18)
    for (let r = 0; r < R; r++) for (let q = 0; q < Q; q++) {
      const pair = (q + r) % 2, z = 1 - doux((x.damier - ((q + r) / (Q + R) + pair * 0.08) * 0.62) / 0.34), k = (c + 0.8) * z
      if (z <= 0) continue
      g.fillStyle = pair ? NUIT : `rgb(${entre(11, 24, clair)} ${entre(31, 58, clair)} ${entre(51, 86, clair)})`
      g.beginPath()
      g.roundRect(q * c + (c - k) / 2, r * c + (c - k) / 2, k, k, k * 0.28 * (1 - z))
      g.fill()
    }
  }
  const reste = 1 - doux(x.damier / 0.3)
  if (reste <= 0) return
  g.globalAlpha = reste
  g.font = '700 46px "Inter", system-ui, sans-serif'
  g.letterSpacing = '-1.6px'
  const petit = 0.86, largeur = 91 * petit + 12 + g.measureText(NOM).width, gauche = Math.max(12, (l - largeur) / 2)
  g.fillStyle = '#f4fbfa'
  g.textBaseline = 'middle'
  g.globalAlpha = reste * x.lettres
  if (x.lettres > 0) g.fillText(NOM, gauche + 91 * petit + 12 - 26 * (1 - x.nom), cy + 2)
  g.globalAlpha = reste
  g.translate(entre(cx, gauche + 45 * petit, x.nom), cy)
  g.scale(entre(TAILLE, petit, x.nom), entre(TAILLE, petit, x.nom))
  peindreDrapeau(g, x.vent)
  g.globalAlpha = 1
}
