import { agenda, DATES_MAX, debutJour, enDate, jourDe, joursDuMois, lireDate, lundi, numeroJour, plusJours, type Exception, type Fois, type Pose, type Revient } from './agenda'
import { MUSCLES, SANS_AVIS, type Catalogue, type Muscle } from './exercices'
import type { Profil } from './profil'
import { nouvelId } from './id'
import type { Programme, Seance } from './programme'
import { CARDIO, estCardio, type SeanceFaite } from './seance'
import { estSport } from './sport'

/* Les dates et les règles du calendrier sont dans agenda.ts, partagées avec « Mon sport ». */
export { DATES_MAX, debutJour, dernierJour, enDate, jourDe, lireDate, lireExceptions, lundi, numeroJour, plusJours, type Exception } from './agenda'

export type Quoi = { seance: string } | { cardio: string; minutes: number }
/** Chaque semaine, le même jour : une séance, ou du cardio sur une machine. */
export type Case = Revient & Quoi
export type UneFois = Fois & Quoi
export type Prevu = Pose & Quoi
export const JOURS_SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const
export const CARDIO_MINUTES = { min: 5, max: 180, pas: 5 }

const pareilles = (a: Quoi, b: Quoi) => ('seance' in a ? 'seance' in b && a.seance === b.seance : 'cardio' in b && a.cardio === b.cardio)
export const quoiDe = (x: Quoi): Quoi => ('seance' in x ? { seance: x.seance } : { cardio: x.cardio, minutes: x.minutes })
// les séances d'abord, puis le cardio
const { ranger, ...gestes } = agenda<Quoi>({ pareilles, quoi: quoiDe, rang: (x) => Number('cardio' in x) })
export const { prevusSemaine, prevusJour, trouverPrevu, dejaLe, datesAVenir, plein, prevoir, deplacer, sauter, enlever } = gestes
/** Rien du tout, ni chaque semaine ni à une date à venir. */
export const sansJour = (p: Programme, t: number) => !p.plan.length && !(p.dates ?? []).some((d) => jourDe(d.date) >= lundi(t))

/* ---- Poser des jours ---- */
export const joursDe = (p: Programme, quoi: { seance: string } | { cardio: string }): number[] =>
  p.plan.filter((c) => pareilles(c, 'cardio' in quoi ? { ...quoi, minutes: 0 } : quoi)).map((c) => c.jour).sort((a, b) => a - b)

/** Un jour de chaque semaine, coché ou non. Une séance ne se pose qu'une fois par jour. */
export function poserSeance(p: Programme, seance: string, jour: number, oui: boolean, t: number): Programme {
  const plan = p.plan.filter((c) => !('seance' in c && c.seance === seance && c.jour === jour))
  if (!oui) return ranger({ ...p, plan }, t)
  return plan.length < p.plan.length ? p : { ...p, plan: [...plan, { id: nouvelId(), jour, le: t, seance }] }
}
/** Une machine garde la même durée tous ses jours, chaque semaine ou une fois. */
export function poserCardio(p: Programme, cardio: string, minutes: number, jours: number[], t: number): Programme {
  const avant = p.plan.filter((c) => 'cardio' in c && c.cardio === cardio)
  const reste = p.plan.filter((c) => !avant.includes(c))
  return ranger({
    ...p, plan: [...reste, ...jours.map((jour): Case => ({ id: nouvelId(), le: t, ...avant.find((c) => c.jour === jour), jour, cardio, minutes }))],
    dates: p.dates?.map((d) => ('cardio' in d && d.cardio === cardio ? { ...d, minutes } : d)),
  }, t)
}
/** La machine quitte la semaine et les dates à venir. */
export const enleverCardio = (p: Programme, cardio: string, t: number): Programme =>
  ranger({ ...p, plan: p.plan.filter((c) => !('cardio' in c && c.cardio === cardio)), dates: p.dates?.filter((d) => !('cardio' in d && d.cardio === cardio)) }, t)
/** Les machines du programme, chaque semaine ou à une date à venir. */
export const cardiosDe = (p: Programme, t: number): { cardio: string; minutes: number }[] => {
  const r = new Map<string, number>()
  for (const c of [...p.plan, ...(p.dates ?? []).filter((d) => jourDe(d.date) >= lundi(t))]) if ('cardio' in c && !r.has(c.cardio)) r.set(c.cardio, c.minutes)
  return [...r].map(([cardio, minutes]) => ({ cardio, minutes }))
}

/** Des jours espacés, avec le dimanche libre tant que c'est possible. */
export const repartir = (n: number): number[] =>
  [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]][n] ?? Array.from({ length: n }, (_, i) => i % 7)
/** Pose toutes les séances qui ont des exercices, chaque semaine. Le cardio et les dates déjà posés restent. */
export function proposerJours(p: Programme, t: number): Programme {
  const s = p.seances.filter(seancePrete)
  const jours = repartir(s.length)
  return ranger({ ...p, plan: [...p.plan.filter((c) => 'cardio' in c), ...s.map((x, i): Case => ({ id: nouvelId(), jour: jours[i], le: t, seance: x.id }))] }, t)
}

/** La prochaine chose prévue, à partir de demain. On cherche deux mois devant. */
export function prochaine(p: Programme, h: SeanceFaite[], t: number): Prevu | null {
  for (let i = 0; i < 9; i++) {
    const x = etatSemaine(p, h, t, plusJours(lundi(t), 7 * i)).find((y) => y.etat === 'prevu' && !y.c.saute)
    if (x) return x.c
  }
  return null
}

/** Combien de jours tenir pour gagner sa semaine : les jours de séance prévus cette semaine-là ; sans séance, ceux de cardio ; sans rien, la réponse du profil. */
export function joursPrevus(p: Programme | null, profil: Pick<Profil, 'jours'>, t: number): { jours: number; cardioSeul: boolean } {
  const l = p ? prevusSemaine(p, t) : [], jours = (x: Prevu[]) => new Set(x.map((c) => c.t)).size
  const s = jours(l.filter((c) => 'seance' in c)), c = jours(l)
  return s ? { jours: s, cardioSeul: false } : c && !p!.seances.length ? { jours: c, cardioSeul: true } : { jours: profil.jours, cardioSeul: false }
}

/* ---- Où en est la semaine ---- */
export type Etat = 'fait' | 'saute' | 'manque' | 'aujourdhui' | 'prevu' | 'passe'
/** f : la séance faite qui y répond. */
export type PrevuEtat = { c: Prevu; etat: Etat; f?: SeanceFaite }

/**
 * L'état de chaque chose prévue une semaine donnée ; t : maintenant. Une séance faite un autre jour de la même semaine compte quand même,
 * et une séance faite ne coche qu'une chose. Le cardio se compte jour par jour : hier est passé, on ne le rattrape pas.
 * enPlus : ce qui a été fait sans être prévu.
 */
export function semaineDe(p: Programme, h: SeanceFaite[], t: number, quand = t): { etats: PrevuEtat[]; enPlus: SeanceFaite[] } {
  const debut = lundi(quand), fin = plusJours(debut, 7), ce = debutJour(t)
  const libres = new Set(h.filter((f) => f.debut >= debut && f.debut < fin && !estSport(f)).sort((a, b) => a.debut - b.debut))
  const prises = new Map<string, SeanceFaite>()
  // une course complète tient lieu de « Course et ateliers »
  const pareil = (c: Prevu, f: SeanceFaite) => ('seance' in c ? f.seance === c.seance || (!!f.course && p.hyrox?.enchaine === c.seance) : estCardio(f) && f.exercices.some((e) => e.exercice === c.cardio))
  const l = prevusSemaine(p, quand)
  const prendre = (c: Prevu, f?: SeanceFaite) => {
    if (!f) return
    libres.delete(f)
    prises.set(c.id, f)
  }
  for (const c of l) prendre(c, [...libres].find((f) => pareil(c, f) && debutJour(f.debut) === c.t))
  for (const c of l) if ('seance' in c && !prises.has(c.id)) prendre(c, [...libres].find((f) => pareil(c, f)))
  const etats = l.map((c): PrevuEtat => {
    const f = prises.get(c.id)
    if (f) return { c, etat: 'fait', f }
    return { c, etat: c.saute ? 'saute' : c.t === ce ? 'aujourdhui' : c.t > ce ? 'prevu' : 'seance' in c && c.t >= debutJour(c.le) ? 'manque' : 'passe' }
  })
  return { etats, enPlus: [...libres] }
}
export const etatSemaine = (p: Programme, h: SeanceFaite[], t: number, quand = t): PrevuEtat[] => semaineDe(p, h, t, quand).etats

/** Une séance vide peut garder son créneau, mais ne peut pas démarrer. */
export const seancePrete = (s?: Seance) => !!s?.exercices.length
export const prevuPret = (p: Programme, c: Quoi) => 'cardio' in c || seancePrete(p.seances.find((s) => s.id === c.seance))

export type Journee = { aFaire: Prevu[]; dejaFait: boolean; manquee: Prevu | null }
export function journee(p: Programme, h: SeanceFaite[], t: number): Journee {
  // une séance encore vide ne se propose pas
  const l = etatSemaine(p, h, t).filter(({ c }) => prevuPret(p, c))
  return {
    aFaire: l.filter((x) => x.etat === 'aujourdhui').map((x) => x.c),
    dejaFait: h.some((f) => !estSport(f) && debutJour(f.debut) === debutJour(t)),
    manquee: l.filter((x) => x.etat === 'manque').map((x) => x.c).at(-1) ?? null,
  }
}

/* ---- Récupération : un avis, jamais un blocage ---- */
/** La semaine de t, et le lundi qui la suit. */
export function recuperation(p: Programme, cat: Catalogue, t: number): { muscles: Muscle[]; sansRepos: boolean } {
  const jours: Prevu[][] = Array.from({ length: 8 }, () => [])
  for (const c of prevusSemaine(p, t)) if (!c.saute) jours[numeroJour(c.t)].push(c)
  jours[7] = prevusJour(p, plusJours(lundi(t), 7)).filter((c) => !c.saute)
  const parJour = jours.map((l) => {
    const s = new Set<Muscle>()
    for (const c of l) {
      // le cardio n'abîme pas les muscles comme une séance : un rameur par jour ne déclenche pas d'avis
      const ids = 'cardio' in c ? [] : p.seances.find((x) => x.id === c.seance)?.exercices.map((l) => l.exercice) ?? []
      for (const id of ids) cat.get(id)?.muscles.forEach((m) => s.add(m))
    }
    return s
  })
  return {
    // les abdos supportent bien d'être travaillés souvent
    muscles: (Object.keys(MUSCLES) as Muscle[]).filter((m) => m !== 'abdos' && !SANS_AVIS.includes(m) && parJour.some((s, j) => s.has(m) && !!parJour[j + 1]?.has(m))),
    sansRepos: jours.slice(0, 7).every((l) => l.length > 0),
  }
}

/* ---- Le mois : ce qui est fait, et ce qui est prévu à partir d'aujourd'hui ---- */
export type JourMois = { t: number; dansLeMois: boolean; faites: SeanceFaite[]; prevues: Prevu[] }
export const faitesLe = (h: SeanceFaite[], t: number) => h.filter((f) => debutJour(f.debut) === debutJour(t)).sort((a, b) => a.debut - b.debut)

/** Une séance décalée libère le créneau prévu mais ne compte qu'au jour où elle a eu lieu. */
export function affichageJour(etats: PrevuEtat[], h: SeanceFaite[], jour: number) {
  const prevus = etats.filter((x) => x.c.t === jour)
  return {
    reste: prevus.filter((x) => x.etat !== 'fait'),
    decalees: prevus.filter((x) => x.f && debutJour(x.f.debut) !== jour),
    faites: faitesLe(h, jour),
  }
}

export const faitQuand = (f: SeanceFaite) => 'fait ' + JOURS_SEMAINE[numeroJour(f.debut)]
export function mois(p: Programme | null, h: SeanceFaite[], annee: number, m: number, t: number): JourMois[] {
  let l: Prevu[] = []
  return joursDuMois(annee, m).map((x, i) => {
    if (i % 7 === 0) l = p ? etatSemaine(p, h, t, x.t).filter((y) => y.etat === 'prevu' || y.etat === 'aujourdhui').map((y) => y.c) : []
    return { ...x, faites: faitesLe(h, x.t), prevues: l.filter((c) => c.t === x.t) }
  })
}

/* ---- Textes ---- */
/** Sur la semaine, « Rameur » suffit : la durée est écrite à côté. */
export const nomCardio = (nom: string) => nom.replace(' à la durée', '')
export const nomCase = (c: Quoi, p: Programme, cat: Catalogue): string =>
  'seance' in c ? p.seances.find((s) => s.id === c.seance)?.nom ?? 'Séance' : `${nomCardio(cat.get(c.cardio)?.nom ?? 'Cardio')} ${c.minutes}\u00a0min`
export const court = (jour: number) => JOURS_SEMAINE[jour][0].toUpperCase() + JOURS_SEMAINE[jour].slice(1, 3)
export const texteJours = (l: number[]) => (l.length === 0 ? 'aucun jour' : l.length === 7 ? 'tous les jours' : l.map(court).join(', '))

/** mercredi 7 janvier. L'année seulement à plus de six mois de t. */
export const texteJour = (jour: number, t: number) => new Date(jour).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', ...(Math.abs(jour - t) > 183 * 86_400_000 && { year: 'numeric' }) }).replace(',', '')
/** mer 7 janv. */
export const texteJourCourt = (jour: number) => `${court(numeroJour(jour)).toLowerCase()} ${new Date(jour).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short' })}`
/** Janvier 2027, ou « Déc. 2026 – janv. 2027 » quand la semaine est à cheval. */
export function texteMois(t: number): string {
  const a = new Date(lundi(t)), b = new Date(plusJours(lundi(t), 6)), dit = (d: Date, month: 'long' | 'short', annee: boolean) => d.toLocaleDateString('fr-CH', { month, ...(annee && { year: 'numeric' }) })
  const x = a.getMonth() === b.getMonth() ? dit(a, 'long', true) : `${dit(a, 'short', a.getFullYear() !== b.getFullYear())} – ${dit(b, 'short', true)}`
  return x[0].toUpperCase() + x.slice(1)
}
/** Quand se fait une séance : « Lun, Mer », « mer 7 janv. », ou les deux. Vide si elle n'a pas de jour. */
export function texteQuand(p: Programme, quoi: Quoi, t: number): string {
  const jours = joursDe(p, quoi), dates = datesAVenir(p, quoi, t)
  return [jours.length ? texteJours(jours) : '', dates.length ? `${texteJourCourt(dates[0])}${dates.length > 1 ? ` +${dates.length - 1}` : ''}` : ''].filter(Boolean).join(', ')
}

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
/** Une date ou un changement illisible est laissé de côté : il ne doit pas faire perdre le programme. */
export function lireDates(x: unknown, seances: Seance[], cat: Catalogue): UneFois[] {
  return (Array.isArray(x) ? x : []).flatMap((d): UneFois[] => {
    if (!d || typeof d.id !== 'string' || !/^[a-z0-9]+$/.test(d.id) || !lireDate(d.date) || !Number.isFinite(d.le)) return []
    const commun = { id: d.id, date: d.date, le: d.le, ...(d.saute === true && { saute: true as const }) }
    if (typeof d.seance === 'string') return seances.some((s) => s.id === d.seance) ? [{ ...commun, seance: d.seance }] : []
    return cat.get(d.cardio)?.cardio && Number.isInteger(d.minutes) && d.minutes >= CARDIO_MINUTES.min && d.minutes <= CARDIO_MINUTES.max ? [{ ...commun, cardio: d.cardio, minutes: d.minutes }] : []
  }).slice(0, DATES_MAX)
}
/** Jusqu'à la version 2.28, un saut restait sur le téléphone, à part : « case|lundi ». Il passe dans le programme. */
export const reprendreSauts = (p: Programme, sauts: unknown): Programme => {
  const l = (Array.isArray(sauts) ? sauts : []).flatMap((x): Exception[] => {
    const [c, t] = String(x).split('|'), semaine = Number.isFinite(Number(t)) && Number(t) > 0 ? enDate(lundi(Number(t))) : ''
    return p.plan.some((y) => y.id === c) && lireDate(semaine) && !p.exceptions?.some((e) => e.c === c && e.semaine === semaine) ? [{ c, semaine, saute: true }] : []
  })
  return l.length ? { ...p, exceptions: [...(p.exceptions ?? []), ...l] } : p
}
