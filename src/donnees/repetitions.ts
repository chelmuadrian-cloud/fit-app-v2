import type { Ligne } from './programme'

type Plan = Pick<Ligne, 'series' | 'max' | 'repetitions'>

/** L'ancien maximum est l'objectif unique. Une série ajoutée reprend la dernière. */
export const objectifRep = (l: Pick<Plan, 'max' | 'repetitions'>, k: number) =>
  l.repetitions?.[Math.min(k, l.repetitions.length - 1)] ?? l.max

export const objectifsRep = (l: Plan) => Array.from({ length: l.series }, (_, k) => objectifRep(l, k))

/** Un seul nombre tant que toutes les séries se ressemblent. Les deux champs
 * historiques restent compatibles avec les sauvegardes et les autres unités. */
export function reglerReps(valeurs: number[]): Pick<Ligne, 'min' | 'max' | 'repetitions'> {
  const n = valeurs[0]
  return { min: n, max: n, repetitions: valeurs.some((x) => x !== n) ? valeurs : undefined }
}

/** Les tours peuvent aussi changer quand on associe deux exercices. */
export function ajusterReps(l: Ligne): Ligne {
  if (!l.repetitions || l.repetitions.length === l.series) return l
  return { ...l, ...reglerReps(objectifsRep(l)) }
}
