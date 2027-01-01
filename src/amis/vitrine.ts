/**
 * Ce qu'une personne montre à ses amis. Partagé entre l'app, qui le prépare, et le serveur, qui le relit champ par champ :
 * ce qui n'est pas dans cette liste n'est jamais gardé, même si une app l'envoie.
 * Jamais dedans : l'endroit, les poids d'une séance, les notes, les gênes, l'âge, la taille, le poids, le nom d'une séance ou d'un exercice créé.
 */
export const VITRINE_MAX = 8000
export const SEANCES_VUES = 5
export type Choix = { jours: boolean; exercices: boolean; sports: boolean; carte: boolean }
export const CHOIX: Choix = { jours: true, exercices: true, sports: true, carte: true }
export type Visibilite = { cache: boolean; choix: Choix; revision: number }
export function lireChoix(x: unknown): Choix | null {
  if (!x || typeof x !== 'object') return null
  const { jours, exercices, sports, carte } = x as Choix
  return typeof jours === 'boolean' && typeof exercices === 'boolean' && typeof sports === 'boolean' && typeof carte === 'boolean'
    ? { jours, exercices, sports, carte } : null
}

/** jour : 'AAAA-MM-JJ'. moment : seulement pour la salle. exos : [exercice du catalogue ou « perso », nombre de séries]. */
export type SeanceVue = { cle: string; jour?: string; moment?: 'matin' | 'midi' | 'soir'; quoi: string; genre?: string; minutes?: number; metres?: number; exos?: [string, number][] }
export type LookVu = { perso: 'h' | 'f'; peau: number; cheveux: string; teinte: string; haut: string; chaut: string; bas: string; cbas: string; pieds: string; cpieds: string; acc: [string, string][] }
export type BulleVue = { c: string | null; contour: '' | 'simple' | 'or'; symbole: string }
export type Vitrine = {
  v: 1
  look: LookVu; pose: string; materiel: string[]; bulle: BulleVue
  /** Où l'on est sur la carte : la dernière séance. null : ne se montre pas sur la carte. */
  carte: { lieu: string; geste: string } | null
  /** Le jour de la dernière séance, pour le canapé après une semaine de repos. */
  dernier: string | null
  seances: SeanceVue[]
  etoiles: number; total: number
  /** [identifiant, jour] ; tous les trophées gagnés, squat compris. */
  trophees: [string, string][]
}

const mot = (x: unknown, max = 24): x is string => typeof x === 'string' && x.length <= max && /^[a-z0-9-]*$/.test(x)
const nom = (x: unknown, max = 24) => (mot(x, max) ? x : '')
const jour = (x: unknown): x is string => typeof x === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x)
const entier = (x: unknown, max: number): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max
const liste = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : [])
const objet = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})

function lireSeance(x: unknown): SeanceVue[] {
  const s = objet(x)
  if (!mot(s.cle) || !s.cle || !mot(s.quoi, 12) || !s.quoi) return []
  const exos = liste(s.exos, 12).filter((e): e is [string, number] => Array.isArray(e) && mot(e[0], 40) && !!e[0] && entier(e[1], 99)).map(([a, b]): [string, number] => [a.startsWith('perso') ? 'perso' : a, b])
  return [{
    cle: s.cle, ...(jour(s.jour) && { jour: s.jour }), ...((s.moment === 'matin' || s.moment === 'midi' || s.moment === 'soir') && s.quoi === 'salle' && { moment: s.moment }), quoi: s.quoi,
    ...(mot(s.genre, 16) && s.genre && { genre: s.genre }), ...(entier(s.minutes, 1440) && { minutes: s.minutes }), ...(entier(s.metres, 1_000_000) && { metres: s.metres }), ...(exos.length && { exos }),
  }]
}
/** Relit une vitrine, champ par champ. null : ce n'en est pas une. */
export function lireVitrine(x: unknown, choix: Choix = CHOIX): Vitrine | null {
  const o = objet(x)
  if (o.v !== 1) return null
  const l = objet(o.look), b = objet(o.bulle), c = objet(o.carte)
  if (l.perso !== 'h' && l.perso !== 'f') return null
  return {
    v: 1,
    look: { perso: l.perso, peau: entier(l.peau, 30) ? l.peau : 3, cheveux: nom(l.cheveux), teinte: nom(l.teinte), haut: nom(l.haut), chaut: nom(l.chaut), bas: nom(l.bas), cbas: nom(l.cbas), pieds: nom(l.pieds), cpieds: nom(l.cpieds), acc: liste(l.acc, 8).filter((a): a is [string, string] => Array.isArray(a) && mot(a[0]) && !!a[0] && mot(a[1])).map(([i, t]): [string, string] => [i, t]) },
    pose: nom(o.pose), materiel: liste(o.materiel, 12).filter((m): m is string => mot(m) && !!m),
    bulle: { c: mot(b.c) && b.c ? b.c : null, contour: b.contour === 'simple' || b.contour === 'or' ? b.contour : '', symbole: nom(b.symbole) },
    carte: !choix.carte || !mot(c.lieu, 12) || !c.lieu ? null : (c.lieu === 'salle' ? choix.exercices : choix.sports)
      ? { lieu: c.lieu, geste: nom(c.geste) } : { lieu: 'salle', geste: 'droit' },
    dernier: choix.jours && jour(o.dernier) ? o.dernier : null,
    seances: liste(o.seances, SEANCES_VUES).flatMap(lireSeance).flatMap((s) => {
      if (!choix.sports && s.quoi !== 'salle') return []
      if (!choix.jours) { delete s.jour; delete s.moment }
      if (!choix.exercices) delete s.exos
      return [s]
    }),
    etoiles: entier(o.etoiles, 5) ? o.etoiles : 1, total: entier(o.total, 100_000) ? o.total : 0,
    trophees: choix.jours ? liste(o.trophees, 80).filter((t): t is [string, string] => Array.isArray(t) && typeof t[0] === 'string' && /^[a-z0-9.-]{1,40}$/.test(t[0]) && !/^but-poids/.test(t[0]) && jour(t[1])).map(([i, j]): [string, string] => [i, j]) : [],
  }
}
