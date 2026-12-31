/** Une vue hors ligne et une seule grille de détails. Les quatre morceaux
 * centraux sont plus fins pour le zoom sur la salle. Même repère à toute échelle. */
import { MONDE } from './carte'

export type Image = ImageBitmap | HTMLImageElement
const RACINE = import.meta.env.BASE_URL
export const VILLE = '3d/ville', MACHINES_VIDES = '3d/machines'
const NX = 4, NY = 5, PREFIXE = 'carte/fr-'
export const PX_VILLE = 1200 / MONDE.l

const pretes = new Map<string, Image>(), echecs = new Map<string, number>(), encours = new Set<string>()
let voulues: string[] = []
const ecoutent = new Set<() => void>()
const dire = () => ecoutent.forEach((f) => f())
/** Prévient quand une image arrive, ou échoue. */
export const ecouterImages = (f: () => void) => { ecoutent.add(f); return () => { ecoutent.delete(f) } }

export function image(nom: string): Image | undefined { return pretes.get(nom) }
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
// Au plus 20 tuiles (23 Mo décodés en RGBA) pendant la visite.
function liberer(nom: string) {
  const i = pretes.get(nom)
  if (i && 'close' in i) i.close()
  pretes.delete(nom)
}
async function charger(nom: string) {
  encours.add(nom)
  try {
    pretes.set(nom, await lire(`${RACINE}${nom}.webp`))
    echecs.delete(nom)
    if (!voulues.length && nom.startsWith(PREFIXE)) liberer(nom)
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
let oubli: ReturnType<typeof setTimeout> | undefined
function viderDetails() {
  oubli = undefined
  for (const nom of pretes.keys()) if (nom.startsWith(PREFIXE)) liberer(nom)
}
/** Ce qu'il faut maintenant, le plus utile d'abord. Ce qu'on ne regarde plus n'est pas chargé. */
export function demander(noms: string[]) {
  if (oubli !== undefined) { clearTimeout(oubli); oubli = undefined }
  voulues = noms
  suivantes()
}
/** Retour rapide depuis « Moi » : garder au plus un écran de détails pendant
 * 30 s, sans poursuivre le chargement. Les petits appareils libèrent tout. */
export function quitter() {
  clearTimeout(oubli)
  const garder = new Set(voulues.filter((n) => n.startsWith(PREFIXE)).slice(0, 12))
  voulues = []
  if (((navigator as { deviceMemory?: number }).deviceMemory ?? 4) <= 2) return viderDetails()
  for (const nom of pretes.keys()) if (nom.startsWith(PREFIXE) && !garder.has(nom)) liberer(nom)
  if (garder.size) oubli = setTimeout(viderDetails, 30_000)
  else oubli = undefined
}

/** Les morceaux d'une grille qui touchent un cadre, en points de la carte : [nom, x, y, largeur, hauteur]. */
export function morceaux(x: number, y: number, l: number, h: number): [string, number, number, number, number][] {
  const L = MONDE.l / NX, H = MONDE.h / NY, r: [string, number, number, number, number][] = []
  for (let j = Math.max(0, Math.floor(y / H)); j < NY && j * H < y + h; j++) for (let i = Math.max(0, Math.floor(x / L)); i < NX && i * L < x + l; i++) r.push([`${PREFIXE}${i}-${j}`, i * L, j * H, L, H])
  return r
}
/** Les noms à charger pour un cadre, selon la finesse de l'écran. px : points de l'écran pour un point de la carte. */
export function utiles(px: number, x: number, y: number, l: number, h: number): string[] {
  const tuiles = px > PX_VILLE * 1.15 ? morceaux(x, y, l, h) : []
  return [VILLE, MACHINES_VIDES, ...tuiles.map(([n]) => n)]
}

/** Depuis l'accueil, quand rien ne presse : la carte s'ouvre ensuite d'un coup. Pas si la personne économise ses données. */
export function preparer() {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData || voulues.length || oubli !== undefined) return
  demander(utiles(0.72, 875, 818, 1750, 1636))
}
