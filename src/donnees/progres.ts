import { BUTS, type But } from './profil'
import { complete, texteTemps, totalDe } from './course'
import { dureeSeance, estCardio, texteSeries, nombreSeries, texteDuree, texteNombre, texteSecondes, volume, avecNote, type Correction, type ExerciceFait, type SeanceFaite, type Serie } from './seance'

/** Force estimée sur une répétition (formule d'Epley) : poids × (1 + répétitions ÷ 30). Pour une répétition, c'est le poids lui-même. */
export const forceEstimee = (poids: number, repetitions: number) => (repetitions <= 1 ? poids : poids * (1 + repetitions / 30))

export type Mesure = 'poids' | 'volume' | 'force' | 'nombre' | 'total'
export type Point = { le: number; seance: string; valeur: number }
type Resume = { le: number; seance: string; series: Serie[] }
export type Suivi = { id: string; nom: string; unite: ExerciceFait['unite']; charge: boolean; seances: Resume[] }

export const parDate = (h: SeanceFaite[]) => [...h].sort((a, b) => b.debut - a.debut)

/** Un suivi par exercice fait : d'abord ceux de la dernière séance, dans son ordre. Les séances d'un suivi vont de la plus ancienne à la plus récente. */
export function suivis(h: SeanceFaite[]): Suivi[] {
  const r = new Map<string, Suivi>()
  for (const f of parDate(h)) {
    const vus = new Map<string, Serie[]>()
    for (const e of f.exercices) {
      vus.set(e.exercice, [...(vus.get(e.exercice) ?? []), ...e.series])
      if (!r.has(e.exercice)) r.set(e.exercice, { id: e.exercice, nom: e.nom, unite: e.unite, charge: false, seances: [] })
      if (e.series.some((s) => (s.poids ?? 0) > 0)) r.get(e.exercice)!.charge = true
    }
    for (const [id, series] of vus) if (series.length) r.get(id)!.seances.unshift({ le: f.debut, seance: f.id, series })
  }
  return [...r.values()].filter((s) => s.seances.length)
}

export const mesures = (s: Suivi): Mesure[] => (s.unite !== 'rep' ? ['nombre', 'total'] : s.charge ? ['poids', 'volume', 'force'] : ['nombre', 'total'])
export const nomMesure = (m: Mesure, s: Suivi) =>
  ({ poids: 'Poids', volume: 'Volume', force: 'Force estimée', nombre: s.unite === 's' ? 'Plus long' : s.unite === 'm' ? 'Plus loin' : 'Répétitions', total: 'Total' })[m]
export const FORMULES: Record<Mesure, (s: Suivi) => string> = {
  poids: () => 'Le poids le plus lourd de chaque séance.',
  volume: () => 'Volume = poids noté × répétitions, additionné sur la séance.',
  force: () => 'Force estimée sur une répétition = poids × (1 + répétitions ÷ 30). Moins précis au-delà de 12 répétitions.',
  nombre: () => 'La meilleure série de chaque séance.',
  total: () => 'Toutes les séries de la séance additionnées.',
}
const uniteMesure = (m: Mesure, s: Suivi) => (m === 'poids' || m === 'volume' || m === 'force' ? 'kg' : s.unite === 'rep' ? 'rép.' : s.unite)
export const texteMesure = (v: number, m: Mesure, s: Suivi) =>
  s.unite === 's' && v >= 120 ? texteSecondes(v) : `${m === 'volume' ? Math.round(v).toLocaleString('fr-CH') : m === 'force' ? texteNombre(Math.round(v * 2) / 2) : texteNombre(v)}\u00a0${uniteMesure(m, s)}`

function mesurer(series: Serie[], m: Mesure): number {
  const max = (f: (s: Serie) => number) => series.reduce((x, s) => Math.max(x, f(s)), 0)
  if (m === 'poids') return max((s) => s.poids ?? 0)
  if (m === 'force') return max((s) => (s.poids ? forceEstimee(s.poids, s.nombre) : 0))
  if (m === 'volume') return series.reduce((x, s) => x + (s.poids ?? 0) * s.nombre, 0)
  if (m === 'nombre') return max((s) => s.nombre)
  return series.reduce((x, s) => x + s.nombre, 0)
}
/** Les séances où la mesure n'existe pas (poids non noté) ne donnent pas de point. */
export const points = (s: Suivi, m: Mesure): Point[] =>
  s.seances.map((x) => ({ le: x.le, seance: x.seance, valeur: mesurer(x.series, m) })).filter((p) => p.valeur > 0)

export type Record_ = { nom: string; valeur: string; le: number }
/** À égalité, le record garde sa première date. */
export function records(s: Suivi): Record_[] {
  const r: Record_[] = []
  const meilleur = (nom: string, m: Mesure, precision?: (x: Resume) => string) => {
    const p = points(s, m).reduce<Point | null>((a, b) => (a && a.valeur >= b.valeur ? a : b), null)
    if (!p) return
    const x = s.seances.find((y) => y.seance === p.seance)!
    r.push({ nom, valeur: texteMesure(p.valeur, m, s) + (precision?.(x) ?? ''), le: p.le })
  }
  if (s.unite === 'rep') {
    if (s.charge) meilleur('Poids le plus lourd', 'poids', (x) => {
      const lourd = Math.max(...x.series.map((y) => y.poids ?? 0))
      return ` × ${Math.max(...x.series.filter((y) => y.poids === lourd).map((y) => y.nombre))}`
    })
    meilleur('Plus de répétitions', 'nombre', (x) => {
      const n = Math.max(...x.series.map((y) => y.nombre))
      const poids = Math.max(...x.series.filter((y) => y.nombre === n).map((y) => y.poids ?? 0))
      return poids > 0 ? ` à ${texteNombre(poids)}\u00a0kg` : ''
    })
    if (s.charge) meilleur('Meilleur volume', 'volume')
    if (s.charge) meilleur('Force estimée', 'force')
    else meilleur('Meilleur total', 'total')
  } else {
    meilleur(s.unite === 's' ? 'Plus long' : 'Plus loin', 'nombre')
    meilleur('Meilleur total', 'total')
  }
  return r
}

/** L'exercice qui fait avancer un but. Le poids du corps n'en a pas : ce sont les pesées. */
export const exerciceDuBut = (q: But['quoi']): string | null => (q === 'poids' ? null : q === 'halteres' ? 'developpe-halteres' : q.replace(/-(min|km)$/, ''))
/** Où en est la personne par rapport à son but : sa meilleure série, ou son poids le plus lourd. */
export function avancement(b: But, h: SeanceFaite[]): { atteint: number; part: number; texte: string } {
  const id = exerciceDuBut(b.quoi), u = BUTS[b.quoi].unite
  const series = h.flatMap((f) => f.exercices.filter((e) => e.exercice === id).flatMap((e) => e.series))
  const atteint = Math.max(0, ...series.map((s) => (u === 'kg' ? s.poids ?? 0 : u === 'km' ? (s.distance ?? 0) / 1000 : u === 'minutes' ? Math.round(s.nombre / 6) / 10 : s.nombre)))
  return { atteint, part: Math.min(1, atteint / b.valeur), texte: `${texteNombre(atteint)} sur ${texteNombre(b.valeur)} ${BUTS[b.quoi].unite}` }
}

/* ---- Corrections : chaque fonction rend une nouvelle séance ---- */
export const corrigerSerie = (f: SeanceFaite, i: number, k: number, x: Correction): SeanceFaite => ({
  ...f, exercices: f.exercices.map((e, a) => (a === i ? { ...e, series: e.series.map((s, b) => (b === k ? { ...s, ...x } : s)) } : e)),
})
export const annoterSeance = (f: SeanceFaite, i: number, texte: string): SeanceFaite => ({ ...f, exercices: f.exercices.map((e, a) => (a === i ? avecNote(e, texte) : e)) })
/** null si c'était la dernière série de la séance : il faut alors supprimer la séance. */
export function enleverSerie(f: SeanceFaite, i: number, k: number): SeanceFaite | null {
  const exercices = f.exercices.map((e, a) => (a === i ? { ...e, series: e.series.filter((_, b) => b !== k) } : e)).filter((e) => e.series.length)
  return exercices.length ? { ...f, exercices } : null
}

/* ---- Textes ---- */
export const texteDate = (t: number) => new Date(t).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '')
export const dateCourte = (t: number) => new Date(t).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short', year: '2-digit' })
export function resumeSeance(f: SeanceFaite): string {
  const n = nombreSeries(f), v = volume(f)
  if (f.course) return complete(f) ? texteTemps(totalDe(f)) : `arrêtée après ${n} étape${n > 1 ? 's' : ''}, ${texteTemps(totalDe(f))}`
  if (estCardio(f)) return f.exercices.map((e) => texteSeries(e.series, e.unite)).join(', ')
  return [texteDuree(dureeSeance(f)), `${n}\u00a0série${n > 1 ? 's' : ''}`, v > 0 ? `${Math.round(v).toLocaleString('fr-CH')}\u00a0kg` : ''].filter(Boolean).join(', ')
}
