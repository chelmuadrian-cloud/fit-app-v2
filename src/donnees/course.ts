import type { Catalogue } from './exercices'
import { ATELIERS, exerciceAtelier, ligneAtelier, versionMaison, type Hyrox } from './hyrox'
import type { Profil } from './profil'
import type { Ligne } from './programme'
import { derniereFois, HYROX, type Course, type EnCours, type SeanceFaite } from './seance'

/**
 * La course Hyrox complète : 16 étapes à la suite, un kilomètre puis un atelier, huit fois.
 * Le chrono part à l'heure `debut` et ne s'arrête jamais. Chaque étape garde l'heure de sa fin : les temps s'en déduisent,
 * donc fermer l'app en pleine course ne perd rien.
 */
export const ETAPES = 16
/** Le temps de poser le téléphone et de se placer. */
export const DEPART = 10_000

/** Les lignes de la course, aux distances et aux charges officielles. À la maison, un remplaçant pour ce qui manque. */
export function etapesCourse(h: Pick<Hyrox, 'qui' | 'division'>, p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue): Ligne[] {
  const r = { ...h, date: null }
  return ATELIERS.flatMap((a) => [
    ligneAtelier(cat.get('course')!, 3, true, r),
    { ...ligneAtelier(exerciceAtelier(a, p, cat)!, 3, false, r), repos: 0 },
  ])
}

export function commencerCourse(h: Pick<Hyrox, 'qui' | 'division'>, p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue, id: string, t: number): EnCours {
  const maison = versionMaison(p, cat)
  return {
    id, seance: HYROX, nom: maison ? 'Course Hyrox, maison' : 'Course Hyrox', debut: t + DEPART,
    lignes: etapesCourse(h, p, cat).map((l) => {
      const e = cat.get(l.exercice)!
      return { ...l, nom: e.nom, unite: e.unite, charge: e.charge, faites: [], passe: false }
    }),
    i: 0, phase: 'serie', finRepos: 0, chrono: null, pause: null, poids: null, nombre: 1, mode: 'libre',
    course: { qui: h.qui, division: h.division, maison },
  }
}

/** Le poids d'une étape : l'officiel, sinon le dernier noté pour ce remplaçant. */
export const poidsEtape = (l: EnCours['lignes'][number], faites: SeanceFaite[]): number | null =>
  !l.charge ? null : l.kg ?? derniereFois(l.exercice, faites)?.series.at(-1)?.poids ?? null

/** L'étape en cours est finie. Sur la dernière, la course est finie aussi : i dépasse la liste. */
export function etapeFinie(e: EnCours, faites: SeanceFaite[], t: number): EnCours {
  const l = e.lignes[e.i]
  if (!l || t < e.debut) return e
  const serie = { poids: poidsEtape(l, faites), nombre: l.min, le: t }
  return { ...e, i: e.i + 1, lignes: e.lignes.map((x, k) => (k === e.i ? { ...x, faites: [serie] } : x)) }
}
/** Un toucher de trop : on revient à l'étape d'avant, son temps continue comme si rien ne s'était passé. */
export const etapeAvant = (e: EnCours): EnCours =>
  e.i === 0 ? e : { ...e, i: e.i - 1, lignes: e.lignes.map((x, k) => (k === e.i - 1 ? { ...x, faites: [] } : x)) }

/** null si aucune étape n'est finie. Une course arrêtée garde ses étapes faites. */
export function terminerCourse(e: EnCours, jours?: number): SeanceFaite | null {
  const exercices = e.lignes.filter((l) => l.faites.length).map((l) => ({ exercice: l.exercice, nom: l.nom, unite: l.unite, series: l.faites }))
  if (!exercices.length || !e.course) return null
  return { id: e.id, seance: HYROX, nom: e.nom, debut: e.debut, fin: exercices.at(-1)!.series[0].le, ressenti: null, exercices, course: e.course, ...(jours && { prevu: { series: ETAPES, jours } }) }
}

/* ---- Les temps ---- */
/** Le temps de chaque étape, en millisecondes. */
export function tempsEtapes(debut: number, etapes: { series: { le: number }[] }[]): number[] {
  const fins = etapes.flatMap((x) => x.series.map((s) => s.le))
  return fins.map((le, i) => Math.max(0, le - (i ? fins[i - 1] : debut)))
}
export const tempsDe = (f: SeanceFaite) => tempsEtapes(f.debut, f.exercices)
export const totalDe = (f: SeanceFaite) => f.fin - f.debut
export const complete = (f: SeanceFaite) => !!f.course && f.exercices.length === ETAPES
export const totalCourse = (temps: number[]) => temps.reduce((n, x, i) => (i % 2 ? n : n + x), 0)
export const totalAteliers = (temps: number[]) => temps.reduce((n, x, i) => (i % 2 ? n + x : n), 0)

const pareille = (a: Course, b?: Course) => !!b && a.qui === b.qui && a.division === b.division && a.maison === b.maison
/** Les courses finies qu'on peut comparer : même catégorie, même version (maison ou non). La plus récente d'abord. */
export const comparables = (c: Course, h: SeanceFaite[], avant = Infinity) =>
  h.filter((f) => complete(f) && pareille(c, f.course) && f.debut < avant).sort((a, b) => b.debut - a.debut)
export const meilleure = (l: SeanceFaite[]) => l.reduce<SeanceFaite | null>((m, f) => (!m || totalDe(f) < totalDe(m) ? f : m), null)

/** 5:02 ou 1:24:36. Les centièmes ne servent à rien ici. */
export function texteTemps(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), n = (x: number) => String(x).padStart(2, '0')
  return s < 3600 ? `${Math.floor(s / 60)}:${n(s % 60)}` : `${Math.floor(s / 3600)}:${n(Math.floor(s / 60) % 60)}:${n(s % 60)}`
}
/** −0:12 si c'est plus rapide, +0:12 sinon. */
export const texteEcart = (ms: number) => {
  const s = Math.trunc(ms / 1000)
  return `${s < 0 ? '−' : '+'}${texteTemps(Math.abs(s) * 1000)}`
}
