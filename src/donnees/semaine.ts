import { MUSCLES, SANS_AVIS, type Catalogue, type Muscle } from './exercices'
import type { Profil } from './profil'
import { nouvelId, type Programme, type Seance } from './programme'
import { CARDIO, estCardio, type SeanceFaite } from './seance'
import { estSport } from './sport'

/**
 * Une chose posée sur un jour de la semaine type (0 = lundi) : une séance, ou du cardio sur une machine.
 * le : date à laquelle elle a été posée, pour ne pas dire « pas faite » d'un jour d'avant.
 */
export type Case = { id: string; jour: number; le: number } & ({ seance: string } | { cardio: string; minutes: number })
export const JOURS_SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const
export const CARDIO_MINUTES = { min: 5, max: 180, pas: 5 }

/* ---- Dates : une semaine commence le lundi, à l'heure du téléphone ---- */
export const debutJour = (t: number) => new Date(t).setHours(0, 0, 0, 0)
export const numeroJour = (t: number) => (new Date(t).getDay() + 6) % 7
/** Ajoute des jours sans se tromper aux changements d'heure. */
export function plusJours(t: number, n: number): number {
  const d = new Date(debutJour(t))
  d.setDate(d.getDate() + n)
  return d.getTime()
}
export const lundi = (t: number) => plusJours(t, -numeroJour(t))

/* ---- Poser et enlever ---- */
export const joursDe = (p: Programme, quoi: { seance: string } | { cardio: string }): number[] =>
  p.plan.filter((c) => ('seance' in quoi ? 'seance' in c && c.seance === quoi.seance : 'cardio' in c && c.cardio === quoi.cardio)).map((c) => c.jour).sort((a, b) => a - b)

/** Une séance ne se pose qu'une fois par jour. */
export function poserSeance(p: Programme, seance: string, jour: number, oui: boolean, t: number): Programme {
  const plan = p.plan.filter((c) => !('seance' in c && c.seance === seance && c.jour === jour))
  if (!oui) return { ...p, plan }
  return plan.length < p.plan.length ? p : { ...p, plan: [...plan, { id: nouvelId(), jour, le: t, seance }] }
}
/** Une machine garde la même durée tous ses jours. Sans jour, elle quitte la semaine. */
export function poserCardio(p: Programme, cardio: string, minutes: number, jours: number[], t: number): Programme {
  const avant = p.plan.filter((c) => 'cardio' in c && c.cardio === cardio)
  const reste = p.plan.filter((c) => !avant.includes(c))
  return { ...p, plan: [...reste, ...jours.map((jour): Case => ({ id: nouvelId(), le: t, ...avant.find((c) => c.jour === jour), jour, cardio, minutes }))] }
}
export const enleverCase = (p: Programme, id: string): Programme => ({ ...p, plan: p.plan.filter((c) => c.id !== id) })

/** Des jours espacés, avec le dimanche libre tant que c'est possible. */
export const repartir = (n: number): number[] =>
  [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]][n] ?? Array.from({ length: n }, (_, i) => i % 7)
/** Pose toutes les séances qui ont des exercices. Le cardio déjà posé reste. */
export function proposerJours(p: Programme, t: number): Programme {
  const s = p.seances.filter((x) => x.exercices.length)
  const jours = repartir(s.length)
  return { ...p, plan: [...p.plan.filter((c) => 'cardio' in c), ...s.map((x, i): Case => ({ id: nouvelId(), jour: jours[i], le: t, seance: x.id }))] }
}

/** Le contenu d'un jour : les séances d'abord, puis le cardio. */
export const contenu = (p: Programme, jour: number): Case[] =>
  p.plan.filter((c) => c.jour === jour).sort((a, b) => Number('cardio' in a) - Number('cardio' in b))

/** Combien de jours tenir pour gagner sa semaine : les jours de séance ; sans séance, ceux de cardio ; sans semaine, la réponse du profil. */
export function joursPrevus(p: Programme | null, profil: Pick<Profil, 'jours'>): { jours: number; cardioSeul: boolean } {
  const jours = (l: Case[]) => new Set(l.map((c) => c.jour)).size
  const s = jours(p?.plan.filter((c) => 'seance' in c) ?? []), c = jours(p?.plan ?? [])
  return s ? { jours: s, cardioSeul: false } : c && !p!.seances.length ? { jours: c, cardioSeul: true } : { jours: profil.jours, cardioSeul: false }
}

/* ---- Où en est la semaine ---- */
export type Etat = 'fait' | 'saute' | 'manque' | 'aujourdhui' | 'prevu' | 'passe'
export type CaseEtat = { c: Case; etat: Etat }
export const cleSaut = (c: Case, t: number) => `${c.id}|${lundi(t)}`

/**
 * L'état de chaque case de la semaine en cours. Une séance faite un autre jour que prévu compte quand même.
 * Le cardio se compte jour par jour : hier est passé, on ne le rattrape pas.
 */
export function etatSemaine(p: Programme, h: SeanceFaite[], sauts: string[], t: number): CaseEtat[] {
  const debut = lundi(t), fin = plusJours(debut, 7), ce = numeroJour(t)
  const faites = h.filter((f) => f.debut >= debut && f.debut < fin).sort((a, b) => a.debut - b.debut)
  const libres = new Set(faites)
  const prises = new Set<string>()
  // une course complète tient lieu de « Course et ateliers »
  const pareil = (c: Case, f: SeanceFaite) => ('seance' in c ? f.seance === c.seance || (!!f.course && p.hyrox?.enchaine === c.seance) : estCardio(f) && f.exercices.some((e) => e.exercice === c.cardio))
  const plan = [...p.plan].sort((a, b) => a.jour - b.jour)
  const prendre = (c: Case, f?: SeanceFaite) => {
    if (!f) return
    libres.delete(f)
    prises.add(c.id)
  }
  for (const c of plan) prendre(c, [...libres].find((f) => pareil(c, f) && numeroJour(f.debut) === c.jour))
  for (const c of plan) if ('seance' in c && !prises.has(c.id)) prendre(c, [...libres].find((f) => pareil(c, f)))
  return plan.map((c) => {
    const etat: Etat = prises.has(c.id) ? 'fait'
      : sauts.includes(cleSaut(c, t)) ? 'saute'
      : c.jour === ce ? 'aujourdhui'
      : c.jour > ce ? 'prevu'
      : 'seance' in c && plusJours(debut, c.jour) >= debutJour(c.le) ? 'manque' : 'passe'
    return { c, etat }
  })
}

export type Journee = { aFaire: Case[]; dejaFait: boolean; manquee: Case | null; prochaine: Case | null }
export function journee(p: Programme, h: SeanceFaite[], sauts: string[], t: number): Journee {
  // une séance encore vide ne se propose pas
  const utile = (c: Case) => 'cardio' in c || !!p.seances.find((s) => s.id === c.seance)?.exercices.length
  const l = etatSemaine(p, h, sauts, t).filter((x) => utile(x.c))
  const ordre = (a: Case, b: Case) => Number('cardio' in a) - Number('cardio' in b)
  const ce = numeroJour(t)
  const suite = [...l.filter((x) => x.etat === 'prevu').map((x) => x.c), ...l.filter((x) => x.c.jour <= ce).map((x) => x.c)]
  const premier = suite.length ? suite.filter((c) => c.jour === suite[0].jour).sort(ordre)[0] : null
  return {
    aFaire: l.filter((x) => x.etat === 'aujourdhui').map((x) => x.c).sort(ordre),
    dejaFait: h.some((f) => !estSport(f) && debutJour(f.debut) === debutJour(t)),
    manquee: l.filter((x) => x.etat === 'manque').map((x) => x.c).at(-1) ?? null,
    prochaine: premier,
  }
}

/* ---- Récupération : un avis, jamais un blocage ---- */
export function recuperation(p: Programme, cat: Catalogue): { muscles: Muscle[]; sansRepos: boolean } {
  const parJour = Array.from({ length: 7 }, (_, j) => {
    const s = new Set<Muscle>()
    for (const c of contenu(p, j)) {
      // le cardio n'abîme pas les muscles comme une séance : un rameur par jour ne déclenche pas d'avis
      const ids = 'cardio' in c ? [] : p.seances.find((x) => x.id === c.seance)?.exercices.map((l) => l.exercice) ?? []
      for (const id of ids) cat.get(id)?.muscles.forEach((m) => s.add(m))
    }
    return s
  })
  return {
    // les abdos supportent bien d'être travaillés souvent ; dimanche est suivi de lundi
    muscles: (Object.keys(MUSCLES) as Muscle[]).filter((m) => m !== 'abdos' && !SANS_AVIS.includes(m) && parJour.some((s, j) => s.has(m) && parJour[(j + 1) % 7].has(m))),
    sansRepos: parJour.every((_, j) => contenu(p, j).length > 0),
  }
}

/* ---- Le mois : ce qui est fait, et ce qui est prévu à partir d'aujourd'hui ---- */
export type JourMois = { t: number; dansLeMois: boolean; faites: SeanceFaite[]; prevues: Case[] }
export function mois(p: Programme | null, h: SeanceFaite[], sauts: string[], annee: number, m: number, t: number): JourMois[] {
  const premier = lundi(new Date(annee, m, 1).getTime())
  const dernier = new Date(annee, m + 1, 0).getTime()
  const ce = debutJour(t), semaine = plusJours(lundi(t), 7)
  const etats = p ? etatSemaine(p, h, sauts, t) : []
  const r: JourMois[] = []
  for (let j = premier; j <= dernier || r.length % 7; j = plusJours(j, 1)) {
    const n = numeroJour(j)
    const prevues = !p || j < ce ? [] : j < semaine ? etats.filter((x) => x.c.jour === n && (x.etat === 'prevu' || x.etat === 'aujourdhui')).map((x) => x.c) : contenu(p, n)
    r.push({ t: j, dansLeMois: new Date(j).getMonth() === m, faites: h.filter((f) => debutJour(f.debut) === j).sort((a, b) => a.debut - b.debut), prevues })
  }
  return r
}

/* ---- Textes ---- */
/** Sur la semaine, « Rameur » suffit : la durée est écrite à côté. */
export const nomCardio = (nom: string) => nom.replace(' à la durée', '')
export const nomCase = (c: Case, p: Programme, cat: Catalogue): string =>
  'seance' in c ? p.seances.find((s) => s.id === c.seance)?.nom ?? 'Séance' : `${nomCardio(cat.get(c.cardio)?.nom ?? 'Cardio')} ${c.minutes}\u00a0min`
export const court = (jour: number) => JOURS_SEMAINE[jour][0].toUpperCase() + JOURS_SEMAINE[jour].slice(1, 3)
export const texteJours = (l: number[]) => (l.length === 0 ? 'aucun jour' : l.length === 7 ? 'tous les jours' : l.map(court).join(', '))

/** Le cardio se lance comme une séance d'un seul exercice, d'une seule série. */
export const seanceCardio = (exercice: string, minutes: number, cat: Catalogue): Seance => ({
  id: CARDIO, nom: `${nomCardio(cat.get(exercice)!.nom)}, ${minutes}\u00a0min`, exercices: [{ id: nouvelId(), exercice, series: 1, min: minutes * 60, max: minutes * 60, repos: 0 }],
})

/* ---- Relecture ---- */
export function lirePlan(x: unknown, seances: Seance[], cat: Catalogue): Case[] | null {
  // les programmes d'avant la version 0.12 n'ont pas de jours
  if (x == null) return []
  if (!Array.isArray(x)) return null
  const r: Case[] = []
  for (const c of x) {
    if (!c || typeof c.id !== 'string' || !/^[a-z0-9]+$/.test(c.id) || !Number.isInteger(c.jour) || c.jour < 0 || c.jour > 6 || !Number.isFinite(c.le)) return null
    const commun = { id: c.id, jour: c.jour, le: c.le }
    if (typeof c.seance === 'string') {
      if (seances.some((s) => s.id === c.seance)) r.push({ ...commun, seance: c.seance })
    } else if (cat.get(c.cardio)?.cardio && Number.isInteger(c.minutes) && c.minutes >= CARDIO_MINUTES.min && c.minutes <= CARDIO_MINUTES.max) r.push({ ...commun, cardio: c.cardio, minutes: c.minutes })
    else return null
  }
  return r
}
