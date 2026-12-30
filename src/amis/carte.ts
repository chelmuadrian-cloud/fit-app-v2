/**
 * La carte commune : où se tient chacun. La carte est une image livrée avec l'app ; chaque personne est dessinée sur le téléphone, vue d'en haut, puis posée à sa place.
 * Les nombres de VUE sont aussi dans public/3d/atelier.js et outils/carte/rendre.py ; les changer oblige à refaire la carte.
 */
import type { Look } from '../atelier'
import { mouvement } from '../scene3d'
import { lookVu, REPOS, reposDe } from './ma-vitrine'
import type { Vitrine } from './vitrine'

/** En points de la carte. */
export const MONDE = { l: 3500, h: 4090 }
const VUE = { az: 42, el: 36, d: 150, f: 9300, cible: [17.2, -0.2, 10.2] as const, W: 3500, H: 4100, x0: -95, y0: -190 }
const A = (VUE.az * Math.PI) / 180, E = (VUE.el * Math.PI) / 180
/** Un point du monde, en mètres, vu sur la carte. m : ce que mesure un mètre à cet endroit. */
export function projeter(x: number, y: number, z: number): { x: number; y: number; m: number } {
  const dx = x - VUE.cible[0], dy = y - VUE.cible[1], dz = z - VUE.cible[2]
  const droite = dx * Math.cos(A) - dz * Math.sin(A), avant = dx * Math.sin(A) + dz * Math.cos(A)
  const haut = dy * Math.cos(E) - avant * Math.sin(E), loin = VUE.d - (dy * Math.sin(E) + avant * Math.cos(E)), m = VUE.f / loin
  return { x: VUE.W / 2 - VUE.x0 + droite * m, y: VUE.H / 2 - VUE.y0 - haut * m, m }
}

/** r : l'angle, en degrés ; absent, la personne se tourne du côté où son geste se lit le mieux. geste : celui de la place, quand il est toujours le même. */
export type Place = { id: string; x: number; y: number; z: number; r?: number; geste?: string; assis?: true }
const SALLE = 0.012, BOIS = 0.03, HERBE = -0.375, PISTE = -0.385, DECK = 0.13
/** Les machines : elles sont là même quand personne ne s'en sert. Le nom commence par le geste de la machine. */
const m = (id: string, x: number, z: number, y = SALLE, r = 0): Place => ({ id, x, y, z, r, geste: id.split('-')[0] })
export const MACHINES: Place[] = [
  m('tapis-1', 4.2, 1.75), m('tapis-2', 5.5, 1.75), m('tapis-3', 6.8, 1.75), m('elliptique-1', 8.2, 1.75), m('velo-1', 9.4, 1.75), m('velo-2', 10.6, 1.75), m('escalier-1', 11.8, 1.75),
  m('tirv-1', 2.9, 4.5), m('tirh-1', 4.7, 4.8), m('press-1', 6.8, 5.1), m('tri-1', 8.6, 4.4), m('rameur-1', 10.4, 4.8), m('rameur-2', 11.7, 4.8), m('rameur-3', 13, 4.8), m('ski-1', 14.6, 3.6), m('ski-2', 15.9, 3.6),
  m('dc-1', 6.45, 8.1, BOIS), m('sqb-1', 8.7, 8, BOIS), m('trac-1', 3.3, 11.2), m('incl-1', 5.6, 11.3), m('spush-1', 3.6, 14.4, 0.014, 90), m('step-1', 10.6, 14.4, 0.014),
]
/** Des gestes qui vont sur la même machine. */
const SUR: Record<string, string> = { marche: 'tapis', jambes: 'trac', spull: 'spush' }
const p = (id: string, x: number, z: number, y = SALLE, r?: number): Place => ({ id, x, y, z, ...(r !== undefined && { r }) })
/** Où l'on s'entraîne sans machine : le plateau, les tapis de sol, la piste verte. */
const PLATEAU = [p('plateau-1', 3.6, 8, BOIS), p('plateau-2', 10.8, 8, BOIS), p('plateau-3', 13.4, 1.8), p('plateau-4', 2.55, 1.9)]
const TAPIS = [p('sol-1', 7.6, 11.2, 0.024), p('sol-2', 9.56, 11.2, 0.024), p('sol-3', 8.58, 11.2, 0.024)]
const LIGNE = [p('ligne-1', 6.6, 14.4, 0.014), p('ligne-2', 8.5, 14.4, 0.014)]
const AU_SOL = ['pompe4', 'gain4', 'pont', 'sup', 'pike', 'burpee']
/** Trop de monde : les allées. */
const ALLEES = [21.1, 21.1, 21.1, 21.1, 21.1, 21.1, 21.1].map((x, i) => p(`allee-${i + 1}`, x, [15.6, 12, 8.4, 4.8, 23.6, 27, 30][i], PISTE)).concat([18.2, 13.9, 11.4, 8.6, 5.4, 2.2, 25, 28.4, 31.8].map((x, i) => p(`allee-${i + 8}`, x, 19.5, PISTE)))
const sport = (id: string, geste: string, l: [number, number, number][], y: number): Place[] => l.map(([x, z, r], i) => ({ id: `${id}-${i + 1}`, x, y, z, r, geste }))
const SPORTS: Record<string, Place[]> = {
  basket: [...sport('basket', 'dribble', [[8.2, 29.2, 30], [10.6, 24.6, 38], [12.8, 28.4, 10], [3.6, 23.6, 60], [7, 23.2, 24]], HERBE), { id: 'panier', x: 5.6, y: -0.02, z: 27, r: -98, geste: 'basket' }],
  foot: sport('foot', 'foot', [[31.6, 6, 56], [28.4, 10.6, 28], [26, 4.6, 70], [30.8, 13.8, 40], [25.4, 13, 60], [33, 10.2, 30], [28.6, 2.4, 60]], HERBE),
  unihockey: sport('unihockey', 'unihockey', [[30.2, 24.2, 48], [26.6, 27.8, 52], [31.6, 28.4, 30], [25.6, 24, 70], [28.8, 29.6, 40]], HERBE),
  course: sport('course', 'run', [[21.6, 33.2, 90], [15.4, 33.2, 90], [27.8, 33.2, 90], [9.2, 33.2, 90], [18.5, 32.5, 90], [24.7, 32.5, 90], [12.3, 32.5, 90], [5, 33.2, 90], [31.6, 33.2, 90]], PISTE),
  velo: sport('velo', 'cycliste', [[27.5, 38.8, 90], [12.6, 38.8, 90], [20, 38.8, 90], [34, 38.8, 90], [5.6, 38.8, 90], [23.8, 37.2, -90], [16.4, 37.2, -90], [9, 37.2, -90]], PISTE),
  raquettes: [{ x: -13.6, y: 3.703, z: 14.2, r: -14 }, { x: -10.6, y: 4.259, z: 10.4, r: 55 }, { x: -11.9, y: 4.0, z: 12.3, r: 20 }].map((q, i) => ({ id: `raquettes-${i + 1}`, geste: 'raquettes', ...q })),
  autre: [p('dehors-1', 21.1, 19.4, PISTE), p('dehors-2', 17, 25.4, HERBE - 0.045), p('dehors-3', 24.4, 19.5, PISTE)],
}
/** Une semaine sans séance : le canapé, le téléphone à la main. */
const CANAPES: Place[] = [[14.3, 8.97, 0], [15.1, 8.97, 0], [13.02, 12.3, 90], [13.02, 11.5, 90], [15.9, 8.97, 0], [13.02, 10.7, 90]].map(([x, z, r], i) => ({ id: `canape-${i + 1}`, x, y: DECK, z, r, geste: i % 2 ? 'canape2' : 'canape', assis: true }))

export type Quelquun = { id: string; nom: string; vitrine: Vitrine; moi?: true }
/** machine : la machine vide qu'il remplace. */
export type Pose = Quelquun & { place: Place; geste: string; look: Look; repos: number | null; machine: boolean }

/**
 * Chacun là où il a fait sa dernière séance. Moi d'abord, puis du plus récent au plus ancien : le premier garde la place.
 * Machine prise : l'exercice d'avant ; sinon, une place libre. Toujours le même résultat pour les mêmes données.
 */
export function placer(gens: Quelquun[], t = Date.now(), centre?: string): Pose[] {
  const pris = new Set<string>(), libre = (l: Place[]) => l.find((x) => !pris.has(x.id))
  const ordre = gens.filter((g) => g.vitrine.carte || g.moi).sort((a, b) => Number(!!b.moi) - Number(!!a.moi) || (b.vitrine.dernier ?? '').localeCompare(a.vitrine.dernier ?? '') || a.id.localeCompare(b.id))
  const poses = ordre.flatMap((g): Pose[] => {
    const v = g.vitrine, repos = reposDe(v, t), c = v.carte ?? { lieu: 'salle', geste: 'droit' }
    const poser = (place: Place | undefined, geste: string, machine = false): Pose[] => { if (!place) return []; pris.add(place.id); return [{ ...g, place, geste, look: lookVu(v), repos, machine }] }
    if (repos !== null && repos >= REPOS) { const s = libre(CANAPES); if (s) return poser(s, s.geste!) }
    else if (SPORTS[c.lieu]) { const s = libre(SPORTS[c.lieu]); if (s) return poser(s, s.geste ?? (v.pose || 'droit')) }
    else {
      const gestes = [...new Set([c.geste, ...[...(v.seances[0]?.exos ?? [])].reverse().map(([id]) => mouvement(id) ?? '')])].filter((x) => x && x !== 'wall' && x !== 'droit' && x !== 'run')
      for (const x of gestes) {
        const l = MACHINES.filter((q) => q.geste === (SUR[x] ?? x))
        if (l.length) { const s = libre(l); if (s) return poser(s, x, true) }
        else { const s = libre([...(AU_SOL.includes(x) ? TAPIS : /^(farm|fente|fentec|fentesac|corde)$/.test(x) ? LIGNE : []), ...PLATEAU, ...ALLEES]); if (s) return poser(s, x) }
      }
    }
    return poser(libre([...PLATEAU, ...ALLEES]), v.pose || 'droit')
  })
  // À guichets fermés, le contact choisi depuis la rangée peut occuper une
  // place libre de matériel. Ne jamais déplacer la personne qui ouvre la carte.
  if (centre && !poses.some((q) => q.id === centre)) {
    const g = ordre.find((x) => x.id === centre)
    const place = [...poses].reverse().find((q) => !q.moi && !q.place.geste)
    if (g && place) poses[poses.indexOf(place)] = { ...g, place: place.place, geste: g.vitrine.pose || 'droit', look: lookVu(g.vitrine), repos: reposDe(g.vitrine, t), machine: false }
  }
  return poses
}
/** Le morceau de carte où tient quelqu'un, son matériel et son ombre. */
export function rectDe(q: Place): [number, number, number, number] {
  const c = projeter(q.x, q.y, q.z), k = c.m / 62
  return [Math.round(c.x - 112 * k), Math.round(c.y - 176 * k), Math.round(224 * k), Math.round(256 * k)]
}
/** Ce qui est plus près de nous se dessine par-dessus. */
export const devant = (q: Place) => Math.round((q.x * Math.sin(A) + q.z * Math.cos(A)) * 10) + 1000
/** Où poser le nom : au-dessus de la tête. */
export const teteDe = (q: Place, geste: string) => projeter(q.x, q.y + (q.assis ? 1.32 : /^(dc|dch|hip|pont|sup|gain4|pompe4|rameur|press|incl|pike|burpee)$/.test(geste) ? 1.15 : /^(basket|trac|jambes)$/.test(geste) ? 2.25 : 1.95), q.z)
