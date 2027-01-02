import { BUTS, type But } from './profil'
import { chronologie } from './historique'
import { complete, texteTemps, totalDe } from './course'
import { nomGenre, texteMinutes } from './sport'
import { derniereFois, dureeSeance, estCardio, texteSeries, nombreSeries, texteDuree, texteDistance, texteKilos, texteNombre, texteSecondes, volume, volumeDe, avecNote, corrigee, sansBaisse, type Correction, type ExerciceFait, type SeanceFaite, type Serie } from './seance'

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

const suivisParHistorique = new WeakMap<SeanceFaite[], Suivi[]>()

/** Un suivi par exercice fait : d'abord ceux de la dernière séance, dans son ordre. Les séances d'un suivi vont de la plus ancienne à la plus récente. */
export function suivis(h: SeanceFaite[]): Suivi[] {
  const cache = suivisParHistorique.get(h)
  if (cache) return cache
  const r = new Map<string, Suivi>()
  for (const f of parDate(h)) {
    const vus = new Map<string, Omit<Resume, 'le' | 'seance'>>()
    for (const e of f.exercices) {
      let suivi = r.get(e.exercice)
      if (!suivi) {
        suivi = { id: e.exercice, nom: e.nom, unite: e.unite, charge: false, seances: [] }
        r.set(e.exercice, suivi)
      }
      let v = vus.get(e.exercice)
      if (!v) {
        v = { series: [], volume: 0, total: 0 }
        vus.set(e.exercice, v)
      }
      if (v.series.length && (v.deux !== e.deux || v.cote !== e.cote)) v.mixte = true
      if (e.cote) suivi.cotes = true
      if (e.deux) suivi.deux = v.deux = true
      if (e.cote) v.cote = e.cote
      else if (v.cote) delete v.cote
      let total = 0
      for (const s of e.series) {
        v.series.push(s)
        total += s.nombre
        if ((s.poids ?? 0) > 0) suivi.charge = true
        if (s.baisses) suivi.baisses = true
      }
      v.total += total * (e.cote ? 2 : 1)
      v.volume += volumeDe(e)
    }
    for (const [id, v] of vus) if (v.series.length) r.get(id)!.seances.push({ le: f.debut, seance: f.id, ...v })
  }
  const liste = [...r.values()].filter((s) => s.seances.length)
  for (const s of liste) s.seances.reverse()
  suivisParHistorique.set(h, liste)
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

/** La plus lourde ; à poids égal, celle où l'on en a fait le plus. Sans poids, la plus longue. D'un drop set, seul le premier palier compte. */
export const meilleureSerie = (l: readonly Serie[]): Serie | null =>
  l.reduce<Serie | null>((a, s) => {
    if (!s.nombre) return a
    const ecart = (s.poids ?? 0) - (a?.poids ?? 0)
    return !a || ecart > 0 || (ecart === 0 && s.nombre > a.nombre) ? s : a
  }, null)

type Repere = { serie: Serie; deux?: boolean }
/**
 * À quoi se comparer pendant la séance : la même série de la dernière fois (la première avec la première, la deuxième avec
 * la deuxième), à la même place, et la meilleure de toutes, séance du jour comprise. k : la série à faire, à partir de 0.
 * S'il y en avait moins la dernière fois, c'est la dernière faite ; n dit laquelle on montre.
 * Le record ne mélange pas un et deux haltères, ni un et deux côtés.
 */
export function reperes(h: SeanceFaite[], l: Pick<ExerciceFait, 'exercice' | 'place' | 'deux' | 'cote'>, k: number, aujourdhui: readonly Serie[] = []): { derniere: (Repere & { n: number }) | null; record: Repere | null } {
  const avant = derniereFois(l.exercice, h, l.place), n = Math.min(k + 1, avant?.series.length ?? 0)
  // de la plus ancienne à la plus récente : à égalité, le record garde sa première date
  const pareil = [...parDate(h)].reverse().flatMap((f) => f.exercices.filter((e) => e.exercice === l.exercice && !!e.deux === !!l.deux && e.cote === l.cote).flatMap((e) => e.series))
  const record = meilleureSerie([...pareil, ...aujourdhui])
  return { derniere: n ? { serie: avant!.series[n - 1], deux: avant!.deux, n } : null, record: record && { serie: record, deux: l.deux } }
}
/** Les dernières fois qu'on a fait cet exercice, la plus récente en premier. Deux lignes pour une séance où il revient. */
export const dernieresFois = (h: SeanceFaite[], exercice: string): { id: string; le: number; fait: ExerciceFait[] }[] =>
  parDate(h).flatMap((f) => {
    const fait = f.exercices.filter((e) => e.exercice === exercice && e.series.length)
    return fait.length ? [{ id: f.id, le: f.debut, fait }] : []
  })
/** 34 kg × 8 ; sans poids, 20 fois, 45 s ou 500 m. */
export const texteRepere = ({ serie: { baisses: _, ...s }, deux }: Repere, u: ExerciceFait['unite']) =>
  texteSeries([s], u, deux) + (u === 'rep' && s.poids === null ? ' fois' : '')

/** L'exercice qui fait avancer un but. Le poids du corps n'en a pas : ce sont les pesées. */
export const exerciceDuBut = (q: But['quoi']): string | null => (q === 'poids' ? null : q === 'halteres' ? 'developpe-halteres' : q.replace(/-(min|km)$/, ''))

type Palier = { le: number; valeur: number }
type HistoriqueBut = { unite: typeof BUTS[But['quoi']]['unite']; paliers: Palier[] }
const recordsParHistorique = new WeakMap<SeanceFaite[], Map<But['quoi'], Palier[]>>()

/** Un seul passage pour tous les seuils. Seuls les records successifs sont
 * utiles, aussi bien pour la première date que pour le meilleur résultat. */
function paliersDuBut(quoi: But['quoi'], h: SeanceFaite[]): Palier[] {
  const cache = recordsParHistorique.get(h)
  if (cache) return cache.get(quoi) ?? []
  const index = new Map<But['quoi'], Palier[]>()
  const parExercice = new Map<string, HistoriqueBut[]>()
  for (const q of Object.keys(BUTS) as But['quoi'][]) {
    const id = exerciceDuBut(q)
    if (!id) continue
    const paliers: Palier[] = []
    index.set(q, paliers)
    // Sur une même machine, durée et distance sont deux records distincts.
    parExercice.set(id, [...(parExercice.get(id) ?? []), { unite: BUTS[q].unite, paliers }])
  }
  for (const f of chronologie(h)) for (const e of f.exercices) {
    const buts = parExercice.get(e.exercice)
    if (!buts) continue
    for (const { unite, paliers } of buts) {
      const avant = paliers[paliers.length - 1]?.valeur ?? 0
      let valeur = avant
      // La durée reste exacte jusqu'à l'affichage, même à une seconde du seuil.
      for (const s of e.series) {
        valeur = Math.max(valeur, unite === 'kg' ? s.poids ?? 0 : unite === 'km' ? (s.distance ?? 0) / 1000 : unite === 'minutes' ? s.nombre / 60 : s.nombre)
      }
      if (valeur > avant) paliers.push({ le: f.debut, valeur })
    }
  }
  recordsParHistorique.set(h, index)
  return index.get(quoi) ?? []
}

export const premiereReussite = (b: But, h: SeanceFaite[]) =>
  paliersDuBut(b.quoi, h).find((p) => p.valeur >= b.valeur)?.le ?? null

/** Où en est la personne par rapport à son but : sa meilleure série, ou son poids le plus lourd. */
export function avancement(b: But, h: SeanceFaite[]): { atteint: number; part: number; texte: string } {
  const liste = paliersDuBut(b.quoi, h), atteint = liste[liste.length - 1]?.valeur ?? 0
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
const dateLongue = new Intl.DateTimeFormat('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const texteDate = (t: number) => dateLongue.format(t).replace(',', '')
const dateLocale = new Intl.DateTimeFormat('fr-CH', { day: 'numeric', month: 'short', year: '2-digit' })
export const dateCourte = (t: number) => dateLocale.format(t)
export function resumeSeance(f: SeanceFaite): string {
  const n = nombreSeries(f), v = volume(f)
  if (f.sport) return [nomGenre(f.sport), texteMinutes(f.sport.minutes), f.sport.metres ? texteDistance(f.sport.metres) : ''].filter(Boolean).join(', ')
  if (f.course) return complete(f) ? texteTemps(totalDe(f)) : `arrêtée après ${n} étape${n > 1 ? 's' : ''}, ${texteTemps(totalDe(f))}`
  if (estCardio(f)) return f.exercices.map((e) => texteSeries(e.series, e.unite)).join(', ')
  return [texteDuree(dureeSeance(f)), `${n}\u00a0série${n > 1 ? 's' : ''}`, v > 0 ? `${Math.round(v).toLocaleString('fr-CH')}\u00a0kg` : ''].filter(Boolean).join(', ')
}
