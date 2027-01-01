import { gains } from './boutique'
import { chronologie } from './historique'
import { BUTS, lireBut, type But } from './profil'
import { avancement, premiereReussite } from './progres'
import { estCardio, type SeanceFaite } from './seance'
import { minutesSport, texteMinutes } from './sport'

/** Un but précis atteint. Gardé à part, parce que le but peut changer ensuite. */
export type ButAtteint = But & { le: number }

export type Famille = 'seances' | 'semaines' | 'fidelite' | 'sport' | 'force' | 'but'
export const FAMILLES: Record<Famille, string> = { but: 'Ton but', seances: 'Séances', semaines: 'Semaines tenues', fidelite: 'Fidélité', sport: 'Heures de sport', force: 'Force' }
export type Niveau = 'bronze' | 'argent' | 'or' | 'diamant'
export type Trophee = { id: string; famille: Famille; niveau: Niveau; chiffre: string; nom: string; le: number | null; manque: string }

const pluriel = (n: number, mot: string) => `${n.toLocaleString('fr-CH')}\u00a0${mot}${n > 1 ? 's' : ''}`
const SEANCES: [number, Niveau][] = [[1, 'bronze'], [10, 'bronze'], [50, 'argent'], [100, 'argent'], [250, 'or'], [500, 'or'], [1000, 'diamant']]
const SEMAINES: [number, Niveau][] = [[4, 'bronze'], [12, 'argent'], [26, 'or'], [52, 'diamant']]
const ANS: [number, Niveau][] = [[1, 'bronze'], [2, 'argent'], [5, 'or'], [10, 'diamant']]
const HEURES: [number, Niveau][] = [[10, 'bronze'], [50, 'argent'], [100, 'or'], [250, 'diamant']]
const FORCE: [But['quoi'], number, Niveau, string][] = [
  ['tractions', 1, 'bronze', '1re traction'], ['tractions', 10, 'or', '10 tractions'], ['pompes', 20, 'argent', '20 pompes'], ['gainage', 120, 'argent', '2 min de gainage'],
  ...(['squat', 'developpe', 'souleve'] as const).flatMap((q) => ([[60, 'bronze'], [100, 'argent'], [140, 'or']] as [number, Niveau][])
    .map(([kg, n]): [But['quoi'], number, Niveau, string] => [q, kg, n, `${BUTS[q].nom} à ${kg}\u00a0kg`])),
]

const plusTard = (t: number, ans: number) => {
  const d = new Date(t)
  d.setFullYear(d.getFullYear() + ans)
  return d.getTime()
}
const parPoints = new WeakMap<ReturnType<typeof gains>, SeanceFaite[]>()
function eligibles(h: SeanceFaite[]): SeanceFaite[] {
  const g = gains(h)
  const cache = parPoints.get(g)
  if (cache) return cache
  const l = chronologie(h).filter((f) => !estCardio(f) && !g.get(f.id)!.refus)
  parPoints.set(g, l)
  return l
}
/** Seules les séances qui rapportent des points donnent des trophées. De la plus ancienne à la plus récente. */
export const comptees = (h: SeanceFaite[]) => eligibles(h).slice()

// La carte des gains change avec l'historique. Les objectifs peuvent changer séparément.
const parGains = new WeakMap<ReturnType<typeof gains>, { buts: ButAtteint[]; liste: Trophee[] }>()

/** Tous les trophées, gagnés (avec leur date) ou non (avec ce qui manque). Le temps qui passe n'en retire jamais. */
export function trophees(h: SeanceFaite[], buts: ButAtteint[]): Trophee[] {
  const g = gains(h), cache = parGains.get(g)
  if (cache?.buts === buts) return cache.liste
  const l = eligibles(h)
  const tenues = chronologie(h).filter((f) => g.get(f.id)!.semaine > 0)
  const r: Trophee[] = buts.map((b) => ({ id: `but-${b.quoi}-${b.valeur}`, famille: 'but', niveau: 'diamant', chiffre: String(b.valeur).replace('.', ','), nom: `${BUTS[b.quoi].nom}, ${String(b.valeur).replace('.', ',')} ${BUTS[b.quoi].unite}`, le: b.le, manque: '' }))
  for (const [n, niveau] of SEANCES) r.push({ id: `seances-${n}`, famille: 'seances', niveau, chiffre: String(n), nom: n === 1 ? '1re séance' : pluriel(n, 'séance'), le: l[n - 1]?.debut ?? null, manque: `Encore ${pluriel(n - l.length, 'séance')}` })
  for (const [n, niveau] of SEMAINES) r.push({ id: `semaines-${n}`, famille: 'semaines', niveau, chiffre: String(n), nom: pluriel(n, 'semaine'), le: tenues[n - 1]?.debut ?? null, manque: `Encore ${pluriel(n - tenues.length, 'semaine')}` })
  for (const [n, niveau] of ANS) {
    const des = l[0] && plusTard(l[0].debut, n)
    r.push({ id: `ans-${n}`, famille: 'fidelite', niveau, chiffre: String(n), nom: pluriel(n, 'an'), le: (des && l.find((f) => f.debut >= des)?.debut) || null, manque: des ? `Dès le ${new Date(des).toLocaleDateString('fr-CH', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Dès ta 1re séance' })
  }
  const sport = chronologie(h).filter((f) => f.sport), total = minutesSport(sport)
  for (const [n, niveau] of HEURES) {
    let m = 0
    const f = sport.find((x) => (m += x.sport!.minutes) >= n * 60)
    r.push({ id: `sport-${n}`, famille: 'sport', niveau, chiffre: String(n), nom: `${n}\u00a0h de sport`, le: f?.debut ?? null, manque: `Encore ${texteMinutes(Math.max(0, n * 60 - total))}` })
  }
  for (const [quoi, valeur, niveau, nom] of FORCE) {
    const but = { quoi, valeur }, le = premiereReussite(but, l)
    r.push({ id: `${quoi}-${valeur}`, famille: 'force', niveau, chiffre: String(quoi === 'gainage' ? 2 : valeur), nom, le, manque: `Meilleur : ${String(avancement(but, l).atteint).replace('.', ',')}\u00a0${BUTS[quoi].unite === 'kg' ? 'kg' : quoi === 'gainage' ? 's' : 'rép.'}` })
  }
  parGains.set(g, { buts, liste: r })
  return r
}

/** Ce qu'une séance vient de faire gagner. */
export const nouveaux = (f: SeanceFaite, h: SeanceFaite[], buts: ButAtteint[]) => trophees(h, buts).filter((t) => t.le === f.debut)

/** Le but, s'il vient d'être atteint par une séance. Un but déjà dépassé quand on le choisit ne donne rien. */
export function butGagne(b: But | null, avant: SeanceFaite[], apres: SeanceFaite[], deja: ButAtteint[]): ButAtteint | null {
  if (!b || b.quoi === 'poids' || deja.some((x) => x.quoi === b.quoi && x.valeur === b.valeur) || avancement(b, avant).atteint >= b.valeur) return null
  const cardio = /-(min|km)$/.test(b.quoi)
  const le = premiereReussite(b, cardio ? apres.filter(estCardio) : eligibles(apres))
  return le === null ? null : { quoi: b.quoi, valeur: b.valeur, le }
}

export const reunirButs = (a: ButAtteint[], b: ButAtteint[]) => [...a, ...b.filter((x) => !a.some((y) => y.quoi === x.quoi && y.valeur === x.valeur))].sort((x, y) => x.le - y.le)

export function lireButs(x: unknown): ButAtteint[] | null {
  if (x == null) return []
  if (!Array.isArray(x)) return null
  const r = x.map((y) => {
    const b = y && lireBut(y.quoi, y.valeur)
    return b && Number.isFinite(y.le) ? { ...b, le: y.le as number } : null
  })
  return r.includes(null) ? null : (r as ButAtteint[])
}
