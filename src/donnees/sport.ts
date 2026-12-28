/**
 * « Mon sport » : une séance notée en quelques touches, sans exercices ni séries. Elle se garde comme une séance faite,
 * avec ce nom de séance et ce qui suit dans « sport ». Rien n'est vérifié : on se fait confiance entre amis.
 */
import { nouvelId } from './programme'
import type { SeanceFaite } from './seance'
import { debutJour, lundi, numeroJour, plusJours } from './semaine'

export const SPORT = 'sport'
export const estSport = (f: { seance: string }) => f.seance === SPORT
/** Les noms des genres. Les clés ne changent jamais : elles sont dans les séances gardées. */
export const GENRES = { entrainement: 'Entraînement', match: 'Match', loisir: 'Loisir', footing: 'Footing', fractionne: 'Fractionné', course: 'Course', sortie: 'Sortie', trajet: 'Trajet', seance: 'Séance' } as const
export type Genre = keyof typeof GENRES
/** genres : le premier est proposé. metres : la distance a un sens. Les clés ne changent jamais. */
export const SPORTS = {
  basket: { nom: 'Basket', genres: ['entrainement', 'match', 'loisir'], minutes: 90, metres: false },
  foot: { nom: 'Foot', genres: ['entrainement', 'match', 'loisir'], minutes: 90, metres: false },
  unihockey: { nom: 'Unihockey', genres: ['entrainement', 'match', 'loisir'], minutes: 90, metres: false },
  course: { nom: 'Course', genres: ['footing', 'fractionne', 'course'], minutes: 45, metres: true },
  velo: { nom: 'Vélo', genres: ['sortie', 'trajet', 'course'], minutes: 120, metres: true },
  raquettes: { nom: 'Raquettes', genres: ['sortie'], minutes: 150, metres: true },
  autre: { nom: 'Autre', genres: ['seance'], minutes: 60, metres: true },
} as const satisfies Record<string, { nom: string; genres: readonly Genre[]; minutes: number; metres: boolean }>
export type QuelSport = keyof typeof SPORTS
export const LES_SPORTS = Object.keys(SPORTS) as QuelSport[]
export const MINUTES = { min: 5, max: 900, pas: 15 }
export const RYTHME = { min: 1, max: 7 }
export const TITRE_MAX = 25

/** titre : seulement pour « Autre », le nom donné par la personne. */
export type UnSport = { quoi: QuelSport; genre: Genre; minutes: number; metres?: number; titre?: string }
/** Un sport qui revient chaque semaine. jour : 0 = lundi. le : quand il a été posé, pour ne rien demander d'avant. */
export type CaseSport = { id: string; jour: number; le: number; sport: UnSport }
/** principal : null tant que la personne n'a pas choisi. rythme : combien de fois par semaine elle veut bouger. passees : les jours prévus où elle a dit « pas fait ». */
export type MonSport = { mode: 'salle' | 'sport'; principal: QuelSport | null; rythme: number; plan: CaseSport[]; passees: string[] }
export const SPORT_VIDE: MonSport = { mode: 'salle', principal: null, rythme: 1, plan: [], passees: [] }

export const sportDe = (quoi: QuelSport): UnSport => ({ quoi, genre: SPORTS[quoi].genres[0], minutes: SPORTS[quoi].minutes })
export const nomSport = (s: Pick<UnSport, 'quoi' | 'titre'>) => s.titre || SPORTS[s.quoi].nom
/** « Basket, match ». Un sport qui n'a qu'un genre se passe de le dire. */
export const nomComplet = (s: Pick<UnSport, 'quoi' | 'titre' | 'genre'>) => (SPORTS[s.quoi].genres.length > 1 ? `${nomSport(s)}, ${GENRES[s.genre].toLowerCase()}` : nomSport(s))

/** Le genre seul, ou rien si ce sport n'en a qu'un. */
export const nomGenre = (s: Pick<UnSport, 'quoi' | 'genre'>) => (SPORTS[s.quoi].genres.length > 1 ? GENRES[s.genre] : '')

/** Une séance de sport. Aujourd'hui, elle vient de finir ; un autre jour, on ne connaît pas l'heure et on n'en invente pas : midi, jamais montré. */
export function noterSport(sport: UnSport, jour: number, t: number, rythme: number, id = nouvelId()): SeanceFaite {
  const ce = debutJour(jour) === debutJour(t), d = new Date(debutJour(jour))
  d.setHours(12)
  const debut = ce ? Math.max(debutJour(t), t - sport.minutes * 60_000) : d.getTime()
  return { id, seance: SPORT, nom: nomSport(sport), debut, fin: Math.max(debut, ce ? t : debut + sport.minutes * 60_000), ressenti: null, exercices: [], prevu: { series: 1, jours: rythme }, sport }
}
export const corrigerSport = (f: SeanceFaite, x: Partial<UnSport>): SeanceFaite => {
  const { metres, titre, ...s } = { ...f.sport!, ...x }
  const sport: UnSport = { ...s, ...(metres && { metres }), ...(titre?.trim() && { titre }) }
  return { ...f, nom: nomSport(sport), sport }
}

/* ---- La semaine ---- */
export const poserChaqueSemaine = (m: MonSport, sport: UnSport, jour: number, t: number): MonSport => ({ ...m, plan: [...m.plan, { id: nouvelId(), jour, le: t, sport }].sort((a, b) => a.jour - b.jour) })
export const enleverChaqueSemaine = (m: MonSport, id: string): MonSport => ({ ...m, plan: m.plan.filter((c) => c.id !== id) })
const memeSport = (a: UnSport, b: UnSport) => a.quoi === b.quoi && (a.titre ?? '') === (b.titre ?? '')
const cle = (c: CaseSport, jour: number) => `${c.id}|${debutJour(jour)}`

export type JourSport = { t: number; faites: SeanceFaite[]; prevues: CaseSport[] }
/** Les sept jours de la semaine de t : ce qui est fait, et ce qui reste prévu. Une séance de salle compte aussi comme faite. */
export function semaineSport(m: MonSport, h: SeanceFaite[], t: number): JourSport[] {
  const debut = lundi(t)
  return Array.from({ length: 7 }, (_, i) => {
    const j = plusJours(debut, i), faites = h.filter((f) => debutJour(f.debut) === j).sort((a, b) => a.debut - b.debut)
    return { t: j, faites, prevues: m.plan.filter((c) => c.jour === i && debutJour(c.le) <= j && !m.passees.includes(cle(c, j)) && !faites.some((f) => f.sport && memeSport(f.sport, c.sport))) }
  })
}
/** Ce qui était prévu aujourd'hui, ou ces six derniers jours, et qui n'a pas de réponse. Le plus récent d'abord. */
export function aConfirmer(m: MonSport, h: SeanceFaite[], t: number): { c: CaseSport; jour: number } | null {
  for (let i = 0; i < 7; i++) {
    const j = plusJours(t, -i), n = numeroJour(j)
    const c = m.plan.find((x) => x.jour === n && debutJour(x.le) <= j && !m.passees.includes(cle(x, j)) && !h.some((f) => f.sport && debutJour(f.debut) === j && memeSport(f.sport, x.sport)))
    if (c) return { c, jour: j }
  }
  return null
}
/** « Pas fait » : on ne redemande plus. Les vieilles réponses s'en vont. */
export const passer = (m: MonSport, c: CaseSport, jour: number, t: number): MonSport => ({ ...m, passees: [...m.passees.filter((x) => Number(x.split('|')[1]) > plusJours(t, -15)), cle(c, jour)] })
/** Le prochain rendez-vous, à partir de demain. */
export function prochainSport(m: MonSport, t: number): { c: CaseSport; jour: number } | null {
  for (let i = 1; i <= 7; i++) {
    const j = plusJours(t, i), c = m.plan.find((x) => x.jour === numeroJour(j))
    if (c) return { c, jour: j }
  }
  return null
}

/* ---- Les heures ---- */
export const minutesSport = (h: SeanceFaite[]) => h.reduce((n, f) => n + (f.sport?.minutes ?? 0), 0)
/** Les n dernières semaines, de la plus ancienne à celle de t. */
export function parSemaine(h: SeanceFaite[], t: number, n: number): { le: number; minutes: number }[] {
  const l = h.filter(estSport)
  return Array.from({ length: n }, (_, i) => {
    const le = plusJours(lundi(t), -7 * (n - 1 - i)), fin = plusJours(le, 7)
    return { le, minutes: minutesSport(l.filter((f) => f.debut >= le && f.debut < fin)) }
  })
}
/** Un total par sport, le plus pratiqué d'abord. */
export function parSport(h: SeanceFaite[]): { nom: string; quoi: QuelSport; seances: number; minutes: number; metres: number }[] {
  const r = new Map<string, { nom: string; quoi: QuelSport; seances: number; minutes: number; metres: number }>()
  for (const { sport: s } of h) {
    if (!s) continue
    const nom = nomSport(s), a = r.get(nom) ?? { nom, quoi: s.quoi, seances: 0, minutes: 0, metres: 0 }
    r.set(nom, { ...a, seances: a.seances + 1, minutes: a.minutes + s.minutes, metres: a.metres + (s.metres ?? 0) })
  }
  return [...r.values()].sort((a, b) => b.minutes - a.minutes)
}
export const texteMinutes = (m: number) => (m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${String(m % 60).padStart(2, '0')}` : ''}`)

/* ---- Relecture ---- */
const entre = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
export function lireSport(x: unknown): UnSport | null {
  const s = x as UnSport | null
  if (!s || typeof s !== 'object' || !Object.hasOwn(SPORTS, s.quoi) || !Object.hasOwn(GENRES, s.genre) || !entre(s.minutes, 1, 6000)) return null
  if (s.metres !== undefined && !entre(s.metres, 1, 1_000_000)) return null
  return { quoi: s.quoi, genre: s.genre, minutes: s.minutes, ...(s.metres !== undefined && { metres: s.metres }), ...(typeof s.titre === 'string' && s.titre.trim() && { titre: s.titre.slice(0, TITRE_MAX) }) }
}
export function lireMonSport(x: unknown): MonSport | null {
  if (x == null) return SPORT_VIDE
  const m = x as MonSport
  if (typeof m !== 'object' || (m.mode !== 'salle' && m.mode !== 'sport') || !(m.principal === null || Object.hasOwn(SPORTS, m.principal)) || !Number.isInteger(m.rythme) || !entre(m.rythme, RYTHME.min, RYTHME.max) || !Array.isArray(m.plan) || !Array.isArray(m.passees)) return null
  const plan: CaseSport[] = []
  for (const c of m.plan) {
    const sport = c && lireSport(c.sport)
    if (!sport || typeof c.id !== 'string' || !/^[a-z0-9]+$/.test(c.id) || !Number.isInteger(c.jour) || !entre(c.jour, 0, 6) || !entre(c.le, 1, 1e14)) return null
    plan.push({ id: c.id, jour: c.jour, le: c.le, sport })
  }
  return { mode: m.mode, principal: m.principal, rythme: m.rythme, plan, passees: m.passees.filter((p) => typeof p === 'string') }
}
