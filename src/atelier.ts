/** Relie l'app à l'atelier (public/3d) : une personne en image, dessinée une fois sur le téléphone, puis gardée. Rien ne bouge, rien ne tourne en boucle. */
import type { Donnees } from './donnees/base'
import { COIFFURES, permise, type Couleur, type Tenue } from './donnees/boutique'
import type { Profil } from './donnees/profil'
import { parDate } from './donnees/progres'
import { SPORTS, type LieuSport } from './donnees/sport'
import { trophees } from './donnees/trophees'
import { PREFIXE } from './identite'
import { ouvertureFinie, placeAuPortrait } from './ouverture'
import { chargerScripts, mouvement } from './scene3d'

/** À changer quand la 3D ou les décors changent : les images gardées sont alors refaites. */
const VERSION = 6
/** Le nom en 3D, quand il n'est pas celui de l'article. */
export const EN_3D: Record<string, string> = { bicyclette: 'velo', jongle: 'ballon' }
const en3d = (id: string) => EN_3D[id] ?? id

/** Les décors livrés mesurent 1200 sur 1320 : tous les cadrages sont dits dans ces mesures. */
export const DECOR = { l: 1200, h: 1320 }
export type Lieu = 'salle' | LieuSport
export type Ou = { lieu: Lieu; geste: string }
export const SPORT_NOM: Record<Lieu, string> = { salle: 'à la salle', basket: 'au basket', foot: 'au foot', unihockey: 'au unihockey', course: 'à la course', velo: 'à vélo', raquettes: 'en raquettes', autre: 'dehors' }
export type Look = { perso: 'h' | 'f'; peau: number; cheveux: string; teinte: string; haut: string; chaut: Couleur; bas: string; cbas: Couleur; pieds: string; cpieds: Couleur; acc: [string, Couleur][] }

export function lookDe(t: Tenue, personnage: Profil['personnage']): Look {
  const styles = Object.keys(COIFFURES[personnage])
  return { perso: personnage === 'femme' ? 'f' : 'h', peau: t.peau, cheveux: styles.includes(t.cheveux) ? t.cheveux : styles[0], teinte: t.teinte, haut: t.haut.id, chaut: t.haut.c, bas: t.bas.id, cbas: t.bas.c, pieds: t.pieds.id, cpieds: t.pieds.c, acc: t.acc.map((a) => [a.id, a.c]) }
}

/** Là où la personne a fait sa dernière séance, et son geste. Le dernier exercice qui a un dessin ; sinon debout. */
export function ouEst(d: Pick<Donnees, 'historique' | 'sport'>): Ou {
  for (const f of parDate(d.historique)) {
    if (f.sport) return { lieu: SPORTS[f.sport.quoi].lieu, geste: '' }
    // les lancers contre un mur cachent la personne : on montre un autre exercice
    const m = [...f.exercices].reverse().map((e) => [e.exercice, mouvement(e.exercice)] as const).find(([, x]) => x && x !== 'wall')
    if (m) return m[0] === 'course' || m[0] === 'course-duree' ? { lieu: 'course', geste: '' } : { lieu: 'salle', geste: m[1]! }
  }
  return d.sport.mode === 'sport' && d.sport.principal ? { lieu: SPORTS[d.sport.principal].lieu, geste: '' } : { lieu: 'salle', geste: 'droit' }
}
export const gagnesDe = (d: Pick<Donnees, 'historique' | 'buts'>) => new Set(trophees(d.historique, d.buts).filter((t) => t.le).map((t) => t.id))
type Mien = Pick<Donnees, 'boutique' | 'historique' | 'buts'>
let avant: { d: Mien; t: Tenue } | null = null
/** Ma tenue, sans ce que je n'ai pas ou plus. Demandée souvent pendant une séance : la dernière réponse est gardée. */
export function maTenue(d: Mien): Tenue {
  if (avant && avant.d.boutique === d.boutique && avant.d.historique === d.historique && avant.d.buts === d.buts) return avant.t
  const t = permise(d.boutique, gagnesDe(d))
  avant = { d: { boutique: d.boutique, historique: d.historique, buts: d.buts }, t }
  return t
}

/** Ce qu'il faut dessiner. rect : le morceau de décor montré ; l, h : la taille de l'image en vrais points. */
export type Demande = Ou & { look: Look; materiel: string[]; rect: [number, number, number, number]; l: number; h: number; studio?: 'silhouette'; n?: number }
type Atelier = { ouvrir: () => Promise<{ portrait: (o: object) => Promise<HTMLCanvasElement>; place: (o: object) => Promise<HTMLCanvasElement> }> }

const CACHE = `${PREFIXE}portraits`, MAX = 260
// Les URL des grands portraits et celles de la carte restent indépendantes.
// Les plus anciennes sont libérées, leur copie hors ligne reste disponible.
const portraits = new Map<string, string>(), places = new Map<string, string>()
const memoire = (cle: string) => cle.startsWith('["carte",') ? places : portraits
function retrouver(cle: string) {
  const liste = memoire(cle), url = liste.get(cle)
  if (url) { liste.delete(cle); liste.set(cle, url) }
  return url
}
// Garder la case « de dos » à faux pour réutiliser les portraits existants.
const cleDe = (d: Demande) => JSON.stringify([VERSION, d.lieu, d.geste, d.look, d.materiel, d.rect.map(Math.round), d.l, d.h, false, d.studio])
const adresse = (cle: string) => { let a = 5381, b = 52711; for (let i = 0; i < cle.length; i++) { const c = cle.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c } return `${import.meta.env.BASE_URL}portrait/${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}` }
const ouvrirCache = () => ('caches' in globalThis ? caches.open(CACHE).catch(() => null) : Promise.resolve(null))

/** Déjà dessinée ? L'image tout de suite, sinon null. */
export const dejaLa = (d: Demande): string | null => retrouver(cleDe(d)) ?? null
/** Une image à la fois : d'abord les grandes et la carte, puis les petits ronds de la rangée. */
type Tache = { apres: boolean; faire: () => Promise<void> }
const file: Tache[] = []
let occupe = false
async function tourner() {
  if (occupe) return
  occupe = true
  for (;;) {
    const k = file.findIndex((t) => !t.apres), t = file.splice(Math.max(0, k), 1)[0]
    if (!t) break
    await t.faire()
  }
  occupe = false
}
/** encore : faux si plus personne ne l'attend. apres : rien ne presse. */
export const dessiner = (d: Demande, encore: () => boolean = () => true, apres = false, apercu?: (toile: HTMLCanvasElement) => void) => uneFois(cleDe(d), encore, apres, apres ? ouvertureFinie : placeAuPortrait, (a) => a.portrait({ look: d.look, lieu: d.lieu, geste: en3d(d.geste), materiel: d.materiel.map(en3d), rect: d.rect, w: d.l, h: d.h, studio: d.studio, n: d.n, apercu }))
async function uneFois(cle: string, encore: () => boolean, apres: boolean, pret: Promise<unknown>, faire: (a: Awaited<ReturnType<Atelier['ouvrir']>>) => Promise<HTMLCanvasElement>): Promise<string | null> {
  const deja = retrouver(cle)
  if (deja) return deja
  // Une lecture en cache ou l’attente de la carte ne bloque jamais la file de rendu 3D.
  const c = await ouvrirCache(), gardee = await c?.match(adresse(cle)).catch(() => undefined)
  if (gardee && encore()) return retenir(cle, await gardee.blob())
  if (!encore()) return null
  // Charger le moteur pendant le drapeau, puis dessiner dès que le logo est fixe.
  await Promise.all([pret, chargerScripts(['tenue', 'vestiaire', 'atelier'])])
  if (!encore()) return null
  const suite = async () => {
    const la = retrouver(cle)
    if (la) return la
    if (!encore()) return null
    const a = await (window as unknown as { Atelier: Atelier }).Atelier.ouvrir()
    if (!encore()) return null
    const blob = await enBlob(await faire(a))
    // sans place sur le téléphone, l'image reste en mémoire : sans gravité
    if (c) void c.put(adresse(cle), new Response(blob)).then(async () => { const l = await c.keys(); for (const k of l.slice(0, Math.max(0, l.length - MAX))) await c.delete(k) }).catch(() => {})
    return retenir(cle, blob)
  }
  return new Promise((ok, non) => { file.push({ apres, faire: () => suite().then(ok, non) }); void tourner() })
}

/** Quelqu'un vu d'en haut, à sa place sur la carte (src/amis/carte.ts). k : 1 pour voir la salle entière, 2 de près. */
export type SurCarte = { geste: string; look: Look; place: { id: string; x: number; y: number; z: number; r?: number; assis?: true }; rect: [number, number, number, number]; k: number }
const clePlace = (d: SurCarte) => JSON.stringify(['carte', VERSION, d.geste, d.look, d.place, d.rect, d.k])
export const dejaLaPlace = (d: SurCarte): string | null => retrouver(clePlace(d)) ?? null
/** pret : une image gardée arrive tout de suite ; en dessiner une nouvelle attend ce moment. */
export const dessinerPlace = (d: SurCarte, encore: () => boolean = () => true, pret?: Promise<void>) => uneFois(clePlace(d), encore, false, Promise.all([ouvertureFinie, pret]), (a) => a.place({ ...d.place, geste: en3d(d.geste), look: d.look, rect: d.rect, k: d.k, n: d.k > 1 ? 12 : 9 }))
function retenir(cle: string, b: Blob) {
  const url = retrouver(cle) ?? URL.createObjectURL(b)
  const liste = memoire(cle)
  liste.set(cle, url)
  if (liste.size > (liste === places ? 64 : 32)) {
    const premiere = liste.keys().next().value!
    URL.revokeObjectURL(liste.get(premiere)!)
    liste.delete(premiere)
  }
  return url
}
const enBlob = (t: HTMLCanvasElement) => new Promise<Blob>((ok, non) => t.toBlob((b) => (b ? ok(b) : non(new Error('image vide'))), 'image/webp', 0.92))
export const decorDe = (lieu: Lieu) => `${import.meta.env.BASE_URL}3d/lieux/${lieu}.webp`
