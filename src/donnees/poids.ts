import { texteNombre } from './seance'
import { debutJour, lundi, plusJours } from './semaine'
import type { Pesee } from './objectifs'

/** Le poids du corps dans le temps, par semaine, par mois ou par année. */
export const VUES_POIDS = { semaine: 'Semaine', mois: 'Mois', annee: 'Année' } as const
export type VuePoids = keyof typeof VUES_POIDS
/** fin : le premier instant d'après. reperes : ce qui s'écrit sous la courbe. */
export type Periode = { debut: number; fin: number; titre: string; reperes: { t: number; texte: string }[] }
/** n : combien de pesées le point résume. */
export type PointPoids = { le: number; kg: number; n: number }

const MIDI = 12 * 3_600_000
const jourMois = (t: number) => new Date(t).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short' })

/** recul : 0 pour la période en cours, 1 pour celle d'avant… */
export function periode(v: VuePoids, t: number, recul: number): Periode {
  const d = new Date(t), a = d.getFullYear(), m = d.getMonth()
  if (v === 'semaine') {
    const debut = plusJours(lundi(t), -7 * recul), fin = plusJours(debut, 7), dernier = plusJours(debut, 6)
    return { debut, fin, titre: `${jourMois(debut)} au ${jourMois(dernier)} ${new Date(dernier).getFullYear()}`, reperes: ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((texte, i) => ({ t: plusJours(debut, i) + MIDI, texte })) }
  }
  if (v === 'mois') {
    const debut = new Date(a, m - recul, 1).getTime(), fin = new Date(a, m - recul + 1, 1).getTime()
    return { debut, fin, titre: new Date(debut).toLocaleDateString('fr-CH', { month: 'long', year: 'numeric' }), reperes: [1, 8, 15, 22, 29].map((n) => ({ t: plusJours(debut, n - 1) + MIDI, texte: String(n) })).filter((x) => x.t < fin) }
  }
  const debut = new Date(a - recul, 0, 1).getTime(), fin = new Date(a - recul + 1, 0, 1).getTime()
  return { debut, fin, titre: String(a - recul), reperes: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((texte, i) => ({ t: new Date(a - recul, i, 15, 12).getTime(), texte })) }
}

const dans = (l: Pesee[], p: Pick<Periode, 'debut' | 'fin'>) => l.filter((x) => x.le >= p.debut && x.le < p.fin)

/** Un point par pesée. Sur l'année, un point par mois : la moyenne de ses pesées. */
export function pointsPoids(l: Pesee[], v: VuePoids, p: Periode): PointPoids[] {
  if (v !== 'annee') return dans(l, p).map((x) => ({ le: debutJour(x.le) + MIDI, kg: x.kg, n: 1 }))
  return p.reperes.flatMap(({ t }) => {
    const d = new Date(t), m = dans(l, { debut: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), fin: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() })
    return m.length ? [{ le: t, kg: Math.round((m.reduce((n, x) => n + x.kg, 0) / m.length) * 10) / 10, n: m.length }] : []
  })
}

/** Dernière pesée de la période, moins la dernière d'avant. Sans pesée avant, on compte depuis la première de la période. */
export function evolution(l: Pesee[], p: Periode): number | null {
  const ici = dans(l, p), avant = l.filter((x) => x.le < p.debut).at(-1)
  if (!ici.length || (ici.length === 1 && !avant)) return null
  return Math.round((ici.at(-1)!.kg - (avant ?? ici[0]).kg) * 10) / 10
}
export const texteEvolution = (n: number) => (n === 0 ? 'stable' : `${n > 0 ? '+' : '−'}${texteNombre(Math.abs(n))}\u00a0kg`)

export const corrigerPesee = (l: Pesee[], le: number, kg: number): Pesee[] => l.map((x) => (x.le === le ? { ...x, kg } : x))
export const enleverPesee = (l: Pesee[], le: number): Pesee[] => l.filter((x) => x.le !== le)
