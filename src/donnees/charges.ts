import type { Ligne } from './programme'

/** La fiche et la liste ne lisent que le programme. Une charge absente reste vide. */
export const poidsProgramme = (l: Pick<Ligne, 'poids' | 'kg'>, charge: boolean) =>
  charge ? l.poids?.kg ?? l.kg ?? null : null

/** Une même limite pour la saisie, les propositions et les données persistées. */
export const POIDS_MAX = 1000
export const poidsValide = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= POIDS_MAX
export const arrondi = (x: number) => Math.round(x * 100) / 100

/** Au-delà des écarts réglés, garder celui de la dernière série. */
type Variable = Pick<Ligne, 'ecarts'>
export const ecart = (l: Variable, k: number) => l.ecarts?.[Math.min(k, l.ecarts.length - 1)] ?? 0
export const maximumInitial = (l: Variable & Pick<Ligne, 'series'>) =>
  arrondi(POIDS_MAX - Math.max(0, ...(l.ecarts?.slice(0, l.series) ?? [])))

export const chargesPossibles = (l: Variable & Pick<Ligne, 'series'>, kg: number) =>
  kg <= maximumInitial(l) && !l.ecarts?.slice(0, l.series).some((x) => arrondi(kg + x) < 0)

/** Une proposition hors limite reste à renseigner. Ne jamais inventer une charge de remplacement. */
export function poidsSerie(l: Variable, k: number, kg: number | null, origine = 0): number | null {
  if (kg === null) return null
  const valeur = arrondi(kg + ecart(l, k) - ecart(l, origine))
  return poidsValide(valeur) ? valeur : null
}
