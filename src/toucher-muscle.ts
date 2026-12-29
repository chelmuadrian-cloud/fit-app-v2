import type { CORPS_MUSCLES } from './corps-muscles'
import { PRECISIONS, type Muscle, type Precision } from './donnees/exercices'

type Vue = (typeof CORPS_MUSCLES)['homme']['face']
type Point = readonly [number, number]

const formes = new WeakMap<Vue, { famille: Muscle; points: Point[] }[]>()
/** La famille d'une forme : la partie « Côté » appartient aux épaules. */
export const familleDe = (k: Muscle | Precision): Muscle => (k in PRECISIONS ? PRECISIONS[k as Precision].de : (k as Muscle))
const lire = (v: Vue) => {
  let l = formes.get(v)
  if (!l) formes.set(v, l = Object.entries(v.formes).flatMap(([k, d]) => d.slice(1, -1).split('ZM').map((f) => ({ famille: familleDe(k as Muscle | Precision), points: f.split('L').map((p) => p.split(' ').map(Number) as unknown as Point) }))))
  return l
}
const dedans = (l: Point[], x: number, y: number) => l.reduce((oui, [x1, y1], i) => {
  const [x2, y2] = l[(i || l.length) - 1]
  return (y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !oui : oui
}, false)
const ecart = (l: Point[], x: number, y: number) => Math.min(...l.map(([x1, y1], i) => {
  const [x2, y2] = l[(i || l.length) - 1], dx = x2 - x1, dy = y2 - y1
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy)
}))

/** Le muscle sous le doigt, sinon le plus proche à moins de « autour » : un petit muscle se touche aussi juste à côté. */
export function muscleTouche(v: Vue, x: number, y: number, autour: number): Muscle | null {
  const l = lire(v).map((f) => ({ m: f.famille, d: dedans(f.points, x, y) ? 0 : ecart(f.points, x, y) })).sort((a, b) => a.d - b.d)
  return l.length && l[0].d <= autour ? l[0].m : null
}
