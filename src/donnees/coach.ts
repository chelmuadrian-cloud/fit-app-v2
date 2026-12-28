import { pasPoids, possible, VARIANTES, type Catalogue, type Exercice } from './exercices'
import type { Profil } from './profil'
import type { Ligne } from './programme'
import { points, suivis, type Suivi } from './progres'
import { estCardio, texteNombre, type Ressenti, type SeanceFaite, type Serie } from './seance'

const JOUR = 86_400_000
export const PERIODE_BILAN = 56 * JOUR

/** Une proposition, jamais une obligation : tout reste modifiable. nombres : une valeur par série. */
export type Conseil = { texte: string; poids: number | null; nombres: number[]; variante?: string }

type Fois = { le: number; series: Serie[]; ressenti: Ressenti | null }
function foisPrecedentes(id: string, h: SeanceFaite[]): Fois[] {
  return h
    // 20 minutes de vélo ne disent rien des 3 minutes d'une séance, et 50 répétitions en pleine course non plus
    .filter((f) => !estCardio(f) && !f.course)
    .map((f) => ({ le: f.debut, ressenti: f.ressenti, series: f.exercices.filter((e) => e.exercice === id).flatMap((e) => e.series) }))
    .filter((f) => f.series.length)
    .sort((a, b) => b.le - a.le)
}

/** La plus longue pause sans aucune séance depuis la dernière fois que cet exercice a été fait. */
export function absence(depuis: number, h: SeanceFaite[], t: number): number {
  const dates = [...h.map((f) => f.debut).filter((d) => d >= depuis), t].sort((a, b) => a - b)
  return dates.slice(1).reduce((m, d, i) => Math.max(m, d - dates[i]), 0)
}
const semaines = (ms: number) => Math.floor(ms / (7 * JOUR))

const poidsMax = (f: Fois) => f.series.reduce<number | null>((m, s) => (s.poids !== null && (m === null || s.poids > m) ? s.poids : m), null)
/** Au moins la moitié des séries sous le minimum. */
const sousLeBas = (f: Fois, min: number) => f.series.filter((s) => s.nombre < min).length * 2 >= f.series.length
const alleger = (poids: number, part: number, pas: number) => Math.max(pas, Math.min(poids - pas, Math.round((poids * (1 - part)) / pas) * pas))

export function conseiller(l: Pick<Ligne, 'series' | 'min' | 'max' | 'kg'>, e: Exercice, h: SeanceFaite[], t: number, cat?: Catalogue, profil?: Profil | null): Conseil | null {
  // un atelier Hyrox garde sa charge officielle : c'est la distance qui progresse (voir hyrox.ts)
  if (l.kg) return null
  const [d, avant] = foisPrecedentes(e.id, h)
  if (!d) return null
  const serie = (k: number) => d.series[Math.min(k, d.series.length - 1)].nombre
  const nombres = (f: (n: number) => number) => Array.from({ length: Math.max(l.series, 1) }, (_, k) => Math.max(1, Math.round(f(serie(k)))))
  const trou = absence(d.le, h, t)
  const baisse = trou >= 28 * JOUR ? 0.2 : trou >= 14 * JOUR ? 0.1 : 0
  const complet = d.series.length >= l.series
  const haut = complet && d.series.every((s) => s.nombre >= l.max)
  const poids = e.charge ? poidsMax(d) : null
  const kg = (x: number) => `${texteNombre(x)}\u00a0kg`

  if (poids !== null && poids > 0 && e.unite === 'rep') {
    const pas = pasPoids(e)
    if (baisse) {
      const p = alleger(poids, baisse, pas)
      return { poids: p, nombres: nombres(() => l.min), texte: `Reprise après ${semaines(trou)} semaines sans séance\u00a0: ${kg(p)} au lieu de ${kg(poids)}.` }
    }
    if (haut) {
      if (d.ressenti === 'dur') return { poids, nombres: nombres((n) => n), texte: `Tout est réussi, mais c’était dur\u00a0: garde ${kg(poids)} cette fois.` }
      return { poids: poids + pas, nombres: nombres(() => l.min), texte: `${l.max} répétitions réussies partout\u00a0: passe de ${kg(poids)} à ${kg(poids + pas)}.` }
    }
    const pAvant = avant ? poidsMax(avant) : null
    if (avant && pAvant !== null && pAvant <= poids && sousLeBas(d, l.min) && sousLeBas(avant, l.min)) {
      const p = alleger(poids, 0.1, pas)
      return { poids: p, nombres: nombres(() => l.min), texte: `Deux séances sous ${l.min} répétitions\u00a0: allège à ${kg(p)} pour mieux repartir.` }
    }
    return { poids, nombres: nombres((n) => n), texte: `Garde ${kg(poids)}. Vise ${l.max} répétitions à chaque série pour monter.` }
  }
  if (e.charge && e.unite === 'rep') return null

  if (e.unite === 'm') return null
  const pas = e.unite === 's' ? 5 : 1
  const mot = e.unite === 's' ? 'secondes' : 'répétitions'
  if (baisse) return { poids: null, nombres: nombres((n) => n * (1 - baisse)), texte: `Reprise après ${semaines(trou)} semaines sans séance\u00a0: vise un peu moins que la dernière fois.` }
  if (haut) {
    const v = cat && profil ? VARIANTES[e.id]?.map((id) => cat.get(id)).find((x) => x && possible(x, profil)) : undefined
    return v
      ? { poids: null, nombres: nombres(() => l.max), variante: v.id, texte: `Tu es au maximum\u00a0: remplace par ${v.nom}, plus dur.` }
      : { poids: null, nombres: nombres(() => l.max), texte: `Tu es au maximum. Ralentis la descente, ou monte le maximum dans Programme.` }
  }
  if (d.ressenti === 'dur') return { poids: null, nombres: nombres((n) => n), texte: 'C’était dur\u00a0: refais la même chose.' }
  const suite = nombres((n) => Math.max(l.min, Math.min(l.max, n + pas)))
  return { poids: null, nombres: suite, texte: `Vise ${suite[0]} ${mot}${e.unite === 's' ? '' : ' à la première série'}, ${suite[0] > serie(0) ? `${suite[0] - serie(0)} de plus que la dernière fois` : 'comme la dernière fois'}.` }
}

/* ---- Bilan tous les deux mois ---- */
export function bilanDu(h: SeanceFaite[], dernier: number | null, t: number): boolean {
  if (!h.length) return false
  const depart = dernier ?? Math.min(...h.map((f) => f.debut))
  return t - depart >= PERIODE_BILAN && h.some((f) => f.debut > depart)
}

export type Avancee = { suivi: Suivi; mesure: 'poids' | 'nombre'; de: number; a: number }
export function bilan(h: SeanceFaite[], dernier: number | null, t: number): { depuis: number; seances: number; parSemaine: number; avancees: Avancee[]; stables: number } {
  const depuis = dernier ?? Math.min(...h.map((f) => f.debut))
  const tout = h.filter((f) => f.debut >= depuis), periode = tout.filter((f) => !estCardio(f))
  const avancees: Avancee[] = []
  let stables = 0
  for (const s of suivis(tout)) {
    const mesure = s.charge && s.unite === 'rep' ? 'poids' : 'nombre'
    const p = points(s, mesure)
    if (p.length < 2) continue
    const de = p[0].valeur, a = Math.max(...p.slice(1).map((x) => x.valeur))
    if (a > de) avancees.push({ suivi: s, mesure, de, a })
    else stables++
  }
  avancees.sort((x, y) => y.a / y.de - x.a / x.de)
  return { depuis, seances: periode.length, parSemaine: periode.length / Math.max(1, (t - depuis) / (7 * JOUR)), avancees, stables }
}
