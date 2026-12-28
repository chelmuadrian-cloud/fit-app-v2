import { comparables, complete, meilleure, totalDe } from './course'
import type { SeanceFaite } from './seance'
import { dureeSeance, estCardio, nombreSeries } from './seance'
import { estSport } from './sport'

/* ---- Les points : toujours recalculés depuis les séances, jamais enregistrés ---- */
export const POINTS = { seance: 10, serie: 1, record: 10, semaine: 20, cardio: 5, sport: 10 }
/** Une séance de sport : 10 points, plus 1 par 5 minutes, 30 au plus. À peu près autant qu'une séance de musculation. */
export const pointsSport = (minutes: number) => Math.min(30, POINTS.sport + Math.floor(minutes / 5))
export const DUREE_MIN = 15 * 60_000
export const DUREE_CARDIO = 10 * 60_000
/** Séances faites avant la version 0.8 : le nombre de jours prévus n'était pas noté. */
const JOURS_PAR_DEFAUT = 3

export type Gain = { seance: number; series: number; records: number; semaine: number; total: number; refus: '' | 'courte' | 'incomplete' | 'jour' | 'cardio' | 'cardios' }

const jour = (t: number) => new Date(new Date(t).setHours(0, 0, 0, 0))
const cleJour = (t: number) => jour(t).getTime()
/** Le lundi de la semaine. */
const cleSemaine = (t: number) => {
  const d = jour(t)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

/** Ce que rapporte chaque séance. Une seule compte par jour : celle qui rapporte le plus. Le cardio a ses propres points, plus petits, une fois par jour aussi. */
export function gains(h: SeanceFaite[]): Map<string, Gain> {
  const r = new Map<string, Gain>()
  const meilleurs = new Map<string, number>()
  const parJour = new Map<number, SeanceFaite>()
  const ordre = [...h].sort((a, b) => a.debut - b.debut)
  const cardios = new Map<number, SeanceFaite>()
  const rien = { seance: 0, series: 0, records: 0, semaine: 0, total: 0 }
  const concourir = (f: SeanceFaite, g: Gain) => {
    r.set(f.id, g)
    if (g.refus) return
    const autre = parJour.get(cleJour(f.debut))
    const perdante = !autre ? null : r.get(autre.id)!.total >= g.total ? f : autre
    if (perdante) r.set(perdante.id, { ...rien, refus: 'jour' })
    if (perdante !== f) parJour.set(cleJour(f.debut), f)
  }
  for (const f of ordre) {
    if (estCardio(f)) {
      const refus = dureeSeance(f) < DUREE_CARDIO ? 'cardio' : cardios.has(cleJour(f.debut)) ? 'cardios' : ''
      r.set(f.id, refus ? { ...rien, refus } : { ...rien, seance: POINTS.cardio, total: POINTS.cardio, refus })
      if (!refus) cardios.set(cleJour(f.debut), f)
      continue
    }
    if (estSport(f)) {
      // une séance par jour, salle ou sport : celle qui rapporte le plus
      const n = dureeSeance(f) < DUREE_MIN ? 0 : pointsSport(f.sport!.minutes)
      concourir(f, n ? { ...rien, seance: POINTS.sport, series: n - POINTS.sport, total: n, refus: '' } : { ...rien, refus: 'courte' })
      continue
    }
    let records = 0
    const vus = new Map<string, number>()
    for (const e of f.exercices) {
      for (const s of e.series) {
        const cle = `${e.exercice}|${s.poids !== null && e.unite === 'rep' ? 'kg' : e.unite}`
        vus.set(cle, Math.max(vus.get(cle) ?? 0, cle.endsWith('kg') ? s.poids! : s.nombre))
      }
    }
    for (const [cle, v] of vus) {
      const avant = meilleurs.get(cle)
      // la première fois sert de départ : ce n'est pas encore un record
      if (avant !== undefined && v > avant && !f.course) records++
      meilleurs.set(cle, Math.max(avant ?? 0, v))
    }
    // une course a un seul record : son temps
    if (f.course && complete(f)) {
      const m = meilleure(comparables(f.course, h, f.debut))
      if (m && totalDe(f) < totalDe(m)) records++
    }
    const n = nombreSeries(f)
    const refus = dureeSeance(f) < DUREE_MIN ? 'courte' : f.prevu && n * 2 < f.prevu.series ? 'incomplete' : ''
    const g: Gain = refus
      ? { seance: 0, series: 0, records: 0, semaine: 0, total: 0, refus }
      : { seance: POINTS.seance, series: n * POINTS.serie, records: records * POINTS.record, semaine: 0, total: 0, refus }
    g.total = g.seance + g.series + g.records
    concourir(f, g)
  }
  const semaines = new Map<number, { n: number; donne: boolean }>()
  // du cardio ne remplace pas une séance, sauf si la semaine n'est faite que de cardio
  for (const f of [...parJour.values(), ...[...cardios.values()].filter((x) => x.prevu)].sort((a, b) => a.debut - b.debut)) {
    const c = cleSemaine(f.debut), s = semaines.get(c) ?? { n: 0, donne: false }
    s.n++
    if (!s.donne && s.n >= (f.prevu?.jours ?? JOURS_PAR_DEFAUT)) {
      s.donne = true
      const g = r.get(f.id)!
      r.set(f.id, { ...g, semaine: POINTS.semaine, total: g.total + POINTS.semaine })
    }
    semaines.set(c, s)
  }
  return r
}
export const totalGagne = (h: SeanceFaite[]) => [...gains(h).values()].reduce((n, g) => n + g.total, 0)

export const REFUS: Record<Exclude<Gain['refus'], ''>, string> = {
  courte: 'Pas de points : la séance a duré moins de 15 minutes.',
  incomplete: 'Pas de points : moins de la moitié des séries prévues.',
  jour: 'Pas de points : une seule séance compte par jour.',
  cardio: 'Pas de points : le cardio compte à partir de 10 minutes.',
  cardios: 'Pas de points : un seul cardio compte par jour.',
}

/* ---- Les étoiles : selon les points gagnés, même dépensés ---- */
export const ETOILES = [0, 300, 900, 2000, 4000]
export const etoiles = (total: number) => ETOILES.filter((x) => total >= x).length

/* ---- La boutique : prix fixes, rien au hasard. Un identifiant publié ne change jamais. ---- */
export type Article = { id: string; nom: string; prix: number }
export const OBJETS: Article[] = [
  { id: 'gourde', nom: 'Gourde', prix: 20 },
  { id: 'tapis', nom: 'Tapis de sol', prix: 40 },
  { id: 'balle', nom: 'Balle lestée', prix: 60 },
  { id: 'kettlebells', nom: 'Kettlebells', prix: 100 },
  { id: 'banc', nom: 'Banc', prix: 150 },
  { id: 'lumieres', nom: 'Lumières', prix: 200 },
  { id: 'miroir', nom: 'Miroir', prix: 250 },
  { id: 'rack', nom: 'Rack à haltères', prix: 350 },
  { id: 'cage', nom: 'Cage à squat', prix: 500 },
]
export type Habit = Article & { ou: 'haut' | 'bas'; couleur: string }
const NOIR = '#1e2126'
export const HABITS: Habit[] = [
  { id: 'haut-noir', ou: 'haut', nom: 'Noir', prix: 0, couleur: NOIR },
  { id: 'haut-blanc', ou: 'haut', nom: 'Blanc', prix: 60, couleur: '#e9eef0' },
  { id: 'haut-gris', ou: 'haut', nom: 'Gris', prix: 60, couleur: '#7d8893' },
  { id: 'haut-bleu', ou: 'haut', nom: 'Bleu', prix: 80, couleur: '#1d3f63' },
  { id: 'haut-rouge', ou: 'haut', nom: 'Rouge', prix: 80, couleur: '#8d2f3a' },
  { id: 'bas-noir', ou: 'bas', nom: 'Noir', prix: 0, couleur: NOIR },
  { id: 'bas-gris', ou: 'bas', nom: 'Gris', prix: 60, couleur: '#5b6570' },
  { id: 'bas-kaki', ou: 'bas', nom: 'Kaki', prix: 60, couleur: '#5a5f3c' },
  { id: 'bas-bleu', ou: 'bas', nom: 'Bleu', prix: 80, couleur: '#1d3f63' },
  { id: 'bas-rouge', ou: 'bas', nom: 'Rouge', prix: 80, couleur: '#8d2f3a' },
]

/** Le prix payé est gardé : changer un prix plus tard ne touche pas aux achats déjà faits. */
export type Achat = { id: string; prix: number; le: number }
export type Boutique = { achats: Achat[]; haut: string; bas: string }
export const BOUTIQUE_VIDE: Boutique = { achats: [], haut: 'haut-noir', bas: 'bas-noir' }

export const solde = (h: SeanceFaite[], b: Boutique) => Math.max(0, totalGagne(h) - b.achats.reduce((n, a) => n + a.prix, 0))
export const possede = (b: Boutique, id: string) => id === 'haut-noir' || id === 'bas-noir' || b.achats.some((a) => a.id === id)

/** Achète, et porte tout de suite un habit. Sans assez de points, ou déjà acheté : rien ne change. */
export function acheter(b: Boutique, x: Article | Habit, h: SeanceFaite[], t: number): Boutique {
  if (possede(b, x.id) || solde(h, b) < x.prix) return b
  const suite = { ...b, achats: [...b.achats, { id: x.id, prix: x.prix, le: t }] }
  return 'ou' in x ? porter(suite, x) : suite
}
export const porter = (b: Boutique, x: Habit): Boutique => (possede(b, x.id) ? { ...b, [x.ou]: x.id } : b)

/** Restaurer une sauvegarde n'enlève jamais un achat : les deux listes s'additionnent. */
export const reunir = (a: Boutique, b: Boutique): Boutique => ({ ...b, achats: [...b.achats, ...a.achats.filter((x) => !b.achats.some((y) => y.id === x.id))] })

/** Ce que la 3D doit montrer. */
export const decor = (b: Boutique) => {
  const couleur = (id: string) => HABITS.find((x) => x.id === id)?.couleur ?? NOIR
  return { objets: OBJETS.filter((o) => possede(b, o.id)).map((o) => o.id), haut: couleur(b.haut), bas: couleur(b.bas) }
}

export function lireBoutique(x: unknown): Boutique | null {
  if (x == null) return BOUTIQUE_VIDE
  const b = x as Boutique
  const id = (y: unknown): y is string => typeof y === 'string' && /^[a-z-]{1,40}$/.test(y)
  if (typeof b !== 'object' || !Array.isArray(b.achats) || !id(b.haut) || !id(b.bas)) return null
  const achats: Achat[] = []
  for (const a of b.achats) {
    if (!a || !id(a.id) || !(Number.isFinite(a.prix) && a.prix >= 0) || !Number.isFinite(a.le)) return null
    if (!achats.some((y) => y.id === a.id)) achats.push({ id: a.id, prix: a.prix, le: a.le })
  }
  return { achats, haut: b.haut, bas: b.bas }
}
