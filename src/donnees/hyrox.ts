import { ATELIERS, chargeOfficielle, prefixePalier, type Atelier, type Hyrox, type Paliers, type Reponses } from './ateliers'
export * from './ateliers'
import { possible, type Catalogue, type Exercice } from './exercices'
import { geneDe, menager, type Gene } from './genes'
import type { Profil } from './profil'
import { composer, nouvelId, signature, type Ligne, type Programme, type Seance } from './programme'
import { debutJour, enDate, jourDe, lireDate, plusJours, type Case } from './semaine'
import { nombreSeries, type SeanceFaite } from './seance'

export const PALIERS = ['La moitié des distances', 'Les trois quarts', 'Le tout, en deux fois', 'Les distances officielles'] as const
const REPOS = [90, 60, 60, 60]
/** Un remplaçant se compte en répétitions ou en secondes. */
const PALIERS_REP: Paliers = [[2, 12], [3, 12], [2, 25], [1, 50]]
const PALIERS_S: Paliers = [[2, 30], [3, 30], [2, 45], [1, 90]]

/** Course et ateliers enchaînés, sans repos : les quatre ateliers qui pèsent le plus sur les jambes, chacun après un bout de course. */
const ENCHAINES = ['sled-push', 'burpee-saut', 'fentes-sac', 'wall-balls']
const COURSE = [500, 500, 1000, 1000]
const PART = [0.25, 0.5, 0.5, 1]
const partDe = (total: number, p: number) => Math.max(total === 50 ? 25 : 1, Math.round(total * PART[p]))

const remplacants = new Set(ATELIERS.flatMap((a) => a.sinon))
/** Ce qu'il faut faire d'un exercice à un palier (0 à 3), ou null si l'app n'a rien à en dire. */
function dose(e: Exercice, p: number, enchaine: boolean): Pick<Ligne, 'series' | 'min' | 'max' | 'repos'> | null {
  const a = ATELIERS.find((x) => x.id === e.id)
  if (enchaine) {
    const q = e.id === 'course' ? COURSE[p] : a ? partDe(a.total, p) : remplacants.has(e.id) ? [12, 25, 25, 50][p] : 0
    return q ? { series: 1, min: q, max: q, repos: 0 } : null
  }
  const paliers = a?.paliers ?? (remplacants.has(e.id) ? (e.unite === 's' ? PALIERS_S : PALIERS_REP) : null)
  if (!paliers) return null
  const [series, q] = paliers[p]
  return { series, min: q, max: q, repos: REPOS[p] }
}

/** L'atelier lui-même, ou ce qui s'en approche avec le matériel de la maison. */
export function exerciceAtelier(a: Atelier, p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue, pris: Set<string> = new Set(), genes: Gene[] = []): Exercice | null {
  const choix = [a.id, ...a.sinon].map((id) => cat.get(id)!)
    .filter((e) => possible(e, p) && !pris.has(e.id) && !geneDe(e, genes)?.evite)
  return menager(choix, genes)[0] ?? null
}
/** L’épreuve officielle reste entière. Dans la préparation, repérer les ateliers sans équivalent. */
export const aAdapter = (h: Hyrox | undefined, s: Seance) =>
  h && (s.id === h.ateliers ? s.exercices.length < ATELIERS.length :
    s.id === h.enchaine && s.exercices.length < 2 * ENCHAINES.length)

/** Une salle Hyrox a tout ; à la maison, un seul remplaçant suffit pour que les temps ne se comparent pas à une vraie course. */
export const versionMaison = (p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue) => ATELIERS.some((a) => !possible(cat.get(a.id)!, p))

/** p : le palier, de 0 à 3. */
export const ligneAtelier = (e: Exercice, p: number, enchaine: boolean, h: Pick<Hyrox, 'qui' | 'division'>): Ligne => {
  const a = ATELIERS.find((x) => x.id === e.id)
  const kg = a && chargeOfficielle(a, h)
  return { id: prefixePalier(e.id) + nouvelId(), exercice: e.id, ...dose(e, p, enchaine)!, ...(kg !== undefined && { kg }) }
}

/** Par nombre de jours : ce qu'on fait, et quand. Jamais les mêmes muscles deux jours de suite. */
const SEMAINES: Record<Profil['jours'], { ateliers: number; enchaine: number; force?: number; course: number[] }> = {
  2: { ateliers: 1, enchaine: 5, course: [] },
  3: { force: 0, ateliers: 2, enchaine: 5, course: [] },
  4: { force: 0, course: [1], ateliers: 3, enchaine: 5 },
  5: { force: 0, course: [1, 4], ateliers: 2, enchaine: 5 },
  6: { force: 0, course: [1, 3, 6], ateliers: 2, enchaine: 5 },
}
const MINUTES_COURSE: Record<Profil['niveau'], number> = { debutant: 25, moyen: 35, avance: 45 }

export function creerHyrox(r: Reponses & { nom: string; jours: Profil['jours'] }, p: Profil, cat: Catalogue, t: number, genes: Gene[] = []): Programme {
  const sem = SEMAINES[r.jours]
  const pris = new Set<string>()
  const ateliers: Seance = { id: prefixePalier() + nouvelId(), nom: 'Ateliers', exercices: [] }
  for (const a of ATELIERS) {
    const e = exerciceAtelier(a, p, cat, pris, genes)
    if (!e) continue
    pris.add(e.id)
    ateliers.exercices.push(ligneAtelier(e, 0, false, r))
  }
  const course = cat.get('course')!
  const courir = !geneDe(course, genes)?.evite
  const enchaine: Seance = { id: prefixePalier() + nouvelId(), nom: 'Course et ateliers', exercices: [] }
  pris.clear()
  for (const id of ENCHAINES) {
    const e = exerciceAtelier(ATELIERS.find((a) => a.id === id)!, p, cat, pris, genes)
    if (!e) continue
    pris.add(e.id)
    if (courir) enchaine.exercices.push(ligneAtelier(course, 0, true, r))
    enchaine.exercices.push(ligneAtelier(e, 0, courir, r))
  }
  const force = sem.force === undefined ? null : { ...composer('corpsA', { ...p, objectif: 'hyrox' }, cat, undefined, genes), nom: 'Force' }
  const seances = [...(force ? [force] : []), ateliers, enchaine]
  const cardio = p.lieu === 'maison' && p.materiel.includes('tapis') ? 'tapis-course' : 'course-duree'
  const case_ = (jour: number, quoi: { seance: string } | { cardio: string; minutes: number }): Case => ({ id: nouvelId(), jour, le: t, ...quoi })
  return {
    id: nouvelId(), nom: r.nom, base: signature(p), seances,
    plan: [
      ...(force ? [case_(sem.force!, { seance: force.id })] : []),
      case_(sem.ateliers, { seance: ateliers.id }), case_(sem.enchaine, { seance: enchaine.id }),
      ...(!geneDe(cat.get(cardio)!, genes)?.evite ? sem.course.map((j) => case_(j, { cardio, minutes: MINUTES_COURSE[p.niveau] })) : []),
    ],
    hyrox: { qui: r.qui, division: r.division, date: r.date, palier: 1, le: t, depuis: t, ateliers: ateliers.id, enchaine: enchaine.id },
  }
}

/* ---- La date ---- */
export { enDate, lireDate }
/** Jours d'ici à la course. 0 : aujourd'hui. Négatif : elle est passée. */
export const joursAvant = (date: string, t: number) => Math.round((debutJour(jourDe(date)) - debutJour(t)) / 86_400_000)
export const texteAvant = (n: number) => (n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n > 0 ? `dans ${n} jours` : 'passée')
export const texteDateCourse = (date: string) => new Date(jourDe(date)).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
/** Une première proposition : un samedi, dans trois mois. */
export const dateProposee = (t: number) => {
  const d = plusJours(t, 84)
  return enDate(plusJours(d, 6 - new Date(d).getDay()))
}

/* ---- Les paliers ---- */
const SEMAINE = 7 * 86_400_000
export type Etape = { palier: number; raison: string }
/** Combien de séances « Ateliers » complètes, et pas trop dures, depuis qu'on est à ce palier. */
export const reussies = (h: Hyrox, faites: SeanceFaite[]) =>
  faites.filter((f) => f.seance === h.ateliers && f.debut >= h.le && f.ressenti !== 'dur' && nombreSeries(f) >= (f.prevu?.series ?? 1)).length
export const REUSSITES = 2

/**
 * Le palier à proposer, ou null s'il n'y a rien à changer. L'app propose, la personne décide.
 * Avec une date : la montée est répartie jusqu'à la course, un palier par semaine au plus, puis une dernière semaine légère.
 * Sans date : deux séances « Ateliers » réussies font monter d'un palier.
 */
export function palierPropose(h: Hyrox, faites: SeanceFaite[], t: number): Etape | null {
  const n = h.date === null ? -1 : joursAvant(h.date, t)
  if (n >= 0 && n <= 7) return h.palier === 1 ? null : { palier: 1, raison: 'Semaine de la course' }
  if (n > 7) {
    const fin = jourDe(h.date!) - SEMAINE
    const part = (t - h.depuis) / Math.max(1, fin - h.depuis)
    const palier = Math.min(4, 1 + Math.floor(4 * part), 1 + Math.floor((t - h.depuis) / SEMAINE))
    return palier > h.palier && t - h.le >= SEMAINE * 0.8 ? { palier: h.palier + 1, raison: `Palier ${h.palier + 1} sur 4` } : null
  }
  return h.palier < 4 && reussies(h, faites) >= REUSSITES ? { palier: h.palier + 1, raison: `Palier ${h.palier + 1} sur 4` } : null
}

/** Pour un programme antérieur au marquage, il faut retrouver le mouvement
 * à la place de son atelier (ou un de ses remplaçants). En cas de doute, garder la ligne. */
function originePalier(s: Seance, l: Ligne, i: number, h: Hyrox, courir: boolean) {
  if (s.id.startsWith(prefixePalier())) return l.id.startsWith(prefixePalier(l.exercice))
  if (courir && i % 2 === 0) return i < 2 * ENCHAINES.length && l.exercice === 'course'
  const id = ENCHAINES[courir ? Math.floor(i / 2) : i]
  const a = s.id === h.ateliers ? ATELIERS[i] : ATELIERS.find((a) => a.id === id)
  return a && (a.id === l.exercice || a.sinon.includes(l.exercice))
}

/** Changer seulement les lignes générées dont les réglages sont encore ceux du palier. */
export function passerPalier(p: Programme, palier: number, cat: Catalogue, t: number): Programme {
  const h = p.hyrox!
  return {
    ...p, hyrox: { ...h, palier, le: t },
    seances: p.seances.map((s) => {
      if (s.id !== h.ateliers && s.id !== h.enchaine) return s
      const courir = s.id === h.enchaine && s.exercices.some((x) => x.exercice === 'course')
      const exercices = s.exercices.map((l, i) => {
        if (!originePalier(s, l, i, h, courir) || l.groupe || l.repetitions || l.ecarts || l.poids || l.drop || l.echauffement || l.cote || l.deux || l.place || l.saut) return l
        const e = cat.get(l.exercice)!, avant = dose(e, h.palier - 1, courir)
        if (!avant || l.series !== avant.series || l.min !== avant.min || l.max !== avant.max || l.repos !== avant.repos) return l
        return { ...l, ...dose(e, palier - 1, courir) }
      })
      return { ...s, exercices }
    }),
  }
}

/** Nouvelle catégorie : les charges officielles suivent. Nouvelle date : la montée se compte depuis aujourd'hui. */
export function changerCourse(p: Programme, r: Reponses, t: number): Programme {
  const h = p.hyrox!
  return {
    ...p, hyrox: { ...h, ...r, ...(r.date !== h.date && { depuis: t }) },
    seances: p.seances.map((s) => ({
      ...s, exercices: s.exercices.map((l) => {
        const a = l.kg === undefined ? undefined : ATELIERS.find((x) => x.id === l.exercice)
        return a ? { ...l, kg: chargeOfficielle(a, r) } : l
      }),
    })),
  }
}

/** Le programme daté dont la course est la plus proche, pour le compte à rebours. */
export const prochaineCourse = (l: Programme[], t: number): { programme: Programme; jours: number } | null =>
  l.flatMap((programme) => (programme.hyrox?.date ? [{ programme, jours: joursAvant(programme.hyrox.date, t) }] : []))
    .filter((x) => x.jours >= 0).sort((a, b) => a.jours - b.jours)[0] ?? null
