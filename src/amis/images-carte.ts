/**
 * Les images de la carte, prêtes à dessiner. Trois finesses : la vue d'ensemble, livrée avec l'app, donc là tout de suite ;
 * puis les morceaux moyens, puis les fins, chargés seulement là où l'on regarde. Tant qu'un morceau n'est pas prêt, on voit la finesse d'en dessous : jamais de trou.
 */
import { MONDE } from './carte'

export type Image = ImageBitmap | HTMLImageElement
const RACINE = import.meta.env.BASE_URL
export const VILLE = '3d/ville', MACHINES_VIDES = 'carte/machines'
/** nx, ny : le nombre de morceaux. px : points de l'image pour un point de la carte. */
export const MOYENS = { nom: 'm', nx: 4, ny: 5, px: 2400 / MONDE.l }, FINS = { nom: 'f', nx: 8, ny: 10, px: 2 }
export const PX_VILLE = 1200 / MONDE.l
type Grille = typeof MOYENS

const pretes = new Map<string, Image>(), echecs = new Map<string, number>(), encours = new Set<string>()
let voulues: string[] = []
const ecoutent = new Set<() => void>()
const dire = () => ecoutent.forEach((f) => f())
/** Prévient quand une image arrive, ou échoue. */
export const ecouterImages = (f: () => void) => { ecoutent.add(f); return () => { ecoutent.delete(f) } }

/** Prête ? Sinon null. */
export function image(nom: string): Image | null {
  const i = pretes.get(nom)
  // remise à la fin : la moins vue s'en va la première
  if (i && nom.startsWith('carte/f-')) { pretes.delete(nom); pretes.set(nom, i) }
  return i ?? null
}
export const manque = (nom: string) => echecs.has(nom)
/** Décoder à part, sans figer l'écran. */
export async function lire(adresse: string): Promise<Image> {
  if ('createImageBitmap' in globalThis) {
    const r = await fetch(adresse)
    if (!r.ok) throw new Error(`image ${r.status}`)
    return createImageBitmap(await r.blob())
  }
  const i = new Image()
  i.src = adresse
  await i.decode()
  return i
}
/** Un écran de près en demande vingt : on en garde un peu plus, pour revenir en arrière sans attendre. */
const FINS_MAX = 40
function alleger(max = FINS_MAX) {
  const l = [...pretes.keys()].filter((n) => n.startsWith('carte/f-'))
  for (const n of l.slice(0, Math.max(0, l.length - max))) { const i = pretes.get(n)!; pretes.delete(n); if ('close' in i) i.close() }
}
async function charger(nom: string) {
  encours.add(nom)
  try {
    pretes.set(nom, await lire(`${RACINE}${nom}.webp`))
    echecs.delete(nom)
    alleger()
  } catch {
    echecs.set(nom, Date.now())
  }
  encours.delete(nom)
  dire()
  suivantes()
}
function suivantes() {
  // six à la fois, dans l'ordre demandé ; un échec se retente après quelques secondes
  for (const n of voulues) {
    if (encours.size >= 6) return
    if (!pretes.has(n) && !encours.has(n) && Date.now() - (echecs.get(n) ?? 0) > 4000) void charger(n)
  }
}
/** Ce qu'il faut maintenant, le plus utile d'abord. Ce qu'on ne regarde plus n'est pas chargé. */
export function demander(noms: string[]) { voulues = noms; suivantes() }
/** On quitte la carte : les morceaux fins, les plus lourds, libèrent la mémoire. */
export function quitter() { voulues = []; alleger(0) }

/** Les morceaux d'une grille qui touchent un cadre, en points de la carte : [nom, x, y, largeur, hauteur]. */
export function morceaux(g: Grille, x: number, y: number, l: number, h: number): [string, number, number, number, number][] {
  const L = MONDE.l / g.nx, H = MONDE.h / g.ny, r: [string, number, number, number, number][] = []
  for (let j = Math.max(0, Math.floor(y / H)); j < g.ny && j * H < y + h; j++) for (let i = Math.max(0, Math.floor(x / L)); i < g.nx && i * L < x + l; i++) r.push([`carte/${g.nom}-${i}-${j}`, i * L, j * H, L, H])
  return r
}
/** Les noms à charger pour un cadre, selon la finesse de l'écran. px : points de l'écran pour un point de la carte. */
export function utiles(px: number, x: number, y: number, l: number, h: number): string[] {
  const m = px > PX_VILLE * 1.15 ? morceaux(MOYENS, x, y, l, h) : [], f = px > MOYENS.px * 1.4 ? morceaux(FINS, x, y, l, h) : []
  return [VILLE, MACHINES_VIDES, ...m.map(([n]) => n), ...f.map(([n]) => n)]
}

/** Depuis l'accueil, quand rien ne presse : la carte s'ouvre ensuite d'un coup. Pas si la personne économise ses données. */
export function preparer() {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData || voulues.length) return
  demander(utiles(0.72, 700, 1250, 1700, 1750))
}
