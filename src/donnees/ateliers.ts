import { lireDate } from './agenda'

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

/** Les nouvelles séances à paliers et leurs lignes générées ont un préfixe
 * alphanumérique. Garder la même ligne en remplaçant le mouvement la rend manuelle. */
export const prefixePalier = (exercice = '') => `hyrox${exercice.replaceAll('-', '')}0`

type Paire = readonly [open: number, pro: number]
export type Paliers = readonly (readonly [series: number, quantite: number])[]
export type Atelier = {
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

export function lireHyrox(x: unknown): Hyrox | null {
  const h = x as Hyrox | null
  const nombre = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0
  if (!h || typeof h !== 'object' || !Object.hasOwn(QUI, h.qui) || !Object.hasOwn(DIVISIONS, h.division)) return null
  if (h.date !== null && !lireDate(h.date)) return null
  if (![1, 2, 3, 4].includes(h.palier) || !nombre(h.le) || !nombre(h.depuis)) return null
  if (![h.ateliers, h.enchaine].every((s) => typeof s === 'string' && /^[a-z0-9]+$/.test(s))) return null
  return { qui: h.qui, division: h.division, date: h.date, palier: h.palier, le: h.le, depuis: h.depuis, ateliers: h.ateliers, enchaine: h.enchaine }
}
