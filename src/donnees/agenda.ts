/**
 * Un calendrier : ce qui revient chaque semaine (plan), ce qui est prévu une fois (dates), et ce qui change une seule semaine (exceptions).
 * Les mêmes règles pour « Ma salle » (semaine.ts) et « Mon sport » (sport.ts). Une semaine commence le lundi, à l'heure du téléphone.
 */
import { nouvelId } from './id'

/** Chaque semaine, le même jour (0 = lundi). le : à partir de quand, pour ne rien dire d'un jour d'avant. */
export type Revient = { id: string; jour: number; le: number }
/** Une fois. date : un jour du calendrier, AAAA-MM-JJ, le même où que soit le téléphone. */
export type Fois = { id: string; date: string; le: number; saute?: true }
/** Ce qui change une seule semaine pour une case qui revient : déplacée (vers), sautée, ou enlevée si ni l'un ni l'autre. semaine : la date de son lundi. */
export type Exception = { c: string; semaine: string; vers?: string; saute?: true }
/** Une chose prévue, un jour précis. id : celui de la case et de sa semaine, ou celui de la date. t : le début du jour. */
export type Pose = { id: string; t: number; le: number; une: boolean; vers: boolean; saute: boolean; c: string; semaine: string }
export type Agenda<Q> = { plan: (Revient & Q)[]; dates?: (Fois & Q)[]; exceptions?: Exception[] }

/* ---- Dates ---- */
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
/** Les jours affichés pour un mois, en semaines entières. */
export function joursDuMois(annee: number, m: number): { t: number; dansLeMois: boolean }[] {
  const r: { t: number; dansLeMois: boolean }[] = []
  for (let j = lundi(new Date(annee, m, 1).getTime()), fin = new Date(annee, m + 1, 0).getTime(); j <= fin || r.length % 7; j = plusJours(j, 1)) r.push({ t: j, dansLeMois: new Date(j).getMonth() === m })
  return r
}

/** Au plus : la fiche doit rester sous la limite du serveur. */
export const DATES_MAX = 300
/** Les vieilles dates s'en vont au bout de huit semaines. Les séances faites, elles, restent dans l'historique. */
const GARDER = 56

/** Relit les changements d'une semaine. Ce qui est illisible est laissé de côté : il ne doit pas faire perdre le reste. */
export const lireExceptions = (x: unknown, plan: Revient[]): Exception[] =>
  (Array.isArray(x) ? x : []).flatMap((e): Exception[] => (e && plan.some((c) => c.id === e.c) && lireDate(e.semaine) && (e.vers === undefined || lireDate(e.vers)) ? [{ c: e.c, semaine: e.semaine, ...(e.vers && { vers: e.vers }), ...(e.saute === true && { saute: true as const }) }] : [])).slice(0, DATES_MAX)

/**
 * Les gestes d'un calendrier. pareilles : la même chose, qui ne se prévoit qu'une fois par jour.
 * quoi : ce qui est prévu, sans le reste de la case. rang : ce qui passe d'abord, un même jour.
 */
export function agenda<Q extends object>({ pareilles, quoi: quoiDe, rang = () => 0 }: { pareilles: (a: Q, b: Q) => boolean; quoi: (x: Q) => Q; rang?: (x: Q) => number }) {
  /** Tout ce qui est prévu la semaine de t, dans l'ordre des jours. */
  function prevusSemaine(p: Agenda<Q>, t: number): (Pose & Q)[] {
    const debut = lundi(t), fin = plusJours(debut, 7), semaine = enDate(debut), ex = p.exceptions ?? []
    const dedans = (x: number) => x >= debut && x < fin
    const l: (Pose & Q)[] = []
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
    return l.filter((x, i) => l.findIndex((y) => y.t === x.t && pareilles(x, y)) === i).sort((a, b) => a.t - b.t || rang(a) - rang(b))
  }
  const prevusJour = (p: Agenda<Q>, t: number) => prevusSemaine(p, t).filter((x) => x.t === debutJour(t))
  /** Retrouver une chose prévue par son adresse. */
  const trouverPrevu = (p: Agenda<Q>, t: number, id: string) => prevusJour(p, t).find((x) => x.id === id)
  const dejaLe = (p: Agenda<Q>, quoi: Q, t: number) => prevusJour(p, t).some((x) => pareilles(x, quoi))
  /** Les prochaines fois hors de ce qui revient chaque semaine. */
  const datesAVenir = (p: Agenda<Q>, quoi: Q, t: number): number[] => (p.dates ?? []).filter((d) => !d.saute && pareilles(d, quoi)).map((d) => jourDe(d.date)).filter((x) => x >= debutJour(t)).sort((a, b) => a - b)

  /** Enlève ce qui ne sert plus : vieilles dates, et changements d'une case qui n'existe plus. */
  function ranger<A extends Agenda<Q>>(p: A, t: number): A {
    const { dates: d0 = [], exceptions: e0 = [], ...reste } = p, limite = plusJours(t, -GARDER)
    const dates = d0.filter((x) => jourDe(x.date) >= limite)
    const exceptions = e0.filter((x) => p.plan.some((c) => c.id === x.c) && jourDe(x.vers ?? x.semaine) >= limite)
    return { ...reste, ...(dates.length && { dates }), ...(exceptions.length && { exceptions }) } as A
  }
  const pleines = (p: Agenda<Q>) => (p.dates?.length ?? 0) + (p.exceptions?.length ?? 0) >= DATES_MAX
  const plein = (p: Agenda<Q>, t: number) => pleines(p) && pleines(ranger(p, t))

  /** Une fois, ou chaque semaine à partir de ce jour. La même chose ne se prévoit qu'une fois par jour. */
  function prevoir<A extends Agenda<Q>>(p: A, quoi: Q, jour: number, souvent: boolean, t: number): A {
    if (dejaLe(p, quoi, jour)) return p
    if (!souvent) return plein(p, t) ? p : ranger({ ...p, dates: [...(p.dates ?? []), { id: nouvelId(), date: enDate(jour), le: t, ...quoiDe(quoi) }] }, t)
    const n = numeroJour(jour), avant = p.plan.find((c) => c.jour === n && pareilles(c, quoi))
    // Même case, éventuellement à partir d'une semaine plus tôt. Garder son
    // identifiant et toutes les exceptions des autres semaines.
    if (avant) return ranger({
      ...p, plan: p.plan.map((c) => c === avant ? { ...c, le: Math.min(c.le, Math.max(t, debutJour(jour))) } : c),
      exceptions: (p.exceptions ?? []).filter((x) => !(x.c === avant.id && x.semaine === enDate(lundi(jour)))),
    }, t)
    return ranger({ ...p, plan: [...p.plan, { id: nouvelId(), jour: n, le: Math.max(t, debutJour(jour)), ...quoiDe(quoi) }], dates: p.dates?.filter((d) => !(pareilles(d, quoi) && jourDe(d.date) >= debutJour(jour) && numeroJour(jourDe(d.date)) === n)) }, t)
  }
  /** Change une seule semaine d'une case. */
  const seulement = <A extends Agenda<Q>>(p: A, x: Pose, e: Omit<Exception, 'c' | 'semaine'> | null, t: number): A =>
    ranger({ ...p, exceptions: [...(p.exceptions ?? []).filter((y) => !(y.c === x.c && y.semaine === x.semaine)), ...(e ? [{ c: x.c, semaine: x.semaine, ...e }] : [])] }, t)
  /** toutes : le jour change pour toutes les semaines. Rien ne se décale tout seul ailleurs. */
  function deplacer<A extends Agenda<Q>>(p: A, x: Pose & Q, jour: number, toutes: boolean, t: number): A {
    if (toutes && !x.une ? p.plan.some((c) => c.jour === numeroJour(jour) && pareilles(c, x)) : dejaLe(p, x, jour)) return p
    if (x.une) return ranger({ ...p, dates: p.dates?.map((d) => { if (d.id !== x.id) return d; const { saute: _, ...reste } = d; return { ...reste, date: enDate(jour) } }) }, t)
    if (toutes) return seulement({ ...p, plan: p.plan.map((c) => (c.id === x.c ? { ...c, jour: numeroJour(jour), le: Math.max(c.le, t) } : c)) }, x, null, t)
    const c = p.plan.find((y) => y.id === x.c)!
    return seulement(p, x, debutJour(jour) === plusJours(jourDe(x.semaine), c.jour) ? null : { vers: enDate(jour) }, t)
  }
  const sauter = <A extends Agenda<Q>>(p: A, x: Pose & Q, t: number): A =>
    x.une ? { ...p, dates: p.dates?.map((d) => (d.id === x.id ? { ...d, saute: true as const } : d)) } : seulement(p, x, { ...(x.vers && { vers: enDate(x.t) }), saute: true }, t)
  const enlever = <A extends Agenda<Q>>(p: A, x: Pose & Q, toutes: boolean, t: number): A =>
    x.une ? ranger({ ...p, dates: p.dates?.filter((d) => d.id !== x.id) }, t) : toutes ? ranger({ ...p, plan: p.plan.filter((c) => c.id !== x.c) }, t) : seulement(p, x, {}, t)
  return { prevusSemaine, prevusJour, trouverPrevu, dejaLe, datesAVenir, ranger, plein, prevoir, deplacer, sauter, enlever }
}
