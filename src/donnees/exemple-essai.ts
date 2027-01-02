import type { Donnees, Ecriture } from './base'
import { EXERCICES } from './exercices'
import type { Ligne, Programme } from './programme'
import type { ExerciceFait, SeanceFaite, Serie } from './seance'

/**
 * Version d'essai seulement : un programme et six séances fictives, pour voir « Dernière fois », « Record »
 * et « Dernière séance » sans s'entraîner six fois. La compilation l'enlève de la vraie app ; `outils/qa/parcours.cjs` le vérifie.
 */
const ID = 'essai6seances'
const JOUR = 86_400_000
/** Chaque exercice a sa propre place : une vraie séance faite dans l'essai ne change pas l'exemple. */
const ligne = (id: string, exercice: string, x: Partial<Ligne>): Ligne => ({ id, exercice, series: 3, min: 12, max: 12, repos: 90, place: `essai${id}`, ...x })

function programme(t: number): Programme {
  // « Haut du corps » est prévu le jour même : « Commencer » est tout de suite dans Ma salle
  const jour = (new Date(t).getDay() + 6) % 7
  const choisi = (kg: number, jours = 40) => ({ poids: { kg, le: t - jours * JOUR } })
  return {
    id: ID, nom: '6 séances test', base: 'muscle|moyen|salle||3|45',
    plan: [{ id: 'essaij1', jour, le: t, seance: 'essaihaut' }, { id: 'essaij2', jour: (jour + 4) % 7, le: t, seance: 'essaijambes' }],
    seances: [
      { id: 'essaihaut', nom: 'Haut du corps', exercices: [
        ligne('a', 'developpe-incline', choisi(30)),
        ligne('b', 'tirage-vertical', { ...choisi(50), groupe: 'essaig' }),
        ligne('c', 'curl-incline', { ...choisi(10), groupe: 'essaig' }),
        // le poids de la fiche a changé hier, après la dernière séance : c'est lui qui compte
        ligne('d', 'elevations', { ...choisi(9, 1), repos: 60 }),
        ligne('e', 'gainage', { min: 30, max: 45, repos: 60 }),
      ] },
      { id: 'essaijambes', nom: 'Jambes', exercices: [
        // une série de plus que la dernière fois
        ligne('f', 'presse', { ...choisi(100), series: 4, repos: 120 }),
        // aucun poids dans la fiche
        ligne('g', 'leg-curl', {}),
        ligne('h', 'fentes', { ...choisi(14), deux: true, cote: 'jambe' }),
        ligne('i', 'mollets-machine', { ...choisi(40), min: 15, max: 15, repos: 60 }),
      ] },
    ],
  }
}

/** Poids et répétitions de chaque série, séance après séance. Les dernières jambes sont un mauvais jour. */
type Faites = [number | null, number][]
const FAIT: Record<string, [Faites, Faites, Faites]> = {
  a: [[[26, 12], [28, 10], [30, 8]], [[28, 12], [30, 10], [36, 5]], [[30, 12], [32, 10], [34, 8]]],
  b: [[[45, 12], [50, 10], [50, 9]], [[50, 12], [50, 11], [55, 8]], [[50, 12], [55, 10], [57.5, 8]]],
  c: [[[10, 12], [10, 10], [10, 9]], [[10, 12], [12, 9], [12, 8]], [[10, 12], [12, 10], [14, 7]]],
  d: [[[7, 12], [7, 12], [7, 10]], [[7, 12], [8, 11], [8, 10]], [[8, 12], [8, 12], [8, 11]]],
  e: [[[null, 30], [null, 30], [null, 25]], [[null, 40], [null, 35], [null, 30]], [[null, 45], [null, 40], [null, 35]]],
  f: [[[90, 12], [100, 10], [100, 9]], [[100, 12], [110, 10], [120, 8]], [[100, 10], [110, 7], [110, 6]]],
  g: [[[30, 12], [30, 11], [30, 10]], [[30, 12], [35, 10], [35, 9]], [[30, 12], [35, 9], [40, 6]]],
  h: [[[12, 12], [12, 11], [12, 10]], [[12, 12], [14, 10], [14, 10]], [[12, 12], [14, 9], [14, 8]]],
  i: [[[35, 15], [35, 14], [35, 12]], [[40, 15], [40, 13], [40, 12]], [[40, 14], [40, 12], [40, 10]]],
}
/** Combien de jours avant aujourd'hui : six séances en cinq semaines. */
const QUAND = { essaihaut: [35, 21, 7], essaijambes: [31, 17, 3] }

export function seancesTest(t: number): SeanceFaite[] {
  const p = programme(t)
  return p.seances.flatMap((s) => QUAND[s.id as keyof typeof QUAND].map((jours, n): SeanceFaite => {
    const d = new Date(t - jours * JOUR)
    d.setHours(18, 15, 0, 0)
    const debut = d.getTime()
    let m = debut
    const exercices = s.exercices.map((l): ExerciceFait => {
      const e = EXERCICES.find((x) => x.id === l.exercice)!
      const series = FAIT[l.id][n].map(([poids, nombre]): Serie => ({ poids, nombre, le: (m += 150_000) }))
      return { exercice: l.exercice, nom: e.nom, unite: e.unite, series, ...(l.deux && { deux: true as const }), ...(l.cote && { cote: l.cote }), place: l.place }
    })
    return { id: `${s.id}${n + 1}`, seance: s.id, nom: s.nom, debut, fin: m + 60_000, ressenti: n === 2 && s.id === 'essaijambes' ? 'dur' : 'juste', exercices }
  }))
}

type Ici = Pick<Donnees, 'programme' | 'autres' | 'historique' | 'buts'>
export const exempleLa = (d: Ici) => d.programme?.id === ID || d.autres.some((p) => p.id === ID) || seancesTest(0).some((f) => d.historique.some((x) => x.id === f.id))
/** L'exemple devient le programme en cours ; celui d'avant reste dans la liste. Il ne fait gagner aucun objectif. */
export const ajouterExemple = (d: Ici, t: number): Ecriture => ({
  programme: programme(t), autres: [...(d.programme && d.programme.id !== ID ? [d.programme] : []), ...d.autres.filter((p) => p.id !== ID)], seances: seancesTest(t), buts: d.buts,
})
/** Enlève seulement l'exemple. Le programme d'avant redevient celui en cours. */
export function enleverExemple(d: Ici): Ecriture {
  const autres = d.autres.filter((p) => p.id !== ID), ids = new Set(seancesTest(0).map((f) => f.id))
  const supprimer = d.historique.filter((f) => ids.has(f.id)).map((f) => f.id)
  return d.programme?.id === ID ? { programme: autres[0] ?? null, autres: autres.slice(1), supprimer } : { autres, supprimer }
}
