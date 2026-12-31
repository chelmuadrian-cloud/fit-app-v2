import { objectifRep, objectifsRep } from './repetitions'
import { maximumInitial } from './charges'
import { pasPoids, possible, VARIANTES, type Catalogue, type Exercice } from './exercices'
import type { Donnees } from './base'
import { geneDe } from './genes'
import { enDouceur, type Profil } from './profil'
import { nouvelId, type Ligne } from './programme'
import { points, suivis, type Suivi } from './progres'
import { derniereFois, estCardio, foisPrecedentes, texteKilos, texteNombre, type Ressenti, type SeanceFaite, type Serie } from './seance'
import { estSport } from './sport'

const JOUR = 86_400_000
export const PERIODE_BILAN = 56 * JOUR

/** Une proposition, jamais une obligation : tout reste modifiable. nombres : une valeur par série. depart : un premier poids estimé, à confirmer avant de commencer. */
export type Conseil = { texte: string; poids: number | null; nombres: number[]; variante?: string; depart?: true }

type Fois = { le: number; series: Serie[]; ressenti: Ressenti | null }
/** La plus longue pause sans aucune séance depuis la dernière fois que cet exercice a été fait. */
export function absence(depuis: number, h: SeanceFaite[], t: number): number {
  const dates = [...h.map((f) => f.debut).filter((d) => d >= depuis), t].sort((a, b) => a - b)
  return dates.slice(1).reduce((m, d, i) => Math.max(m, d - dates[i]), 0)
}
const semaines = (ms: number) => Math.floor(ms / (7 * JOUR))

/** Le poids de référence : le plus lourd, ou celui de la première série quand chacune a le sien (voir ecarts). */
const reference = (f: Fois, l: Pick<Ligne, 'ecarts'>) => (l.ecarts ? f.series[0].poids : poidsMax(f))
const poidsMax = (f: Fois) => f.series.reduce<number | null>((m, s) => (s.poids !== null && (m === null || s.poids > m) ? s.poids : m), null)
/** Comparer chaque série à son propre objectif, dans l'ordre du programme. */
const sousObjectif = (f: Fois, l: Pick<Ligne, 'max' | 'repetitions'>) =>
  f.series.filter((s, k) => s.nombre < objectifRep(l, k)).length * 2 >= f.series.length
const alleger = (poids: number, part: number, pas: number) => poids <= pas ? poids : Math.max(pas, Math.min(poids - pas, Math.round((poids * (1 - part)) / pas) * pas))

type Objectif = Pick<Ligne, 'series' | 'min' | 'max' | 'repetitions' | 'kg' | 'ecarts' | 'saut' | 'deux' | 'place'>

export function conseiller(l: Objectif, e: Exercice, h: SeanceFaite[], t: number, cat?: Catalogue, profil?: Profil | null): Conseil | null {
  // un atelier Hyrox garde sa charge officielle : c'est la distance qui progresse (voir hyrox.ts)
  if (l.kg) return null
  const [d, avant] = foisPrecedentes(e.id, h, l.place)
  if (!d) return null
  const serie = (k: number) => d.series[Math.min(k, d.series.length - 1)].nombre
  const nombres = (f: (n: number) => number) => Array.from({ length: Math.max(l.series, 1) }, (_, k) => Math.max(1, Math.round(f(serie(k)))))
  const trou = absence(d.le, h, t)
  const baisse = trou >= 28 * JOUR ? 0.2 : trou >= 14 * JOUR ? 0.1 : 0
  const complet = d.series.length >= l.series
  const haut = complet && d.series.every((s, k) => s.nombre >= objectifRep(l, k))
  const cibles = objectifsRep(l)
  const poids = e.charge ? reference(d, l) : null
  // cinq étoiles à chaque série : c'était déjà très dur, on n'en rajoute pas
  const limite = d.series.every((s) => s.difficulte === 5)
  const kg = (x: number) => texteKilos(x, l.deux)

  if (poids !== null && poids > 0 && e.unite === 'rep') {
    const pas = l.saut ?? pasPoids(e)
    const but = l.repetitions ? 'les répétitions prévues' : `${l.max} répétitions`
    if (baisse) {
      const p = alleger(poids, baisse, pas)
      if (p === poids) return { poids, nombres: cibles, texte: `Reprise après ${semaines(trou)} semaines sans séance. Garde ${kg(poids)} si tu es à l’aise.` }
      return { poids: p, nombres: cibles, texte: `Reprise après ${semaines(trou)} semaines sans séance\u00a0: ${kg(p)} au lieu de ${kg(poids)}.` }
    }
    if (haut) {
      if (d.ressenti === 'dur' || limite) return { poids, nombres: cibles, texte: `Tout est réussi, mais c’était ${limite ? 'très ' : ''}dur\u00a0: garde ${kg(poids)} cette fois.` }
      if (poids + pas > maximumInitial(l)) return { poids, nombres: cibles, texte: 'Vérifie les poids par série avant d’augmenter la charge.' }
      return { poids: poids + pas, nombres: cibles, texte: `${l.repetitions ? 'Objectifs atteints' : `${l.max} répétitions réussies partout`}\u00a0: passe de ${kg(poids)} à ${kg(poids + pas)}.` }
    }
    const pAvant = avant ? reference(avant, l) : null
    if (avant && pAvant !== null && pAvant <= poids && sousObjectif(d, l) && sousObjectif(avant, l)) {
      const p = alleger(poids, 0.1, pas)
      if (p < poids) return { poids: p, nombres: cibles, texte: `Deux séances sous ${but}\u00a0: allège à ${kg(p)} pour mieux repartir.` }
    }
    return { poids, nombres: cibles, texte: `Garde ${kg(poids)}. Vise ${but} pour chaque série.` }
  }
  if (e.charge && e.unite === 'rep') return null

  if (e.unite === 'm') return null
  // Les répétitions sont choisies par la personne. Ne pas substituer le résultat précédent.
  if (e.unite === 'rep' && (!haut || baisse || limite || d.ressenti === 'dur')) return null
  if (baisse) return { poids: null, nombres: nombres((n) => n * (1 - baisse)), texte: `Reprise après ${semaines(trou)} semaines sans séance\u00a0: vise un peu moins que la dernière fois.` }
  if (haut) {
    const v = cat && profil ? VARIANTES[e.id]?.map((id) => cat.get(id)).find((x) => x && possible(x, profil)) : undefined
    return v
      ? { poids: null, nombres: cibles, variante: v.id, texte: `Objectif atteint\u00a0: remplace par ${v.nom}, plus dur.` }
      : { poids: null, nombres: cibles, texte: `Objectif atteint. Tu peux ajuster la cible dans Programme.` }
  }
  if (d.ressenti === 'dur' || limite) return { poids: null, nombres: nombres((n) => n), texte: `C’était ${limite ? 'très ' : ''}dur\u00a0: refais la même chose.` }
  const suite = nombres((n) => Math.max(l.min, Math.min(l.max, n + 5)))
  return { poids: null, nombres: suite, texte: `Vise ${suite[0]} secondes, ${suite[0] > serie(0) ? `${suite[0] - serie(0)} de plus que la dernière fois` : 'comme la dernière fois'}.` }
}

/* ---- Le poids proposé ---- */
/**
 * Le tout premier poids d'un exercice, en part du poids du corps. Des estimations prudentes, les mêmes pour tout le monde :
 * trop léger se corrige en une série. Avec deux haltères, c'est le poids d'une seule.
 */
export const DEPART: Record<string, number> = {
  squat: 0.35, presse: 0.7, goblet: 0.12, 'squat-halteres': 0.08, fentes: 0.06, souleve: 0.4, 'souleve-roumain': 0.3, 'hip-thrust': 0.4, swing: 0.12,
  developpe: 0.3, 'developpe-halteres': 0.1, 'developpe-incline': 0.09, militaire: 0.2, 'rowing-barre': 0.25, 'tirage-horizontal': 0.3, 'rowing-halteres': 0.1,
  'tirage-vertical': 0.35, elevations: 0.03, curl: 0.06, 'triceps-poulie': 0.12,
  'ecartes-inclines': 0.05, 'ecartes-poulie': 0.05, 'curl-incline': 0.05, 'curl-pupitre': 0.12, 'curl-marteau': 0.06, 'elevations-poulie': 0.04, 'elevations-machine': 0.1, 'oiseau-poulie': 0.04, 'oiseau-halteres': 0.03, 'face-pull': 0.12,
  'triceps-tete': 0.08, 'triceps-inverse': 0.1, 'pull-over-poulie': 0.15, 'tirage-serre': 0.35, 'shrugs-barre': 0.3, 'shrugs-halteres': 0.1, 'squat-bulgare': 0.05, 'leg-extension': 0.2, 'leg-curl': 0.15, 'mollets-machine': 0.3, 'mollets-assis': 0.2,
  'curl-inverse': 0.1, 'poignets-flexion': 0.04, 'poignets-extension': 0.03,
}
const PAR_HALTERE = new Set(['squat-halteres', 'fentes', 'developpe-halteres', 'developpe-incline', 'rowing-halteres', 'elevations', 'curl', 'ecartes-inclines', 'curl-incline', 'curl-marteau', 'oiseau-halteres', 'shrugs-halteres', 'squat-bulgare', 'poignets-flexion', 'poignets-extension'])
/** Au-delà, peser plus ne veut pas dire porter plus. */
const CORPS_MAX = 80
type Connu = Pick<Donnees, 'historique' | 'pesees' | 'profil'> & Partial<Pick<Donnees, 'genes'>>

export function poidsDepart(e: Exercice, d: Pick<Connu, 'pesees' | 'profil'>, t: number): { kg: number; formule: string } | null {
  const corps = d.pesees.at(-1)?.kg, part = DEPART[e.id]
  if (!corps || !part || !e.charge) return null
  const compte = Math.min(CORPS_MAX, corps), p = part * (d.profil && enDouceur(d.profil, t) ? 0.7 : 1), pas = pasPoids(e)
  // toujours arrondi vers le bas
  return { kg: Math.max(pas, Math.floor(compte * p / pas + 1e-6) * pas), formule: `${texteNombre(Math.round(p * 100))}\u00a0% de ${texteNombre(compte)}\u00a0kg` }
}

/** Une gêne allège une fois de 20 %, comme après quatre semaines d'arrêt. Ensuite le poids ne monte plus tant qu'elle dure. */
export const ALLEGER_GENE = 0.2
/** Ce que la séance proposera, en ménageant les gênes. Le poids que la personne choisit elle-même n'est jamais changé. */
export function proposer(l: Objectif & Pick<Ligne, 'poids'>, e: Exercice, d: Connu, t: number, cat?: Catalogue): Conseil | null {
  const c = proposerSansGene(l, e, d, t, cat), g = geneDe(e, d.genes)
  if (!g) return c
  const avant = derniereFois(e.id, d.historique, l.place), dernier = (l.ecarts ? avant?.series[0] : avant?.series.at(-1))?.poids ?? null
  if (l.poids && l.poids.le > Math.max(g.le, avant?.le ?? 0)) return c
  const kg = (x: number) => texteKilos(x, l.deux), debut = `${g.zones}\u00a0: ${g.evite ? 'à éviter. Sinon, ' : ''}`
  const nombres = e.unite === 'rep' ? objectifsRep(l) : Array.from({ length: l.series }, () => l.min)
  const base = e.charge ? c?.poids ?? dernier ?? l.kg ?? null : null
  if (base !== null && base > 0) {
    // une séance a déjà été faite avec cette gêne : on ne descend pas à chaque fois, et on ne monte pas
    if (dernier !== null && avant!.le > g.le) { const p = Math.min(base, dernier); return { poids: p, nombres, texte: `${debut}garde ${kg(p)}, sans monter tant que ça gêne.` } }
    const p = Math.min(base, alleger(base, ALLEGER_GENE, pasPoids(e)))
    return { poids: p, nombres, ...(c?.depart && { depart: true as const }), texte: p < base ? `${debut}${kg(p)} au lieu de ${kg(base)} (−20\u00a0%). À ajuster.` : `${debut}commence à ${kg(p)}, sans forcer.` }
  }
  if (e.charge) return c
  return { poids: null, nombres, texte: e.unite === 'rep' ? `${debut}ne force pas pour atteindre le nombre prévu.` : `${debut}va doucement, et arrête si ça augmente.` }
}

/** Le poids choisi depuis la dernière fois, sinon la progression, sinon un départ prudent. */
function proposerSansGene(l: Objectif & Pick<Ligne, 'poids'>, e: Exercice, d: Connu, t: number, cat?: Catalogue): Conseil | null {
  const c = conseiller(l, e, d.historique, t, cat, d.profil)
  if (!e.charge) return c
  const avant = derniereFois(e.id, d.historique, l.place)
  const kg = (x: number) => texteKilos(x, l.deux)
  const nombres = e.unite === 'rep' ? objectifsRep(l) : Array.from({ length: l.series }, () => l.min)
  if (l.poids && l.poids.le > (avant?.le ?? 0)) {
    if (c?.poids === l.poids.kg) return c
    const dernier = (l.ecarts ? avant?.series[0] : avant?.series.at(-1))?.poids
    return { poids: l.poids.kg, nombres, texte: `Tu as choisi ${kg(l.poids.kg)}.${dernier ? ` Dernière fois\u00a0: ${texteKilos(dernier, avant?.deux)}.` : ''}` }
  }
  if (c || avant || l.kg || e.unite !== 'rep') return c
  const p = poidsDepart(e, d, t)
  return p && { poids: p.kg, nombres, depart: true, texte: `Départ prudent\u00a0: ${kg(p.kg)}${PAR_HALTERE.has(e.id) && !l.deux ? ' par haltère' : e.maison?.[0]?.[0] === 'barre' ? ' avec la barre' : ''} (${p.formule}). À ajuster.` }
}
/** Le poids affiché dans le programme : exactement celui de la première série de la prochaine séance. */
export const poidsPropose = (l: Ligne, e: Exercice, d: Connu, t: number, cat?: Catalogue, conseil = e.charge ? proposer(l, e, d, t, cat) : null): number | null =>
  !e.charge ? null : conseil?.poids ?? derniereFois(e.id, d.historique, l.place)?.series[0].poids ?? l.kg ?? l.poids?.kg ?? null

/** Un exercice qui revient dans la même séance : il part du poids de l'autre, avec les mêmes haltères et le même côté, puis chacun suit son chemin. autres : les exercices déjà dans la séance. */
export function revenant(e: Exercice, autres: Ligne[], d: Connu, t: number, cat?: Catalogue): Partial<Ligne> {
  const l = autres.find((x) => x.exercice === e.id && !x.place)
  if (!l) return {}
  const kg = l.kg ? null : poidsPropose(l, e, d, t, cat)
  return { place: nouvelId(), ...(l.deux && { deux: true as const }), ...(l.cote && { cote: l.cote }), ...(kg && { poids: { kg, le: t } }) }
}

/* ---- Bilan tous les deux mois ---- */
/** Le bilan parle de musculation : le sport a ses heures. */
export function bilanDu(tout: SeanceFaite[], dernier: number | null, t: number): boolean {
  const h = tout.filter((f) => !estSport(f))
  if (!h.length) return false
  const depart = dernier ?? Math.min(...h.map((f) => f.debut))
  return t - depart >= PERIODE_BILAN && h.some((f) => f.debut > depart)
}

export type Avancee = { suivi: Suivi; mesure: 'poids' | 'nombre'; de: number; a: number }
export function bilan(faites: SeanceFaite[], dernier: number | null, t: number): { depuis: number; seances: number; parSemaine: number; avancees: Avancee[]; stables: number } {
  const h = faites.filter((f) => !estSport(f))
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
