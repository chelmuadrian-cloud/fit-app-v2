import { MUSCLES, SANS_AVIS, type Catalogue, type Muscle } from './exercices'
import type { Profil } from './profil'
import { nouvelId, type Programme, type Seance } from './programme'
import { CARDIO, estCardio, type SeanceFaite } from './seance'
import { estSport } from './sport'

export type Quoi = { seance: string } | { cardio: string; minutes: number }
/**
 * Chaque semaine, le même jour (0 = lundi) : une séance, ou du cardio sur une machine.
 * le : à partir de quand, pour ne pas dire « pas faite » d'un jour d'avant.
 */
export type Case = { id: string; jour: number; le: number } & Quoi
/** Une fois. date : un jour du calendrier, AAAA-MM-JJ, le même où que soit le téléphone. */
export type UneFois = { id: string; date: string; le: number; saute?: true } & Quoi
/** Ce qui change une seule semaine pour une case qui revient : déplacée (vers), sautée, ou enlevée si ni l'un ni l'autre. semaine : la date de son lundi. */
export type Exception = { c: string; semaine: string; vers?: string; saute?: true }
/** Une chose prévue, un jour précis. id : celui de la case et de sa semaine, ou celui de la date. t : le début du jour. */
export type Prevu = { id: string; t: number; le: number; une: boolean; vers: boolean; saute: boolean; c: string; semaine: string } & Quoi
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

/** Midi : un jour reste le même jour, heure d'été comprise. */
export const jourDe = (date: string) => debutJour(new Date(`${date}T12:00:00`).getTime())
export const enDate = (t: number) => {
  const d = new Date(t), n = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`
}
export const lireDate = (x: unknown): string | null => (typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && !Number.isNaN(jourDe(x)) && enDate(jourDe(x)) === x ? x : null)
/** Le dernier jour où l'on peut prévoir : dans un an. */
export const dernierJour = (t: number) => plusJours(t, 365)

/* ---- Ce qui est prévu, jour par jour ---- */
/** Au plus : la fiche du programme doit rester sous la limite du serveur. */
export const DATES_MAX = 300
/** Les vieilles dates s'en vont au bout de huit semaines. Les séances faites, elles, restent dans l'historique. */
const GARDER = 56
const pareilles = (a: Quoi, b: Quoi) => ('seance' in a ? 'seance' in b && a.seance === b.seance : 'cardio' in b && a.cardio === b.cardio)
export const quoiDe = (x: Quoi): Quoi => ('seance' in x ? { seance: x.seance } : { cardio: x.cardio, minutes: x.minutes })

/** Tout ce qui est prévu la semaine de t, dans l'ordre des jours, les séances d'abord. */
export function prevusSemaine(p: Programme, t: number): Prevu[] {
  const debut = lundi(t), fin = plusJours(debut, 7), semaine = enDate(debut), ex = p.exceptions ?? []
  const dedans = (x: number) => x >= debut && x < fin
  const l: Prevu[] = []
  for (const c of p.plan) {
    const commun = { c: c.id, le: c.le, une: false, ...quoiDe(c) }
    const e = ex.find((x) => x.c === c.id && x.semaine === semaine)
    // avant la semaine où elle a été posée, elle n'existait pas
    if (debut >= lundi(c.le) && (!e || (e.saute && !e.vers))) l.push({ ...commun, id: `${c.id}-${semaine}`, semaine, t: plusJours(debut, c.jour), vers: false, saute: !!e })
    // déplacée ce jour-là, peut-être depuis une autre semaine
    for (const x of ex) if (x.c === c.id && x.vers && dedans(jourDe(x.vers))) l.push({ ...commun, id: `${c.id}-${x.semaine}`, semaine: x.semaine, t: jourDe(x.vers), vers: true, saute: !!x.saute })
  }
  for (const d of p.dates ?? []) if (dedans(jourDe(d.date))) l.push({ id: d.id, c: d.id, semaine: '', le: d.le, une: true, vers: false, saute: !!d.saute, t: jourDe(d.date), ...quoiDe(d) })
  // la même chose n'est prévue qu'une fois par jour, même si deux téléphones l'ont posée
  return l.filter((x, i) => l.findIndex((y) => y.t === x.t && pareilles(x, y)) === i).sort((a, b) => a.t - b.t || Number('cardio' in a) - Number('cardio' in b))
}
export const prevusJour = (p: Programme, t: number): Prevu[] => prevusSemaine(p, t).filter((x) => x.t === debutJour(t))
/** Retrouver une chose prévue par son adresse. */
export const trouverPrevu = (p: Programme, t: number, id: string): Prevu | undefined => prevusJour(p, t).find((x) => x.id === id)
export const dejaLe = (p: Programme, quoi: Quoi, t: number) => prevusJour(p, t).some((x) => pareilles(x, quoi))
/** Les prochaines fois hors de ce qui revient chaque semaine. */
export const datesAVenir = (p: Programme, quoi: Quoi, t: number): number[] => (p.dates ?? []).filter((d) => !d.saute && pareilles(d, quoi)).map((d) => jourDe(d.date)).filter((x) => x >= debutJour(t)).sort((a, b) => a - b)
/** Rien du tout, ni chaque semaine ni à une date à venir. */
export const sansJour = (p: Programme, t: number) => !p.plan.length && !(p.dates ?? []).some((d) => jourDe(d.date) >= lundi(t))

/* ---- Prévoir, déplacer, enlever ---- */
/** Enlève ce qui ne sert plus : vieilles dates, et changements d'une case qui n'existe plus. */
function ranger(p: Programme, t: number): Programme {
  const { dates: d0 = [], exceptions: e0 = [], ...reste } = p, limite = plusJours(t, -GARDER)
  const dates = d0.filter((x) => jourDe(x.date) >= limite)
  const exceptions = e0.filter((x) => p.plan.some((c) => c.id === x.c) && jourDe(x.vers ?? x.semaine) >= limite)
  return { ...reste, ...(dates.length && { dates }), ...(exceptions.length && { exceptions }) }
}
const pleines = (p: Programme) => (p.dates?.length ?? 0) + (p.exceptions?.length ?? 0) >= DATES_MAX
export const plein = (p: Programme, t: number) => pleines(p) && pleines(ranger(p, t))

export const joursDe = (p: Programme, quoi: { seance: string } | { cardio: string }): number[] =>
  p.plan.filter((c) => pareilles(c, 'cardio' in quoi ? { ...quoi, minutes: 0 } : quoi)).map((c) => c.jour).sort((a, b) => a - b)

/** Une fois, ou chaque semaine à partir de ce jour. La même chose ne se prévoit qu'une fois par jour. */
export function prevoir(p: Programme, quoi: Quoi, jour: number, souvent: boolean, t: number): Programme {
  if (dejaLe(p, quoi, jour)) return p
  if (!souvent) return plein(p, t) ? p : ranger({ ...p, dates: [...(p.dates ?? []), { id: nouvelId(), date: enDate(jour), le: t, ...quoiDe(quoi) }] }, t)
  const n = numeroJour(jour), avant = p.plan.find((c) => c.jour === n && pareilles(c, quoi))
  // elle revenait déjà ce jour-là, mais pas cette semaine : elle y revient
  if (avant) return ranger({ ...p, exceptions: (p.exceptions ?? []).filter((x) => !(x.c === avant.id && x.semaine === enDate(lundi(jour)))) }, t)
  return ranger({ ...p, plan: [...p.plan, { id: nouvelId(), jour: n, le: Math.max(t, debutJour(jour)), ...quoiDe(quoi) }], dates: p.dates?.filter((d) => !(pareilles(d, quoi) && jourDe(d.date) >= debutJour(jour) && numeroJour(jourDe(d.date)) === n)) }, t)
}
/** Change une seule semaine d'une case. */
const seulement = (p: Programme, x: Prevu, e: Omit<Exception, 'c' | 'semaine'> | null, t: number): Programme =>
  ranger({ ...p, exceptions: [...(p.exceptions ?? []).filter((y) => !(y.c === x.c && y.semaine === x.semaine)), ...(e ? [{ c: x.c, semaine: x.semaine, ...e }] : [])] }, t)
/** toutes : le jour change pour toutes les semaines. Rien ne se décale tout seul ailleurs. */
export function deplacer(p: Programme, x: Prevu, jour: number, toutes: boolean, t: number): Programme {
  if (toutes && !x.une ? p.plan.some((c) => c.jour === numeroJour(jour) && pareilles(c, x)) : dejaLe(p, x, jour)) return p
  if (x.une) return ranger({ ...p, dates: p.dates?.map((d) => { if (d.id !== x.id) return d; const { saute: _, ...reste } = d; return { ...reste, date: enDate(jour) } }) }, t)
  if (toutes) return seulement({ ...p, plan: p.plan.map((c) => (c.id === x.c ? { ...c, jour: numeroJour(jour), le: Math.max(c.le, t) } : c)) }, x, null, t)
  const c = p.plan.find((y) => y.id === x.c)!
  return seulement(p, x, debutJour(jour) === plusJours(jourDe(x.semaine), c.jour) ? null : { vers: enDate(jour) }, t)
}
export const sauter = (p: Programme, x: Prevu, t: number): Programme =>
  x.une ? { ...p, dates: p.dates?.map((d) => (d.id === x.id ? { ...d, saute: true as const } : d)) } : seulement(p, x, { ...(x.vers && { vers: enDate(x.t) }), saute: true }, t)
export const enlever = (p: Programme, x: Prevu, toutes: boolean, t: number): Programme =>
  x.une ? ranger({ ...p, dates: p.dates?.filter((d) => d.id !== x.id) }, t) : toutes ? ranger({ ...p, plan: p.plan.filter((c) => c.id !== x.c) }, t) : seulement(p, x, {}, t)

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
  const s = p.seances.filter((x) => x.exercices.length)
  const jours = repartir(s.length)
  return ranger({ ...p, plan: [...p.plan.filter((c) => 'cardio' in c), ...s.map((x, i): Case => ({ id: nouvelId(), jour: jours[i], le: t, seance: x.id }))] }, t)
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

export type Journee = { aFaire: Prevu[]; dejaFait: boolean; manquee: Prevu | null }
export function journee(p: Programme, h: SeanceFaite[], t: number): Journee {
  // une séance encore vide ne se propose pas
  const l = etatSemaine(p, h, t).filter(({ c }) => 'cardio' in c || !!p.seances.find((s) => s.id === c.seance)?.exercices.length)
  return {
    aFaire: l.filter((x) => x.etat === 'aujourdhui').map((x) => x.c),
    dejaFait: h.some((f) => !estSport(f) && debutJour(f.debut) === debutJour(t)),
    manquee: l.filter((x) => x.etat === 'manque').map((x) => x.c).at(-1) ?? null,
  }
}

/* ---- Récupération : un avis, jamais un blocage ---- */
/** La semaine de t, et le lundi qui la suit. */
export function recuperation(p: Programme, cat: Catalogue, t: number): { muscles: Muscle[]; sansRepos: boolean } {
  const debut = lundi(t), jours = Array.from({ length: 8 }, (_, j) => prevusJour(p, plusJours(debut, j)).filter((c) => !c.saute))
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
export function mois(p: Programme | null, h: SeanceFaite[], annee: number, m: number, t: number): JourMois[] {
  const premier = lundi(new Date(annee, m, 1).getTime())
  const dernier = new Date(annee, m + 1, 0).getTime()
  const r: JourMois[] = []
  for (let debut = premier; debut <= dernier; debut = plusJours(debut, 7)) {
    const l = p ? etatSemaine(p, h, t, debut).filter((x) => x.etat === 'prevu' || x.etat === 'aujourdhui') : []
    for (let i = 0; i < 7; i++) {
      const j = plusJours(debut, i)
      r.push({ t: j, dansLeMois: new Date(j).getMonth() === m, faites: faitesLe(h, j), prevues: l.filter((x) => x.c.t === j).map((x) => x.c) })
    }
  }
  return r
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
export const lireExceptions = (x: unknown, plan: Case[]): Exception[] =>
  (Array.isArray(x) ? x : []).flatMap((e): Exception[] => (e && plan.some((c) => c.id === e.c) && lireDate(e.semaine) && (e.vers === undefined || lireDate(e.vers)) ? [{ c: e.c, semaine: e.semaine, ...(e.vers && { vers: e.vers }), ...(e.saute === true && { saute: true as const }) }] : [])).slice(0, DATES_MAX)

/** Jusqu'à la version 2.28, un saut restait sur le téléphone, à part : « case|lundi ». Il passe dans le programme. */
export const reprendreSauts = (p: Programme, sauts: unknown): Programme => {
  const l = (Array.isArray(sauts) ? sauts : []).flatMap((x): Exception[] => {
    const [c, t] = String(x).split('|'), semaine = Number.isFinite(Number(t)) && Number(t) > 0 ? enDate(lundi(Number(t))) : ''
    return p.plan.some((y) => y.id === c) && lireDate(semaine) && !p.exceptions?.some((e) => e.c === c && e.semaine === semaine) ? [{ c, semaine, saute: true }] : []
  })
  return l.length ? { ...p, exceptions: [...(p.exceptions ?? []), ...l] } : p
}
