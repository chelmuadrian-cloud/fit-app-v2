import { arrondi as rond, poidsProgramme, poidsSerie, poidsValide } from './charges'
export { ecart } from './charges'
import type { Conseil } from './coach'
import { objectifRep } from './repetitions'
import { EXERCICES, pasPoids, type Catalogue, type Exercice } from './exercices'
import { estPret, leVrai } from './pret'
import type { Ligne, Seance } from './programme'
import { lireSport, SPORT, type UnSport } from './sport'

/** Libre : on valide à la fin de la série. Guidé : tout s'enchaîne au rythme des bips.
 * depart : « derniere », proposer ce qu'on a fait la dernière fois ; absent, suivre le programme.
 * couleurs : montrer les muscles en couleur. toucherEcran : autoriser le raccourci hors du bouton sur ce téléphone. */
export type Preferences = { mode: 'libre' | 'guide'; tempo: number; couleurs: boolean; toucherEcran?: boolean; depart?: 'derniere' }
export const PREFERENCES: Preferences = { mode: 'libre', tempo: 3, couleurs: true }
export const TEMPO = { min: 2, max: 7, pas: 0.5 }
/** La vitesse du mouvement dans l'aperçu d'un exercice, en secondes par répétition. */
export const TEMPO_APERCU = 3
export function lirePreferences(x: unknown): Preferences {
  const p = x as Preferences | null | undefined
  const tempo = typeof p?.tempo === 'number' && p.tempo >= TEMPO.min && p.tempo <= TEMPO.max ? p.tempo : PREFERENCES.tempo
  return { mode: p?.mode === 'guide' ? 'guide' : 'libre', tempo, couleurs: p?.couleurs !== false,
    ...(typeof p?.toucherEcran === 'boolean' && { toucherEcran: p.toucherEcran }), ...(p?.depart === 'derniere' && { depart: 'derniere' as const }) }
}

/** distance en mètres, facultative, pour le cardio à la durée. poids en kg, null si l'exercice n'en a pas ou s'il n'est pas noté. nombre : répétitions, secondes ou mètres. difficulte : facultative, de 1 à 5 étoiles. */
export type Serie = { poids: number | null; nombre: number; le: number; distance?: number; difficulte?: Difficulte; baisses?: Baisse[] }
/** Un drop set : juste après la série, plus léger et sans repos. La série reste ce qui compte pour les records, la force et la progression ; le volume prend tout. */
export type Baisse = { poids: number | null; nombre: number; le: number }
/** Chaque palier d'une série : elle-même, puis ses baisses. */
export const paliers = (s: Serie): Baisse[] => [s, ...(s.baisses ?? [])]
const finDe = (s: Serie) => s.baisses?.at(-1)?.le ?? s.le
export type Difficulte = 1 | 2 | 3 | 4 | 5
export const DIFFICULTES: Record<Difficulte, string> = { 1: 'Très facile', 2: 'Facile', 3: 'Juste', 4: 'Dur', 5: 'Très dur' }
/** Compté par jambe, par bras ou par côté : le volume prend les deux. */
export type Cote = 'jambe' | 'bras' | 'cote'
export const texteCote = (c: Cote) => ({ jambe: 'par jambe', bras: 'par bras', cote: 'par côté' })[c]
/**
 * note : une remarque de la personne sur cet exercice, ce jour-là.
 * echauffement : à part des séries, pour qu'aucun calcul (records, volume, points, progression) ne puisse le compter.
 * deux : le poids noté est celui d'un haltère, et il y en avait deux.
 * place : l'exercice revenait dans cette séance ; c'était celui-ci (voir Ligne). Progrès réunit toutes les places.
 */
export type ExerciceFait = { exercice: string; nom: string; unite: Exercice['unite']; series: Serie[]; note?: string; echauffement?: Serie[]; cote?: Cote; deux?: true; place?: string }
export const NOTE_MAX = 500
/** Une note vide n'est pas gardée. */
export const lireNote = (x: unknown): { note?: string } => (typeof x === 'string' && x.trim() ? { note: x.slice(0, NOTE_MAX) } : {})
/** Remplace la note d'un exercice, ou l'enlève si le texte est vide. */
export const avecNote = <T extends { note?: string }>({ note: _, ...x }: T, texte: string): T => ({ ...x, ...lireNote(texte) }) as T
export type Ressenti = 'facile' | 'juste' | 'dur'
export type SeanceFaite = { id: string; seance: string; nom: string; debut: number; fin: number; ressenti: Ressenti | null; exercices: ExerciceFait[]; prevu?: { series: number; jours: number }; course?: Course; sport?: UnSport }
/** Une course Hyrox complète (voir course.ts). On ne compare que des courses pareilles. maison : avec des remplaçants. */
export type Course = { qui: 'femmes' | 'hommes'; division: 'open' | 'pro'; maison: boolean }
export const HYROX = 'hyrox'

/** Le cardio est gardé comme une séance d'un seul exercice, avec ce nom de séance. */
export const CARDIO = 'cardio'
export const estCardio = (f: { seance: string }) => f.seance === CARDIO

/** L'échauffement d'un exercice : ce qui est prévu, ce qui est fait. */
export type Chauffe = { prevues: { poids: number | null; nombre: number }[]; faites: Serie[] }
/**
 * avant : les séries de la dernière séance de cet exercice, dans l'ordre, si elles se comparent (mêmes haltères, même façon de compter).
 * suivre : ce sont elles qu'on propose, pas le programme. Décidé au départ de la séance, pour que rien ne change en route.
 */
type Reprise = { avant?: Pick<Serie, 'poids' | 'nombre'>[]; suivre?: true }
type LigneEnCours = Ligne & Reprise & { nom: string; unite: Exercice['unite']; charge: boolean; faites: Serie[]; passe: boolean; conseil?: Conseil | null; note?: string; chauffe?: Chauffe }
/**
 * La séance ouverte. Elle est enregistrée à chaque geste. Tous les temps sont des dates, pas des compteurs :
 * si l'app se ferme, on retrouve le bon repos en la rouvrant.
 */
export type EnCours = {
  id: string
  seance: string
  nom: string
  debut: number
  lignes: LigneEnCours[]
  i: number
  /** bilan : toutes les séries prévues sont faites. */
  phase: 'serie' | 'repos' | 'bilan'
  finRepos: number
  /** Départ du chronomètre pour un exercice en secondes ; peut être dans le futur (mise en place). */
  chrono: number | null
  pause: number | null
  /** Drop set : la baisse en cours, 1 ou 2. La série, elle, est déjà notée. */
  baisse?: number
  /** Valeurs affichées pour la série à faire. */
  poids: number | null
  nombre: number
  /** Absents d'une séance ouverte avant la version 0.5 : mode Libre. */
  mode?: Preferences['mode']
  tempo?: number
  /** Absent : les valeurs proposées viennent du programme. */
  depart?: Preferences['depart']
  /** Une course complète : son chrono part à debut et ne s'arrête pas. */
  course?: Course
}

export const MISE_EN_PLACE = 5000
/** En mode Guidé, le temps pour se préparer avant une série qui ne suit pas un repos. */
export const PREPARATION = 8000
/** En mode Guidé, le temps de changer d'exercice dans un superset, en secondes. Chaque superset a le sien. */
export const ENTRE = { depart: 15, min: 5, max: 120, pas: 5 }
/** Au-delà, on considère que la personne était partie : le trou ne compte pas entièrement dans la durée. */
const TROU_MAX = 15 * 60_000

/* ---- Choix de la séance et valeurs de départ ---- */
/** Le même exercice, à la même place : quand il revient dans une séance, chaque place a sa mémoire. */
export const laMeme = (e: Pick<ExerciceFait, 'exercice' | 'place'>, exercice: string, place?: string) => e.exercice === exercice && e.place === place
type Derniere = { le: number; series: Serie[]; deux?: boolean; cote?: Cote }
export type Fois = Derniere & { ressenti: Ressenti | null }
type Memoire = { derniere?: Derniere; coach: Fois[] }

// appliquer() remplace la liste à chaque modification. Un seul parcours par historique,
// sans confondre deux places d'un même exercice. Trois séances suffisent, même pour un débutant.
const memoires = new WeakMap<SeanceFaite[], Map<string, Memoire>>()
const clePlace = (id: string, place?: string) => JSON.stringify([id, place])
function indexer(h: SeanceFaite[]) {
  const index = new Map<string, Memoire>()
  for (const f of [...h].sort((a, b) => b.debut - a.debut)) {
    const seance = new Map<string, Derniere>()
    for (const e of f.exercices) {
      const cle = clePlace(e.exercice, e.place)
      if (index.get(cle)?.coach.length === 3) continue
      const v: Derniere = seance.get(cle) ?? { le: f.debut, series: [] }
      for (const s of e.series) v.series.push(s)
      if (e.deux) v.deux = true
      if (e.cote) v.cote = e.cote
      seance.set(cle, v)
    }
    for (const [cle, v] of seance) {
      if (!v.series.length) continue
      const m: Memoire = index.get(cle) ?? { coach: [] }
      m.derniere ??= v
      if (!estCardio(f) && !f.course) m.coach.push({ ...v, ressenti: f.ressenti })
      index.set(cle, m)
    }
  }
  memoires.set(h, index)
  return index
}

const memoireDe = (id: string, h: SeanceFaite[], place?: string) =>
  (memoires.get(h) ?? indexer(h)).get(clePlace(id, place))
export const derniereFois = (id: string, h: SeanceFaite[], place?: string) => memoireDe(id, h, place)?.derniere ?? null
export const foisPrecedentes = (id: string, h: SeanceFaite[], place?: string): readonly Fois[] => memoireDe(id, h, place)?.coach ?? []

// Dernière charge réellement notée. Avec des écarts programmés, la première
// série sert de base. Une pointe isolée ne devient pas le poids de référence.
export const poidsReference = (f: Derniere, l: Pick<Ligne, 'ecarts'>) =>
  l.ecarts ? f.series[0].poids : f.series.reduce<number | null>((kg, s) => s.poids ?? kg, null)

/** En séance seulement, sans charge programmée, reprendre la dernière valeur comparable. */
export function poidsInitial(l: Pick<Ligne, 'poids' | 'kg' | 'ecarts' | 'cote' | 'deux'>, charge: boolean, avant: Derniere | null) {
  const kg = poidsProgramme(l, charge)
  if (kg !== null || !charge || !avant || !!avant.deux !== !!l.deux || avant.cote !== l.cote) return kg
  return poidsReference(avant, l)
}

/**
 * La dernière séance de cet exercice, à la même place. Le programme reste prioritaire si son poids a été choisi depuis,
 * et pour la charge officielle d'un atelier Hyrox. Une course ou un cardio ne servent pas de modèle.
 */
function reprise(l: Ligne, faites: SeanceFaite[], depart?: Preferences['depart']): Reprise {
  const f = foisPrecedentes(l.exercice, faites, l.place)[0]
  if (!f || !!f.deux !== !!l.deux || f.cote !== l.cote) return {}
  const suivre = depart === 'derniere' && !(l.poids ? l.poids.le >= f.le : l.kg)
  return { avant: f.series.map(({ poids, nombre }) => ({ poids, nombre })), ...(suivre && { suivre: true as const }) }
}
/** Reprendre ses propres poids : inutile de demander de les vérifier parce qu'ils diffèrent du programme. */
const utile = (c: Conseil | null, r: Reprise) => (r.suivre && c?.autres ? null : c)
/** La même série de la dernière fois ; une série de plus reprend la dernière faite. */
const memeSerie = (l: Reprise, k: number) => l.avant?.[Math.min(k, l.avant.length - 1)]

/** Le poids proposé pour la première série. Sans poids dans la fiche, celui de la première série de la dernière fois. */
function premierPoids(l: LigneEnCours, faites: SeanceFaite[]) {
  const avant = l.charge ? memeSerie(l, 0)?.poids ?? null : null
  if (l.suivre && avant !== null) return avant
  const kg = poidsInitial(l, l.charge, derniereFois(l.exercice, faites, l.place))
  return kg !== null && avant !== null && poidsProgramme(l, l.charge) === null ? avant : kg
}

/** Une correction de résultat ne décale pas les charges programmées des autres séries. */
function poidsApres(l: LigneEnCours, k: number, poids: number | null) {
  if (!l.charge) return null
  const a = memeSerie(l, k)?.poids ?? null, b = memeSerie(l, k + 1)?.poids ?? null
  if (l.suivre && b !== null) return b
  const kg = poidsProgramme(l, l.charge)
  if (kg !== null) return poidsSerie(l, k + 1, kg)
  // sans poids dans la fiche, chaque série garde l'écart de la dernière fois : 30, 32, 34 kg, ou 32, 34, 36 si on commence plus lourd
  if (poids !== null && a !== null && b !== null && !l.ecarts) {
    const suivant = rond(poids + b - a)
    return suivant > 0 && poidsValide(suivant) ? suivant : poids
  }
  return poidsSerie(l, k + 1, poids, k)
}
/** Les répétitions proposées pour la prochaine série d'un exercice. En Guidé, les bips suivent toujours le programme. */
export function repsProposees(e: Pick<EnCours, 'mode'>, l: LigneEnCours): number {
  const { chauffe, k, min } = aFaire(l)
  return (!chauffe && l.suivre && l.unite === 'rep' && e.mode !== 'guide' && memeSerie(l, k)?.nombre) || min
}
/** Un écart dépasse la limite. Attendre une saisie, même en mode guidé. */
export function chargeARevoir(e: EnCours): boolean {
  const l = e.lignes[e.i], derniere = l.faites.at(-1)
  if (e.poids !== null || e.baisse || !l.charge || !derniere) return false
  if (derniere.poids === null && poidsProgramme(l, l.charge) === null) return false
  return poidsApres(l, l.faites.length - 1, derniere.poids) === null
}

/** Le même contrôle avant une série guidée, avec ou sans repos avant elle. */
export function choisirPoids(e: EnCours): boolean {
  const l = e.lignes[e.i]
  return chargeARevoir(e) || (!l.faites.length && ((l.charge && e.poids === null) || (!!l.conseil?.depart && !l.chauffe?.faites.length)))
}

/** La moitié du poids, les trois quarts, puis presque tout, avec de moins en moins de répétitions. */
export const PARTS_CHAUFFE = [{ part: 0.5, nombre: 8 }, { part: 0.75, nombre: 4 }, { part: 0.9, nombre: 2 }] as const
export const REPOS_CHAUFFE = 60
/** kg : le poids de la première vraie série. Arrondi vers le bas, sans passer sous la barre vide. */
export function chauffes(n: number, kg: number | null, e: Exercice): Chauffe['prevues'] {
  const pas = pasPoids(e), bas = e.maison?.[0]?.[0] === 'barre' ? 20 : pas
  return PARTS_CHAUFFE.slice(0, n).map(({ part, nombre }) => ({ nombre, poids: kg === null ? null : Math.min(kg, Math.max(bas, rond(Math.floor((kg * part) / pas + 1e-6) * pas))) }))
}
const enChauffe = (l: LigneEnCours) => !!l.chauffe && l.faites.length === 0 && l.chauffe.faites.length < l.chauffe.prevues.length
/** Ce qu'il y a à faire maintenant : une série d'échauffement ou une vraie. k part de 0. */
export function aFaire(l: LigneEnCours): { chauffe: boolean; k: number; n: number; min: number; max: number } {
  if (!enChauffe(l)) {
    const k = l.faites.length
    const q = l.unite === 'rep' ? objectifRep(l, k) : undefined
    return { chauffe: false, k, n: l.series, min: q ?? l.min, max: q ?? l.max }
  }
  const k = l.chauffe!.faites.length, c = l.chauffe!.prevues[k]
  return { chauffe: true, k, n: l.chauffe!.prevues.length, min: c.nombre, max: c.nombre }
}

function preremplir({ baisse: _, ...e }: EnCours, faites: SeanceFaite[]): EnCours {
  const l = e.lignes[e.i]
  if (enChauffe(l)) return { ...e, ...l.chauffe!.prevues[l.chauffe!.faites.length] }
  const { k, max } = aFaire(l)
  const juste = l.faites[k - 1]
  return {
    ...e,
    poids: juste ? poidsApres(l, k - 1, juste.poids) : premierPoids(l, faites),
    nombre: l.unite === 's' && automatique(e) ? max : repsProposees(e, l),
  }
}

/** Prépare l'échauffement d'un exercice, d'après le poids que sa première série proposera. */
function echauffer(l: LigneEnCours, x: Exercice, faites: SeanceFaite[]): LigneEnCours {
  if (!l.echauffement || !x.charge || x.unite !== 'rep' || l.kg) return l
  const kg = premierPoids(l, faites)
  return { ...l, chauffe: { prevues: chauffes(l.echauffement, kg, x), faites: [] } }
}

export function commencer(s: Seance, cat: Catalogue, faites: SeanceFaite[], id: string, t: number, p: Pick<Preferences, 'mode' | 'tempo' | 'depart'> = PREFERENCES, conseil: (l: Ligne) => Conseil | null = () => null): EnCours {
  const lignes = s.exercices.map((l): LigneEnCours => {
    const e = cat.get(l.exercice)!
    const r = reprise(l, faites, p.depart)
    return echauffer({ ...l, ...r, nom: e.nom, unite: e.unite, charge: e.charge, faites: [], passe: false, conseil: utile(conseil(l), r) }, e, faites)
  })
  return preremplir({ id, seance: s.id, nom: s.nom, debut: t, lignes, i: 0, phase: 'serie', finRepos: 0, chrono: null, pause: null, poids: null, nombre: 1, mode: p.mode, tempo: p.tempo, ...(p.depart && { depart: p.depart }) }, faites)
}

/* ---- Déroulement ---- */
const restantes = (l: LigneEnCours) => (l.passe ? 0 : Math.max(0, l.series - l.faites.length))
/** Dans un superset : d'abord tous les échauffements, puis c'est au tour de celui à qui il reste le plus de séries. */
function dansGroupe(e: EnCours, g: string): number {
  const l = e.lignes[e.i], chaud = (x: LigneEnCours) => x.groupe === g && !x.passe && enChauffe(x)
  if (chaud(l)) return e.i
  const froid = e.lignes.findIndex(chaud)
  if (froid >= 0) return froid
  let r = -1
  e.lignes.forEach((x, i) => { if (x.groupe === g && restantes(x) > (r < 0 ? 0 : restantes(e.lignes[r]))) r = i })
  return r
}
/** Prochain exercice à faire : l'actuel (ou son superset), puis les suivants, puis ceux d'avant. */
function suivant(e: EnCours): number {
  const n = e.lignes.length
  for (let k = 0; k < n; k++) {
    const j = (e.i + k) % n, g = e.lignes[j].groupe, x = g ? dansGroupe(e, g) : restantes(e.lignes[j]) ? j : -1
    if (x >= 0) return x
  }
  return -1
}
/* ---- Drop set ---- */
export const BAISSES = 2
/** 20 % de moins, au demi-kilo le plus proche, et toujours plus léger que le palier d'avant. */
export const plusLeger = (kg: number) => (kg <= 0.5 ? kg : Math.min(kg - 0.5, Math.round(kg * 1.6) / 2))
/** Tous les poids d'un drop set qui part de kg. */
export const poidsDesBaisses = (kg: number, n: number): number[] => Array.from({ length: n }).reduce<number[]>((l) => [...l, plusLeger(l.at(-1) ?? kg)], [])
/** Combien de baisses suivent la série k (à partir de 0). */
const baissesDues = (l: LigneEnCours, k: number) => (l.drop && l.charge && l.unite === 'rep' && !l.kg && (l.drop.chaque || k >= l.series - 1) ? l.drop.baisses : 0)
/** On garde la même série : seul le poids change, tout de suite. Guidé : le temps de le changer, puis les bips repartent. */
function versBaisse(e: EnCours, t: number): EnCours {
  const l = e.lignes[e.i], k = l.faites.length - 1, s = l.faites[k], b = s.baisses?.length ?? 0, avant = paliers(s)[b].poids
  return { ...e, phase: 'serie', finRepos: 0, baisse: b + 1, poids: avant === null ? null : plusLeger(avant), nombre: objectifRep(l, k), chrono: automatique(e) ? t + PREPARATION : null }
}
/** La baisse ne se fait pas : la série est finie telle quelle, et la suite vient. */
export function passerBaisse(e: EnCours, faites: SeanceFaite[], t: number): EnCours {
  if (!e.baisse) return e
  const repos = venir({ e, chauffe: false })?.repos ?? 0
  return versSuivant(e, faites, repos > 0 ? 'repos' : 'serie', t, repos)
}
/** Ce qu'il y a à faire maintenant ; pendant une baisse, on est toujours dans la série qu'on vient de noter. */
export const aFaireIci = (e: EnCours): ReturnType<typeof aFaire> => {
  const l = e.lignes[e.i]
  if (!e.baisse) return aFaire(l)
  const k = l.faites.length - 1, q = objectifRep(l, k)
  return { chauffe: false, k, n: l.series, min: q, max: q }
}

/** Une fois la série en cours finie : qui vient, et après combien de repos. null : tout est fait. */
export function apresSerie(e: EnCours): { i: number; repos: number } | null {
  const l = e.lignes[e.i]
  if (!enChauffe(l) && (e.baisse ?? 0) < baissesDues(l, l.faites.length - (e.baisse ? 1 : 0))) return { i: e.i, repos: 0 }
  return venir(e.baisse ? { e, chauffe: false } : noter(e, { poids: null, nombre: 1, le: 0 }))
}
/** La série de e.i vient d'être notée. chauffe : c'était de l'échauffement. */
function venir({ e, chauffe }: { e: EnCours; chauffe: boolean }): { i: number; repos: number } | null {
  const l = e.lignes[e.i], i = suivant(e)
  if (i < 0) return null
  if (chauffe) return { i, repos: Math.min(l.repos, REPOS_CHAUFFE) }
  // le tour du superset n'est pas fini : on enchaîne
  const enchaine = !!l.groupe && e.lignes[i].groupe === l.groupe && restantes(e.lignes[i]) > restantes(l)
  return { i, repos: enchaine ? 0 : l.repos }
}
/** Ajoute la série là où elle va : l'échauffement a sa propre liste. */
function noter(e: EnCours, s: Serie): { e: EnCours; chauffe: boolean } {
  const l = e.lignes[e.i], chauffe = enChauffe(l)
  return { e: maj(e, e.i, chauffe ? { chauffe: { ...l.chauffe!, faites: [...l.chauffe!.faites, s] } } : { faites: [...l.faites, s] }), chauffe }
}
const maj = (e: EnCours, i: number, x: Partial<LigneEnCours>): EnCours => ({ ...e, lignes: e.lignes.map((l, k) => (k === i ? { ...l, ...x } : l)) })

/** La dernière série notée, celle qu'on peut corriger. */
export function derniereNotee(e: EnCours): { i: number; k: number; serie: Serie } | null {
  let r: { i: number; k: number; serie: Serie } | null = null
  e.lignes.forEach((l, i) => l.faites.forEach((serie, k) => {
    if (!r || serie.le >= r.serie.le) r = { i, k, serie }
  }))
  return r
}

/** La toute dernière série faite, échauffement compris : c'est elle qu'on vient de finir. */
export function derniereFaite(e: EnCours): { i: number; k: number; n: number; serie: Serie; chauffe: boolean } | null {
  const d = derniereNotee(e)
  let r: ReturnType<typeof derniereFaite> = d && { ...d, n: e.lignes[d.i].series, chauffe: false }
  e.lignes.forEach((l, i) => l.chauffe?.faites.forEach((serie, k) => {
    if (!r || serie.le > r.serie.le) r = { i, k, n: l.chauffe!.prevues.length, serie, chauffe: true }
  }))
  return r
}

function versSuivant(e: EnCours, faites: SeanceFaite[], phase: 'serie' | 'repos', t: number, repos = 0): EnCours {
  const i = suivant(e)
  if (i < 0) { const { baisse: _, ...x } = e; return { ...x, phase: 'bilan', chrono: null } }
  const r = preremplir({ ...e, i, phase, chrono: null, finRepos: phase === 'repos' ? t + repos * 1000 : 0 }, faites)
  return r
}

/** La série en cours se déroule-t-elle toute seule ? Une distance non : seule la personne sait quand elle arrive. */
export const automatique = (e: EnCours) => e.mode === 'guide' && e.lignes[e.i].unite !== 'm'
const tempoMs = (e: EnCours) => (e.tempo ?? PREFERENCES.tempo) * 1000
/** Fin prévue de la série guidée, ou null si elle n'est pas lancée. */
export function finPrevue(e: EnCours): number | null {
  if (e.phase !== 'serie' || e.chrono === null || !automatique(e)) return null
  const l = e.lignes[e.i]
  return e.chrono + (l.unite === 's' ? aFaireIci(e).max * 1000 : totalRepetitions(e) * tempoMs(e))
}
/** Une série guidée fait les deux côtés, l'un après l'autre ou en alternant. */
export const totalRepetitions = (e: EnCours) => aFaireIci(e).max * (e.lignes[e.i].cote ? 2 : 1)
/** Répétitions terminées à cet instant, les deux côtés ensemble. */
export const repetitions = (e: EnCours, t: number) => (e.chrono === null ? 0 : Math.max(0, Math.min(totalRepetitions(e), Math.floor((t - e.chrono) / tempoMs(e) + 0.001))))
/** De quoi se préparer avant la série guidée. Dans un superset, d'un exercice à l'autre : le temps choisi pour changer. */
export const preparation = (e: EnCours): number => (justeAvant(e) ? (e.lignes[e.i].entre ?? ENTRE.depart) * 1000 : PREPARATION)
export const lancerGuide = (e: EnCours, t: number, ms = preparation(e)): EnCours => ({ ...e, chrono: t + ms })
/** On est en train de noter la série d'avant : la suivante ne part pas tout de suite. Ne raccourcit jamais l'attente. */
export const laisserLeTemps = (e: EnCours, t: number, ms = PREPARATION): EnCours => (automatique(e) && e.chrono !== null ? { ...e, chrono: Math.max(e.chrono, t + ms) } : e)

export function seriefinie(e: EnCours, faites: SeanceFaite[], t: number): EnCours {
  const l = e.lignes[e.i]
  const faitesAuTempo = l.unite === 'rep' && automatique(e) && e.chrono !== null ? repetitions(e, t) : null
  if (faitesAuTempo === 0) return { ...e, chrono: null }
  // Une répétition isolée n'est pas une paire. Garder la pause jusqu'à la décision.
  if (faitesAuTempo !== null && l.cote && faitesAuTempo % 2) return mettreEnPause(e, t)
  const nombre = e.chrono === null || l.unite === 'm' ? e.nombre
    : l.unite === 's' ? Math.max(1, Math.round((t - e.chrono) / 1000))
    : faitesAuTempo !== null ? faitesAuTempo / (l.cote ? 2 : 1) : e.nombre
  const fait = { poids: e.poids, nombre, le: t }, dernier = l.faites.length - 1
  const x = e.baisse ? { e: maj(e, e.i, { faites: l.faites.map((s, k) => (k === dernier ? { ...s, baisses: [...(s.baisses ?? []), fait] } : s)) }), chauffe: false } : noter(e, fait)
  const z = x.e.lignes[e.i], s = z.faites.at(-1)
  if (!x.chauffe && s && (s.baisses?.length ?? 0) < baissesDues(z, z.faites.length - 1)) return versBaisse(x.e, t)
  const repos = venir(x)?.repos ?? 0
  return versSuivant(x.e, faites, repos > 0 ? 'repos' : 'serie', t, repos)
}

/** Le temps de la pause reste lisible après fermeture. Aucune répétition
 * supplémentaire n'est déduite du temps passé à choisir. */
export function cotesAConfirmer(e: EnCours) {
  const l = e.lignes[e.i]
  if (!e.pause || e.phase !== 'serie' || l.unite !== 'rep' || !l.cote || !automatique(e)) return null
  const n = repetitions(e, e.pause)
  return n % 2 ? { total: n, cote: l.cote, paires: Math.floor(n / 2) } : null
}

export function confirmerCotes(e: EnCours, faites: SeanceFaite[], t: number, paires: number): EnCours {
  if (!cotesAConfirmer(e) || !Number.isInteger(paires) || paires < 0 || paires > 100) return e
  const reprise = { ...e, pause: null, chrono: null }
  return paires === 0 ? reprise : seriefinie({ ...reprise, nombre: paires }, faites, t)
}

/** On passe directement aux vraies séries. */
export const sauterEchauffement = (e: EnCours, faites: SeanceFaite[]): EnCours => {
  const c = e.lignes[e.i].chauffe
  return c ? preremplir({ ...maj(e, e.i, { chauffe: { ...c, prevues: c.prevues.slice(0, c.faites.length) } }), chrono: null }, faites) : e
}

export function reposFini(e: EnCours, t: number): EnCours {
  if (e.phase !== 'repos') return e
  // pour un exercice en secondes, les bips de fin de repos servent de départ
  let chrono = e.lignes[e.i].unite === 's' ? Math.max(e.finRepos, t - 1000) : null
  // guidé : la série part avec le dernier bip ; si l'app dormait à ce moment, on laisse le temps de se placer
  if (automatique(e)) chrono = t - e.finRepos < 1500 ? e.finRepos : t + PREPARATION
  if (automatique(e) && choisirPoids(e)) chrono = null
  return { ...e, phase: 'serie', chrono, finRepos: 0 }
}
/** En mode Guidé, on garde de quoi se mettre en place. */
export const passerRepos = (e: EnCours, t: number): EnCours =>
  e.phase !== 'repos' ? e : automatique(e) ? { ...e, finRepos: Math.min(e.finRepos, t + MISE_EN_PLACE) } : { ...e, phase: 'serie', chrono: null, finRepos: 0 }
export const changerRepos = (e: EnCours, s: number, t: number): EnCours => (e.phase === 'repos' ? { ...e, finRepos: Math.max(t, e.finRepos + s * 1000) } : e)
export const lancerChrono = (e: EnCours, t: number): EnCours => ({ ...e, chrono: t + MISE_EN_PLACE })

/** Ce qu'on peut changer dans une série déjà notée. */
export type Correction = Partial<Pick<Serie, 'poids' | 'nombre' | 'distance' | 'difficulte'>>
/** Ce qu'on peut corriger pendant le repos : la dernière série, ou toutes celles du tour qu'on vient de finir dans un superset. */
export function seriesDuTour(e: EnCours): { i: number; k: number; serie: Serie }[] {
  const d = derniereNotee(e)
  if (!d) return []
  const l = e.lignes[d.i]
  if (!l.groupe) return [d]
  return e.lignes.flatMap((x, i) => (x.groupe === l.groupe && x.faites.length && x.series - x.faites.length === l.series - l.faites.length ? [{ i, k: x.faites.length - 1, serie: x.faites[x.faites.length - 1] }] : []))
}
/** Superset : la série qu'on vient de finir, quand l'exercice suivant du tour s'enchaîne sans repos. On note ses répétitions sans attendre la fin du tour. */
export function justeAvant(e: EnCours): { i: number; k: number; serie: Serie } | null {
  const l = e.lignes[e.i], d = derniereFaite(e)
  if (e.phase !== 'serie' || e.baisse || !l.groupe || !d || d.chauffe || d.i === e.i) return null
  const x = e.lignes[d.i]
  return x.groupe === l.groupe && x.series - x.faites.length < l.series - l.faites.length ? { i: d.i, k: d.k, serie: d.serie } : null
}
/** Corrige une série, ou une de ses baisses (b : 1 ou 2). */
export const corrigee = (s: Serie, x: Correction, b = 0): Serie => (b ? { ...s, baisses: s.baisses?.map((y, k) => (k === b - 1 ? { ...y, ...x } : y)) } : { ...s, ...x })
/** Enlève une baisse ; la série et l'autre baisse restent. */
export const sansBaisse = ({ baisses = [], ...s }: Serie, b: number): Serie => { const l = baisses.filter((_, k) => k !== b - 1); return { ...s, ...(l.length && { baisses: l }) } }
export const enleverBaisse = (e: EnCours, d: { i: number; k: number }, b: number): EnCours => maj(e, d.i, { faites: e.lignes[d.i].faites.map((s, k) => (k === d.k ? sansBaisse(s, b) : s)) })
/** d : la série à corriger, la dernière notée si on ne dit rien. b : une de ses baisses. */
export const corriger = (e: EnCours, x: Correction, d: { i: number; k: number } | null = derniereNotee(e), b = 0): EnCours => {
  if (!d) return e
  const r = maj(e, d.i, { faites: e.lignes[d.i].faites.map((s, k) => (k === d.k ? corrigee(s, x, b) : s)) })
  // une baisse ne change rien à la série suivante
  if (b) return r
  // Sans charge programmée, la correction peut aussi servir à la série suivante.
  const l = r.lignes[d.i]
  return x.poids !== undefined && r.phase !== 'bilan' && r.i === d.i && !l.suivre && poidsProgramme(l, l.charge) === null
    ? { ...r, poids: poidsApres(l, d.k, x.poids) } : r
}

/** La remarque sur l'exercice qu'on vient de faire. */
export const annoter = (e: EnCours, texte: string, ou = derniereNotee(e)?.i): EnCours => ({ ...e, lignes: e.lignes.map((l, i) => (i === ou ? avecNote(l, texte) : l)) })

/** Écran touché trop tôt : la dernière série redevient à faire. */
export function pasFinie(e: EnCours): EnCours {
  const d = derniereFaite(e)
  if (!d) return e
  const c = e.lignes[d.i].chauffe
  // la dernière baisse seulement : le reste de la série est bien fait
  const n = d.serie.baisses?.length, b = d.serie.baisses?.at(-1)
  if (n && b) return { ...enleverBaisse(e, d, n), i: d.i, phase: 'serie', finRepos: 0, chrono: null, baisse: n, poids: b.poids, nombre: b.nombre }
  if (d.chauffe) return { ...maj(e, d.i, { chauffe: { ...c!, faites: c!.faites.slice(0, d.k) } }), i: d.i, phase: 'serie', finRepos: 0, chrono: null, poids: d.serie.poids, nombre: d.serie.nombre }
  return {
    ...maj(e, d.i, { faites: e.lignes[d.i].faites.filter((_, k) => k !== d.k) }),
    i: d.i, phase: 'serie', finRepos: 0, chrono: null, poids: d.serie.poids, nombre: d.serie.nombre,
  }
}

export const passerExercice = (e: EnCours, faites: SeanceFaite[], t: number): EnCours => versSuivant(maj(e, e.i, { passe: true }), faites, 'serie', t)
export const faireQuandMeme = (e: EnCours, i: number, faites: SeanceFaite[]): EnCours =>
  preremplir({ ...maj(e, i, { passe: false }), i, phase: 'serie', chrono: null, finRepos: 0 }, faites)

/** Au bilan, on repart du dernier exercice fait, même si les suivants ont été passés. */
export function cibleAjout(e: EnCours): number[] {
  const cible = e.phase === 'bilan' ? derniereNotee(e)?.i : e.i
  if (cible === undefined) return []
  const g = e.lignes[cible].groupe
  if (!g) return [cible]
  const actifs = e.lignes.flatMap((l, i) => l.groupe === g && !l.passe ? [i] : [])
  return actifs.length ? actifs : [cible]
}

export function ajouterSerie(e: EnCours, faites: SeanceFaite[]): EnCours {
  const indices = cibleAjout(e)
  if (!indices.length) return e
  const lignes = e.lignes.map((l, i) => indices.includes(i)
    ? { ...l, series: (e.phase === 'bilan' ? l.faites.length : l.series) + 1 } : l)
  const x = { ...e, lignes }
  return e.phase === 'bilan' ? faireQuandMeme(x, indices[0], faites) : x
}

/** Remplace l'exercice pour aujourd'hui. Les séries déjà faites restent notées sous l'ancien. */
export function remplacer(e: EnCours, l: Ligne, x: Exercice, faites: SeanceFaite[], conseil: Conseil | null = null): EnCours {
  const a = e.lignes[e.i]
  // pas encore échauffé : le nouvel exercice s'échauffe aussi
  const r = reprise(l, faites, e.depart)
  const nouvelle = echauffer({ ...l, ...r, ...(a.echauffement && enChauffe(a) && { echauffement: a.echauffement }), series: Math.max(1, a.series - a.faites.length), nom: x.nom, unite: x.unite, charge: x.charge, faites: [], passe: false, conseil: utile(conseil, r), ...(a.groupe && { groupe: a.groupe, repos: a.repos, ...(a.entre && { entre: a.entre }) }) }, x, faites)
  // l'ancien garde ses séries, hors du superset ; le nouveau finit les tours avec les autres
  const { groupe: _, ...seul } = a
  const garde: LigneEnCours[] = a.faites.length ? [{ ...seul, series: a.faites.length }] : []
  return preremplir({ ...e, lignes: [...e.lignes.slice(0, e.i), ...garde, nouvelle, ...e.lignes.slice(e.i + 1)], i: e.i + garde.length, chrono: null }, faites)
}

export const mettreEnPause = (e: EnCours, t: number): EnCours => (e.pause ? e : { ...e, pause: t })
/** Série guidée interrompue (appel, autre app) : on s'arrête, et elle recommencera avec la préparation. */
export const interrompre = (e: EnCours, t: number): EnCours => ({ ...e, pause: t, chrono: null })
/** Le poids de la prochaine série. S'il manquait sur la série qu'on vient de faire, il s'y note aussi. */
export function poidsSuivant(e: EnCours, poids: number | null): EnCours {
  const d = seriesDuTour(e).find((x) => x.i === e.i)
  return d?.serie.poids === null ? { ...corriger(e, { poids }, d), poids } : { ...e, poids }
}
export function reprendre(e: EnCours, t: number): EnCours {
  if (!e.pause) return e
  const d = t - e.pause
  return { ...e, pause: null, finRepos: e.finRepos && e.finRepos + d, chrono: e.chrono === null ? null : e.chrono + d }
}

/** Quand on revient d'un autre écran : le temps reprend où il était. Une série guidée coupée au milieu repart de sa préparation. */
export function revenirEnSeance(e: EnCours, t: number): EnCours {
  const x = reprendre(e, t)
  return e.pause && x.phase === 'serie' && x.chrono !== null && automatique(x) && !estCardio(x) ? { ...x, chrono: null } : x
}

/* ---- Fin et résumé ---- */
export const nombreSeries = (x: { exercices: ExerciceFait[] }) => x.exercices.reduce((n, e) => n + e.series.length, 0)
/** Le prévu vient de la séance enregistrée, même si le programme a changé depuis. */
export function bilanPartiel(f: SeanceFaite): string | null {
  if (!f.prevu || estCardio(f) || f.sport || f.course) return null
  const n = nombreSeries(f)
  return n < f.prevu.series ? `${n} série${n > 1 ? 's' : ''} sur ${f.prevu.series}` : null
}
export const faitesEnCours = (e: EnCours) => e.lignes.reduce((n, l) => n + l.faites.length, 0)

/** null si aucune série n'est notée : il n'y a rien à garder. */
export function terminer(e: EnCours, t: number, jours?: number): SeanceFaite | null {
  const exercices = e.lignes.filter((l) => l.faites.length).map((l) => ({ exercice: l.exercice, nom: l.nom, unite: l.unite, series: l.faites, ...lireNote(l.note), ...(l.chauffe?.faites.length && { echauffement: l.chauffe.faites }), ...(l.cote && { cote: l.cote }), ...(l.deux && { deux: true as const }), ...(l.place && { place: l.place }) }))
  if (!exercices.length) return null
  const derniere = finDe(derniereNotee(e)!.serie)
  // séance laissée ouverte : la fin est celle de la dernière série
  return { id: e.id, seance: e.seance, nom: e.nom, debut: e.debut, fin: t - derniere > TROU_MAX ? derniere : t, ressenti: null, exercices, ...(jours && { prevu: { series: e.lignes.reduce((n, l) => n + l.series, 0), jours } }) }
}

export function dureeSeance(f: SeanceFaite): number {
  // une course : le chrono, exactement
  if (f.course) return f.fin - f.debut
  // un sport : la durée donnée par la personne
  if (f.sport) return f.sport.minutes * 60_000
  // une seule longue série : sa durée est déjà connue
  if (estCardio(f)) return f.exercices.reduce((n, e) => n + e.series.reduce((x, s) => x + s.nombre * 1000, 0), 0)
  // Conserver l'ordre réel des supersets sans créer un tableau par série.
  const heures: number[] = []
  for (const e of f.exercices) {
    if (e.echauffement) for (const s of e.echauffement) heures.push(s.le)
    for (const s of e.series) {
      heures.push(s.le)
      if (s.baisses) for (const b of s.baisses) heures.push(b.le)
    }
  }
  heures.sort((a, b) => a - b)
  heures.push(f.fin)
  let precedent = f.debut, duree = 0
  for (const heure of heures) {
    duree += Math.min(TROU_MAX, Math.max(0, heure - precedent))
    precedent = heure
  }
  return duree
}

/** Volume = somme de (poids noté × répétitions), les baisses, les deux côtés et les deux haltères compris. Compté par bras, chaque bras porte le sien : on ne double qu'une fois. */
export function volumeDe(e: Pick<ExerciceFait, 'unite' | 'series' | 'cote' | 'deux'>): number {
  if (e.unite !== 'rep') return 0
  let total = 0
  for (const s of e.series) {
    total += (s.poids ?? 0) * s.nombre
    if (s.baisses) for (const b of s.baisses) total += (b.poids ?? 0) * b.nombre
  }
  return total * (e.cote ? 2 : 1) * (e.deux && e.cote !== 'bras' ? 2 : 1)
}
export const volume = (f: { exercices: ExerciceFait[] }): number => f.exercices.reduce((v, e) => v + volumeDe(e), 0)

/* ---- Relecture ---- */
const nombre = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const texte = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 200

/** Une baisse illisible est laissée de côté, jamais la série. */
const lireBaisses = (x: unknown): { baisses?: Baisse[] } => {
  const l = (Array.isArray(x) ? x : []).flatMap((b): Baisse[] => (b && (b.poids === null || poidsValide(b.poids)) && nombre(b.nombre, 0, 100_000) && nombre(b.le, 1, 1e14) ? [{ poids: b.poids, nombre: b.nombre, le: b.le }] : [])).slice(0, BAISSES)
  return l.length ? { baisses: l } : {}
}
function lireSeries(x: unknown): Serie[] | null {
  if (!Array.isArray(x)) return null
  const r: Serie[] = []
  for (const s of x) {
    if (!s || !(s.poids === null || poidsValide(s.poids)) || !nombre(s.nombre, 0, 100_000) || !nombre(s.le, 1, 1e14)) return null
    if (s.distance !== undefined && !nombre(s.distance, 1, 1_000_000)) return null
    r.push({ poids: s.poids, nombre: s.nombre, le: s.le, ...(s.distance !== undefined && { distance: s.distance }), ...(Number.isInteger(s.difficulte) && s.difficulte in DIFFICULTES && { difficulte: s.difficulte }), ...lireBaisses(s.baisses) })
  }
  return r
}
const unite = (x: unknown): x is Exercice['unite'] => x === 'rep' || x === 's' || x === 'm'

export function lireSeanceFaite(x: unknown): SeanceFaite | null {
  const f = x as SeanceFaite | null
  if (!f || typeof f !== 'object' || !texte(f.id) || !texte(f.seance) || !texte(f.nom) || !nombre(f.debut, 1, 1e14) || !nombre(f.fin, f.debut, 1e14)) return null
  if (!(f.ressenti === null || f.ressenti === 'facile' || f.ressenti === 'juste' || f.ressenti === 'dur') || !Array.isArray(f.exercices)) return null
  const exercices: ExerciceFait[] = []
  for (const e of f.exercices) {
    const series = e && lireSeries(e.series)
    // un exercice du programme d'essai de l'ancienne app : le vrai prend sa place, avec son nom
    const vrai = e && estPret(e.exercice) ? EXERCICES.find((x) => x.id === leVrai(e.exercice)) : undefined
    // un échauffement illisible est laissé de côté, jamais la séance
    const chauffe = e?.echauffement === undefined ? null : lireSeries(e.echauffement)
    if (!series || !texte(e.exercice) || !texte(e.nom) || !unite(e.unite)) return null
    exercices.push({ exercice: vrai?.id ?? e.exercice, nom: vrai?.nom ?? e.nom, unite: e.unite, series, ...lireNote(e.note), ...((e.cote === 'jambe' || e.cote === 'bras' || e.cote === 'cote') && { cote: e.cote }), ...(e.deux === true && { deux: true as const }), ...(texte(e.place) && { place: e.place }), ...(chauffe?.length && { echauffement: chauffe }) })
  }
  const c = f.course
  if (c !== undefined && !(c && (c.qui === 'femmes' || c.qui === 'hommes') && (c.division === 'open' || c.division === 'pro') && typeof c.maison === 'boolean')) return null
  // une séance de sport n'a que ça : illisible, on ne fait pas semblant
  const sport = f.sport === undefined ? null : lireSport(f.sport)
  if ((f.seance === SPORT) !== !!sport) return null
  const prevu = f.prevu && nombre(f.prevu.series, 1, 1000) && nombre(f.prevu.jours, 1, 7) ? f.prevu : null
  return { id: f.id, seance: f.seance, nom: f.nom, debut: f.debut, fin: f.fin, ressenti: f.ressenti, exercices, ...(prevu && { prevu: { series: prevu.series, jours: prevu.jours } }), ...(c && { course: { qui: c.qui, division: c.division, maison: c.maison } }), ...(sport && { sport }) }
}

/* ---- Textes ---- */
export const texteNombre = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',')
/** 45 s, 20 min, 4 min 30 */
export const texteSecondes = (s: number) => (s < 120 ? `${texteNombre(s)}\u00a0s` : `${Math.floor(s / 60)}\u00a0min${Math.round(s % 60) ? `\u00a0${String(Math.round(s % 60)).padStart(2, '0')}` : ''}`)
export const texteDistance = (m: number) => `${texteNombre(m / 1000)}\u00a0km`
const U = { rep: '', s: '\u00a0s', m: '\u00a0m' }
/** 22,5 kg, ou 2 × 22,5 kg quand on en prend un dans chaque main. */
export const texteKilos = (kg: number, deux?: boolean) => `${deux ? '2\u00a0×\u00a0' : ''}${texteNombre(kg)}\u00a0kg`
/** 60 kg × 10, 10, 8, avec deux haltères 2 × 15 kg × 10 — ou une entrée par poids s'il a changé. Un drop set : 20 kg × 10, puis 16 kg × 8. */
export function texteSeries(series: Serie[], u: Exercice['unite'], deux?: boolean): string {
  if (u === 's' && series.some((s) => s.nombre >= 120 || s.distance)) return series.map((s) => texteSecondes(s.nombre) + (s.distance ? `, ${texteDistance(s.distance)}` : '')).join(', ')
  const kilos = (p: number | null) => (p !== null ? `${texteKilos(p, deux)}\u00a0×\u00a0` : '')
  const g: { poids: number | null; n: number[]; fin: string }[] = []
  for (const s of series) {
    const d = g[g.length - 1], fin = (s.baisses ?? []).map((b) => `, puis ${kilos(b.poids)}${texteNombre(b.nombre)}`).join('')
    if (d && d.poids === s.poids && !d.fin) { d.n.push(s.nombre); d.fin = fin }
    else g.push({ poids: s.poids, n: [s.nombre], fin })
  }
  return g.map((x) => `${kilos(x.poids)}${x.n.map(texteNombre).join(', ')}${U[u]}${x.fin}`).map((x, i, l) => (i ? `${l[i - 1].includes(', puis ') ? '\u00a0; ' : ' puis '}${x}` : x)).join('')
}
export function texteDuree(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000))
  return m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}`
}
export const horloge = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
