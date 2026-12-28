import { possible, type Catalogue, type Exercice } from './exercices'
import type { Gene } from './genes'
import type { Profil } from './profil'
import { composer, nouvelId, signature, type Ligne, type Programme, type Seance } from './programme'
import { debutJour, plusJours, type Case } from './semaine'
import { nombreSeries, type SeanceFaite } from './seance'

/**
 * Un programme qui prépare une course Hyrox. Les ateliers, les distances et les charges viennent de hyrox.com
 * (« The Fitness Race », relu le 28 décembre 2026) : à revérifier à chaque nouvelle saison.
 */
export const QUI = { femmes: 'Femmes', hommes: 'Hommes' } as const
export const DIVISIONS = { open: 'Open', pro: 'Pro' } as const
export type Hyrox = {
  qui: keyof typeof QUI
  division: keyof typeof DIVISIONS
  /** Le jour de la course, AAAA-MM-JJ. null : libre, sans date. */
  date: string | null
  /** De 1 à 4 : la part des distances officielles qu'on fait à l'entraînement. */
  palier: number
  /** Quand ce palier a été pris, et quand la préparation a commencé. */
  le: number
  depuis: number
  /** Les deux séances que les paliers règlent. */
  ateliers: string
  enchaine: string
}
export type Reponses = Pick<Hyrox, 'qui' | 'division' | 'date'>

type Paire = readonly [open: number, pro: number]
type Paliers = readonly (readonly [series: number, quantite: number])[]
type Atelier = {
  id: string
  /** À faire en course, en mètres ou en répétitions. */
  total: number
  kg?: { femmes: Paire; hommes: Paire }
  /** Une charge dans chaque main. */
  deux?: boolean
  paliers: Paliers
  /** Sans le matériel : le premier possible, du plus proche au plus simple. */
  sinon: string[]
}
/** Les 8 ateliers, dans l'ordre de la course. Chacun suit un kilomètre à pied. */
export const ATELIERS: Atelier[] = [
  { id: 'skierg', total: 1000, paliers: [[2, 250], [3, 250], [2, 500], [1, 1000]], sinon: ['rowing-elastique', 'swing', 'tirage-vertical', 'souleve-roumain', 'superman'] },
  { id: 'sled-push', total: 50, kg: { femmes: [102, 152], hommes: [152, 202] }, paliers: [[1, 25], [2, 20], [2, 25], [1, 50]], sinon: ['presse', 'squat-halteres', 'montees-banc', 'squat-corps'] },
  { id: 'sled-pull', total: 50, kg: { femmes: [78, 103], hommes: [103, 153] }, paliers: [[1, 25], [2, 20], [2, 25], [1, 50]], sinon: ['rowing-halteres', 'rowing-barre', 'rowing-elastique', 'pont'] },
  { id: 'burpee-saut', total: 80, paliers: [[2, 20], [3, 20], [2, 40], [1, 80]], sinon: [] },
  { id: 'rameur', total: 1000, paliers: [[2, 250], [3, 250], [2, 500], [1, 1000]], sinon: ['swing', 'souleve-roumain', 'corde', 'pompes'] },
  { id: 'farmers', total: 200, kg: { femmes: [16, 24], hommes: [24, 32] }, deux: true, paliers: [[2, 50], [3, 50], [2, 100], [1, 200]], sinon: ['gainage'] },
  { id: 'fentes-sac', total: 100, kg: { femmes: [10, 20], hommes: [20, 30] }, paliers: [[2, 25], [3, 25], [2, 50], [1, 100]], sinon: ['fentes', 'fentes-corps'] },
  { id: 'wall-balls', total: 100, kg: { femmes: [4, 6], hommes: [6, 9] }, paliers: [[2, 25], [3, 25], [2, 50], [1, 100]], sinon: ['goblet', 'mollets'] },
]
export const chargeOfficielle = (a: Atelier, h: Pick<Hyrox, 'qui' | 'division'>): number | undefined => a.kg?.[h.qui][h.division === 'pro' ? 1 : 0]
export const texteCharge = (a: Atelier, h: Pick<Hyrox, 'qui' | 'division'>): string => {
  const kg = chargeOfficielle(a, h)
  return kg === undefined ? '' : texteKg(a.id, kg)
}
/** Un atelier qui a une charge officielle. */
export const aCharge = (exercice: string) => ATELIERS.some((a) => a.id === exercice && a.kg)
/** 152 kg, ou 2 × 24 kg pour une charge dans chaque main. */
export const texteKg = (exercice: string, kg: number) => `${ATELIERS.find((a) => a.id === exercice)?.deux ? '2\u00a0×\u00a0' : ''}${String(kg).replace('.', ',')}\u00a0kg`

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
export function exerciceAtelier(a: Atelier, p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue, pris: Set<string> = new Set()): Exercice | null {
  return [a.id, ...a.sinon].map((id) => cat.get(id)!).find((e) => possible(e, p) && !pris.has(e.id)) ?? null
}
/** Une salle Hyrox a tout ; à la maison, un seul remplaçant suffit pour que les temps ne se comparent pas à une vraie course. */
export const versionMaison = (p: Pick<Profil, 'lieu' | 'materiel'>, cat: Catalogue) => ATELIERS.some((a) => !possible(cat.get(a.id)!, p))

/** p : le palier, de 0 à 3. */
export const ligneAtelier = (e: Exercice, p: number, enchaine: boolean, h: Pick<Hyrox, 'qui' | 'division'>): Ligne => {
  const a = ATELIERS.find((x) => x.id === e.id)
  const kg = a && chargeOfficielle(a, h)
  return { id: nouvelId(), exercice: e.id, ...dose(e, p, enchaine)!, ...(kg !== undefined && { kg }) }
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
  const ateliers: Seance = { id: nouvelId(), nom: 'Ateliers', exercices: [] }
  for (const a of ATELIERS) {
    const e = exerciceAtelier(a, p, cat, pris)
    if (!e) continue
    pris.add(e.id)
    ateliers.exercices.push(ligneAtelier(e, 0, false, r))
  }
  const enchaine: Seance = { id: nouvelId(), nom: 'Course et ateliers', exercices: [] }
  pris.clear()
  for (const id of ENCHAINES) {
    const e = exerciceAtelier(ATELIERS.find((a) => a.id === id)!, p, cat, pris)
    if (!e) continue
    pris.add(e.id)
    enchaine.exercices.push(ligneAtelier(cat.get('course')!, 0, true, r), ligneAtelier(e, 0, true, r))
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
      ...sem.course.map((j) => case_(j, { cardio, minutes: MINUTES_COURSE[p.niveau] })),
    ],
    hyrox: { qui: r.qui, division: r.division, date: r.date, palier: 1, le: t, depuis: t, ateliers: ateliers.id, enchaine: enchaine.id },
  }
}

/* ---- La date ---- */
/** Midi : un jour reste le même jour, heure d'été comprise. */
const jourDe = (date: string) => new Date(`${date}T12:00:00`).getTime()
export const enDate = (t: number) => {
  const d = new Date(t), n = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`
}
/** Jours d'ici à la course. 0 : aujourd'hui. Négatif : elle est passée. */
export const joursAvant = (date: string, t: number) => Math.round((debutJour(jourDe(date)) - debutJour(t)) / 86_400_000)
export const texteAvant = (n: number) => (n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n > 0 ? `dans ${n} jours` : 'passée')
export const texteDateCourse = (date: string) => new Date(jourDe(date)).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
export const lireDate = (x: unknown): string | null => (typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x) && !Number.isNaN(jourDe(x)) && enDate(jourDe(x)) === x ? x : null)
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

/** Change les distances des deux séances. Ce que la personne a ajouté elle-même ne bouge pas. */
export function passerPalier(p: Programme, palier: number, cat: Catalogue, t: number): Programme {
  const h = p.hyrox!
  return {
    ...p, hyrox: { ...h, palier, le: t },
    seances: p.seances.map((s) => (s.id !== h.ateliers && s.id !== h.enchaine ? s : {
      ...s, exercices: s.exercices.map((l) => ({ ...l, ...dose(cat.get(l.exercice)!, palier - 1, s.id === h.enchaine) })),
    })),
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

export function lireHyrox(x: unknown): Hyrox | null {
  const h = x as Hyrox | null
  const nombre = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0
  if (!h || typeof h !== 'object' || !Object.hasOwn(QUI, h.qui) || !Object.hasOwn(DIVISIONS, h.division)) return null
  if (h.date !== null && !lireDate(h.date)) return null
  if (![1, 2, 3, 4].includes(h.palier) || !nombre(h.le) || !nombre(h.depuis)) return null
  if (![h.ateliers, h.enchaine].every((s) => typeof s === 'string' && /^[a-z0-9]+$/.test(s))) return null
  return { qui: h.qui, division: h.division, date: h.date, palier: h.palier, le: h.le, depuis: h.depuis, ateliers: h.ateliers, enchaine: h.enchaine }
}
