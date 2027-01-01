import { BUTS, type But } from './profil'
import { complete, texteTemps, totalDe } from './course'
import { nomGenre, texteMinutes } from './sport'
import { dureeSeance, estCardio, texteSeries, nombreSeries, texteDuree, texteDistance, texteKilos, texteNombre, texteSecondes, volume, volumeDe, avecNote, corrigee, sansBaisse, type Correction, type ExerciceFait, type SeanceFaite, type Serie } from './seance'

/** Force estimée sur une répétition (formule d'Epley) : poids × (1 + répétitions ÷ 30). Pour une répétition, c'est le poids lui-même. */
export const forceEstimee = (poids: number, repetitions: number) => (repetitions <= 1 ? poids : poids * (1 + repetitions / 30))

export type Mesure = 'poids' | 'volume' | 'force' | 'nombre' | 'total'
export type Point = { le: number; seance: string; valeur: number }
/** volume et total comptent les deux côtés ; series garde ce qui a été noté, par côté. */
type Resume = { le: number; seance: string; series: Serie[]; volume: number; total: number; deux?: true; cote?: ExerciceFait['cote']; mixte?: boolean }
/** cotes : au moins une fois compté par jambe, par bras ou par côté. deux : au moins une fois avec deux haltères. baisses : au moins un drop set. */
export type Suivi = { id: string; nom: string; unite: ExerciceFait['unite']; charge: boolean; cotes?: true; deux?: true; baisses?: true; seances: Resume[] }

const tris = new WeakMap<SeanceFaite[], readonly SeanceFaite[]>()
export function parDate(h: SeanceFaite[]): readonly SeanceFaite[] {
  const tri = tris.get(h)
  if (tri) return tri
  const liste = [...h].sort((a, b) => b.debut - a.debut)
  tris.set(h, liste)
  return liste
}

/** Un suivi par exercice fait : d'abord ceux de la dernière séance, dans son ordre. Les séances d'un suivi vont de la plus ancienne à la plus récente. */
export function suivis(h: SeanceFaite[]): Suivi[] {
  const r = new Map<string, Suivi>()
  for (const f of parDate(h)) {
    const vus = new Map<string, Omit<Resume, 'le' | 'seance'>>()
    for (const e of f.exercices) {
      const v = vus.get(e.exercice) ?? { series: [], volume: 0, total: 0 }
      const mixte = v.mixte || (v.series.length > 0 && (v.deux !== e.deux || v.cote !== e.cote))
      vus.set(e.exercice, { ...(mixte && { mixte: true }), ...(e.cote && { cote: e.cote }), series: [...v.series, ...e.series], volume: v.volume + volumeDe(e), total: v.total + e.series.reduce((x, s) => x + s.nombre, 0) * (e.cote ? 2 : 1), ...((e.deux || v.deux) && { deux: true as const }) })
      if (!r.has(e.exercice)) r.set(e.exercice, { id: e.exercice, nom: e.nom, unite: e.unite, charge: false, seances: [] })
      if (e.series.some((s) => (s.poids ?? 0) > 0)) r.get(e.exercice)!.charge = true
      if (e.cote) r.get(e.exercice)!.cotes = true
      if (e.deux) r.get(e.exercice)!.deux = true
      if (e.series.some((s) => s.baisses)) r.get(e.exercice)!.baisses = true
    }
    for (const [id, v] of vus) if (v.series.length) r.get(id)!.seances.push({ le: f.debut, seance: f.id, ...v })
  }
  const liste = [...r.values()].filter((s) => s.seances.length)
  for (const s of liste) s.seances.reverse()
  return liste
}

export const mesures = (s: Suivi): Mesure[] => (s.unite !== 'rep' ? ['nombre', 'total'] : s.charge ? ['poids', 'volume', 'force'] : ['nombre', 'total'])
export const nomMesure = (m: Mesure, s: Suivi) =>
  ({ poids: 'Poids', volume: 'Volume', force: 'Force estimée', nombre: s.unite === 's' ? 'Plus long' : s.unite === 'm' ? 'Plus loin' : 'Répétitions', total: 'Total' })[m]
export const FORMULES: Record<Mesure, (s: Suivi) => string> = {
  poids: (s) => `Le poids le plus lourd de chaque séance${s.deux ? ', pour un seul haltère' : ''}.`,
  volume: (s) => `Volume = poids noté × répétitions${s.deux ? ' × 2 haltères' : ''}, additionné sur la séance${s.cotes ? ', les deux côtés compris' : ''}${s.baisses ? ', drop sets compris' : ''}.`,
  force: () => 'Force estimée sur une répétition = poids × (1 + répétitions ÷ 30). Moins précis au-delà de 12 répétitions.',
  nombre: () => 'La meilleure série de chaque séance.',
  total: (s) => `Toutes les séries de la séance additionnées${s.cotes ? ', les deux côtés compris' : ''}.`,
}
const uniteMesure = (m: Mesure, s: Suivi) => (m === 'poids' || m === 'volume' || m === 'force' ? 'kg' : s.unite === 'rep' ? 'rép.' : s.unite)
export const texteMesure = (v: number, m: Mesure, s: Suivi) =>
  s.unite === 's' && v >= 120 ? texteSecondes(v) : `${m === 'volume' ? Math.round(v).toLocaleString('fr-CH') : m === 'force' ? texteNombre(Math.round(v * 2) / 2) : texteNombre(v)}\u00a0${uniteMesure(m, s)}`

function mesurer({ series, volume, total }: Resume, m: Mesure): number {
  const max = (f: (s: Serie) => number) => series.reduce((x, s) => Math.max(x, f(s)), 0)
  if (m === 'poids') return max((s) => s.poids ?? 0)
  if (m === 'force') return max((s) => (s.poids ? forceEstimee(s.poids, s.nombre) : 0))
  if (m === 'volume') return volume
  if (m === 'nombre') return max((s) => s.nombre)
  return total
}
/** Les séances où la mesure n'existe pas (poids non noté) ne donnent pas de point. */
export const points = (s: Suivi, m: Mesure): Point[] =>
  s.seances.map((x) => ({ le: x.le, seance: x.seance, valeur: mesurer(x, m) })).filter((p) => p.valeur > 0)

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
      return poids > 0 ? ` à ${texteKilos(poids, x.deux)}` : ''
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
  // Garder les secondes réelles pour le seuil du trophée. Seul le texte est arrondi.
  let atteint = 0
  for (const f of h) for (const e of f.exercices) if (e.exercice === id) for (const s of e.series) {
    atteint = Math.max(atteint, u === 'kg' ? s.poids ?? 0 : u === 'km' ? (s.distance ?? 0) / 1000 : u === 'minutes' ? s.nombre / 60 : s.nombre)
  }
  return { atteint, part: Math.min(1, atteint / b.valeur), texte: `${texteNombre(atteint)} sur ${texteNombre(b.valeur)} ${BUTS[b.quoi].unite}` }
}

/* ---- Corrections : chaque fonction rend une nouvelle séance ---- */
const changerSerie = (f: SeanceFaite, i: number, k: number, faire: (s: Serie) => Serie): SeanceFaite => ({
  ...f, exercices: f.exercices.map((e, a) => (a === i ? { ...e, series: e.series.map((s, b) => (b === k ? faire(s) : s)) } : e)),
})
/** b : une baisse de son drop set, 1 ou 2. */
export const corrigerSerie = (f: SeanceFaite, i: number, k: number, x: Correction, b = 0) => changerSerie(f, i, k, (s) => corrigee(s, x, b))
export const enleverPalier = (f: SeanceFaite, i: number, k: number, b: number) => changerSerie(f, i, k, (s) => sansBaisse(s, b))
export const annoterSeance = (f: SeanceFaite, i: number, texte: string): SeanceFaite => ({ ...f, exercices: f.exercices.map((e, a) => (a === i ? avecNote(e, texte) : e)) })
/** null si c'était la dernière série de la séance : il faut alors supprimer la séance. */
export function enleverSerie(f: SeanceFaite, i: number, k: number): SeanceFaite | null {
  const exercices = f.exercices.map((e, a) => (a === i ? { ...e, series: e.series.filter((_, b) => b !== k) } : e)).filter((e) => e.series.length)
  return exercices.length ? { ...f, exercices } : null
}

/* ---- Textes ---- */
export const texteDate = (t: number) => new Date(t).toLocaleDateString('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '')
const dateLocale = new Intl.DateTimeFormat('fr-CH', { day: 'numeric', month: 'short', year: '2-digit' })
export const dateCourte = (t: number) => dateLocale.format(t)
export function resumeSeance(f: SeanceFaite): string {
  const n = nombreSeries(f), v = volume(f)
  if (f.sport) return [nomGenre(f.sport), texteMinutes(f.sport.minutes), f.sport.metres ? texteDistance(f.sport.metres) : ''].filter(Boolean).join(', ')
  if (f.course) return complete(f) ? texteTemps(totalDe(f)) : `arrêtée après ${n} étape${n > 1 ? 's' : ''}, ${texteTemps(totalDe(f))}`
  if (estCardio(f)) return f.exercices.map((e) => texteSeries(e.series, e.unite)).join(', ')
  return [texteDuree(dureeSeance(f)), `${n}\u00a0série${n > 1 ? 's' : ''}`, v > 0 ? `${Math.round(v).toLocaleString('fr-CH')}\u00a0kg` : ''].filter(Boolean).join(', ')
}
