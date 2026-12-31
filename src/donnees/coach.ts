import { objectifRep, objectifsRep } from './repetitions'
import { arrondi, chargesPossibles, poidsSerie } from './charges'
import { pasPoids, possible, VARIANTES, type Catalogue, type Exercice } from './exercices'
import type { Donnees } from './base'
import { geneDe } from './genes'
import { enDouceur, type Profil } from './profil'
import { nouvelId, type Ligne } from './programme'
import { parDate, suivis, type Suivi } from './progres'
import { derniereFois, estCardio, foisPrecedentes, poidsChoisi, poidsInitial, poidsReference, texteKilos, texteNombre, type Fois, type SeanceFaite, type Serie } from './seance'
import { estSport } from './sport'

const JOUR = 86_400_000
export const PERIODE_BILAN = 56 * JOUR

/** Une proposition, jamais une obligation : tout reste modifiable. nombres : une valeur par série. depart : un premier poids estimé, à confirmer avant de commencer. */
export type Conseil = { texte: string; poids: number | null; nombres: number[]; variante?: string; depart?: true }

/** La plus longue pause sans aucune séance depuis la dernière fois que cet exercice a été fait. */
export function absence(depuis: number, h: SeanceFaite[], t: number): number {
  let suivant = t, pause = 0
  for (const f of parDate(h)) {
    if (f.debut < depuis) break
    if (f.debut > t) continue
    pause = Math.max(pause, suivant - f.debut)
    suivant = f.debut
  }
  return Math.max(pause, suivant - depuis)
}
const semaines = (ms: number) => Math.floor(ms / (7 * JOUR))

/** Une seule série très dure suffit. Sinon, on regarde la part des séries notées « Dur ». */
function effort(d: Fois): 'dur' | 'très dur' | null {
  if (d.series.some((s) => s.difficulte === 5)) return 'très dur'
  const dures = d.series.filter((s) => s.difficulte === 4).length
  return d.ressenti === 'dur' || dures * 2 >= d.series.length ? 'dur' : null
}

const alleger = (poids: number, part: number, pas: number) => poids <= pas ? poids : Math.max(pas, Math.min(poids - pas, Math.round((poids * (1 - part)) / pas) * pas))

type Objectif = Pick<Ligne, 'series' | 'min' | 'max' | 'repetitions' | 'kg' | 'ecarts' | 'saut' | 'deux' | 'cote' | 'place'>
const objectifs = (l: Objectif, e: Exercice) => e.unite === 'rep' ? objectifsRep(l) : Array.from({ length: l.series }, () => l.min)

// Ne pas conclure à une réussite ou à deux échecs sur une séance incomplète,
// une charge non saisie ou un poids qui a changé entre les séries.
function comparable(d: Fois, l: Objectif, base: number) {
  return !!d.deux === !!l.deux && d.cote === l.cote && d.series.length >= l.series && d.series.slice(0, l.series).every((s, k) =>
    s.poids !== null && s.poids > 0 && s.poids === poidsSerie(l, k, base))
}
const sousObjectif = (d: Fois, l: Objectif) =>
  d.series.slice(0, l.series).filter((s, k) => s.nombre < objectifRep(l, k)).length * 2 >= l.series

export function conseiller(l: Objectif, e: Exercice, h: SeanceFaite[], t: number, cat?: Catalogue, profil?: Profil | null): Conseil | null {
  // un atelier Hyrox garde sa charge officielle : c'est la distance qui progresse (voir hyrox.ts)
  if (l.kg) return null
  const [d, avant] = foisPrecedentes(e.id, h, l.place)
  if (!d) return null
  const trou = absence(d.le, h, t)
  const baisse = trou >= 28 * JOUR ? 0.2 : trou >= 14 * JOUR ? 0.1 : 0
  const cibles = objectifsRep(l)
  const haut = cibles.every((n, k) => d.series[k]?.nombre >= n)
  const poids = e.charge ? poidsReference(d, l) : null
  const difficile = effort(d)
  const kg = (x: number) => texteKilos(x, l.deux)

  if (poids !== null && poids > 0 && e.unite === 'rep') {
    const pas = l.saut ?? pasPoids(e)
    const but = l.repetitions ? 'les répétitions prévues' : `${l.max} répétitions`
    if (baisse) {
      const p = alleger(poids, baisse, pas)
      if (p === poids) return { poids, nombres: cibles, texte: `Reprise après ${semaines(trou)} semaines sans séance. Garde ${kg(poids)} si tu es à l’aise.` }
      return { poids: p, nombres: cibles, texte: `Reprise après ${semaines(trou)} semaines sans séance\u00a0: ${kg(p)} au lieu de ${kg(poids)}.` }
    }
    if (!comparable(d, l, poids)) return { poids, nombres: cibles, texte: `Repars de ${kg(poids)}. Vérifie la charge de chaque série.` }
    if (haut) {
      if (difficile) return { poids, nombres: cibles, texte: `C’était ${difficile}. Garde ${kg(poids)} cette fois.` }
      const suivant = arrondi(poids + pas)
      if (!chargesPossibles(l, suivant)) return { poids, nombres: cibles, texte: 'Vérifie les poids par série avant d’augmenter la charge.' }
      return { poids: suivant, nombres: cibles, texte: `${l.repetitions ? 'Objectifs atteints' : `${l.max} répétitions réussies partout`}\u00a0: passe de ${kg(poids)} à ${kg(suivant)}.` }
    }
    const pAvant = avant ? poidsReference(avant, l) : null
    if (avant && pAvant !== null && pAvant <= poids && comparable(avant, l, pAvant) && sousObjectif(d, l) && sousObjectif(avant, l)) {
      const p = alleger(poids, 0.1, pas)
      if (p < poids) return { poids: p, nombres: cibles, texte: `Deux séances sous ${but}\u00a0: allège à ${kg(p)} pour mieux repartir.` }
    }
    return { poids, nombres: cibles, texte: `Garde ${kg(poids)}. Vise ${but} pour chaque série.` }
  }
  if (e.unite === 'm') return null
  if (e.unite === 's') {
    if (l.min === l.max) return null
    const nombres = cibles.map((_, k) => {
      const n = d.series[Math.min(k, d.series.length - 1)].nombre
      const cible = baisse ? Math.round(n * (1 - baisse)) : difficile ? n : n + 5
      return Math.max(l.min, Math.min(l.max, cible))
    })
    return { poids: null, nombres, texte: `Vise ${nombres[0]} s${l.series > 1 ? ' pour la première série' : ''}.` }
  }
  if (e.charge || !haut || baisse || difficile) return null
  const v = cat && profil ? VARIANTES[e.id]?.map((id) => cat.get(id)).find((x) => x && possible(x, profil)) : undefined
  return v
    ? { poids: null, nombres: cibles, variante: v.id, texte: `Objectif atteint. Tu peux essayer ${v.nom}.` }
    : { poids: null, nombres: cibles, texte: 'Objectif atteint. Tu peux ajuster la cible dans Programme.' }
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
  if (!g) {
    const variante = c?.variante && cat?.get(c.variante)
    return variante && geneDe(variante, d.genes) ? null : c
  }
  const avant = derniereFois(e.id, d.historique, l.place)
  const dernier = avant && poidsReference(avant, l)
  const nombres = objectifs(l, e)
  const kg = (x: number) => texteKilos(x, l.deux)
  const debut = `${g.zones}\u00a0: ${g.evite ? 'à éviter. Sinon, ' : ''}`
  const choix = poidsChoisi(l, avant)
  // Un poids saisi et la charge d'un atelier officiel restent prioritaires.
  if (choix !== null || l.kg) {
    const poids = poidsInitial(l, avant, c)!
    return { poids, nombres, texte: `${debut}${choix ? 'poids choisi' : 'poids prévu'} ${kg(poids)}.` }
  }
  const base = e.charge ? dernier ?? c?.poids : null
  if (base != null && base > 0) {
    // Partir du poids réellement utilisé, avant toute hausse. Ne jamais cumuler
    // une baisse de reprise et une baisse pour la gêne.
    const deja = avant && dernier !== null && avant.le >= g.le
    const p = deja ? base : Math.min(c?.poids ?? base, alleger(base, ALLEGER_GENE, pasPoids(e)))
    const texte = p < base ? `${debut}${kg(p)} au lieu de ${kg(base)}. À ajuster.` : `${debut}garde ${kg(p)}, sans monter tant que ça gêne.`
    return { poids: p, nombres, ...(c?.depart && { depart: true as const }), texte }
  }
  return { poids: null, nombres, texte: `${debut}ne force pas pour atteindre l’objectif.` }
}

/** Le poids choisi depuis la dernière fois, sinon la progression, sinon un départ prudent. */
function proposerSansGene(l: Objectif & Pick<Ligne, 'poids'>, e: Exercice, d: Connu, t: number, cat?: Catalogue): Conseil | null {
  if (!e.charge) return conseiller(l, e, d.historique, t, cat, d.profil)
  const avant = derniereFois(e.id, d.historique, l.place)
  const kg = (x: number) => texteKilos(x, l.deux)
  const nombres = objectifs(l, e)
  const choix = poidsChoisi(l, avant)
  if (choix !== null) {
    const dernier = avant && poidsReference(avant, l)
    return { poids: choix, nombres, texte: `Tu as choisi ${kg(choix)}.${dernier ? ` Dernière fois\u00a0: ${texteKilos(dernier, avant?.deux)}.` : ''}` }
  }
  if (avant || l.kg || e.unite !== 'rep') return conseiller(l, e, d.historique, t, cat, d.profil)
  const p = poidsDepart(e, d, t)
  return p && { poids: p.kg, nombres, depart: true, texte: `Départ prudent\u00a0: ${kg(p.kg)}${PAR_HALTERE.has(e.id) && !l.deux ? ' par haltère' : e.maison?.[0]?.[0] === 'barre' ? ' avec la barre' : ''} (${p.formule}). À ajuster.` }
}
/** Le poids affiché dans le programme : exactement celui de la première série de la prochaine séance. */
export const poidsPropose = (l: Ligne, e: Exercice, d: Connu, t: number, cat?: Catalogue, conseil = e.charge ? proposer(l, e, d, t, cat) : null): number | null =>
  e.charge ? poidsInitial(l, derniereFois(e.id, d.historique, l.place), conseil) : null

/** Un exercice qui revient dans la même séance : il part du poids de l'autre, avec les mêmes haltères et le même côté, puis chacun suit son chemin. autres : les exercices déjà dans la séance. */
export function revenant(e: Exercice, autres: Ligne[], d: Connu, t: number, cat?: Catalogue): Partial<Ligne> {
  const l = autres.find((x) => x.exercice === e.id && !x.place)
  if (!l) return {}
  const kg = l.kg ? null : poidsPropose(l, e, d, t, cat)
  return { place: nouvelId(), ...(l.deux && { deux: true as const }), ...(l.cote && { cote: l.cote }), ...(kg && { poids: { kg, le: t } }) }
}

/* ---- Bilan tous les deux mois ---- */
// Le rappel et le bilan portent sur les mêmes séances de musculation.
function periodeBilan(h: SeanceFaite[], dernier: number | null, t: number) {
  const seances = h.filter((f) => !estSport(f) && !estCardio(f) && !f.course && f.debut <= t && (dernier === null || f.debut >= dernier))
  const depuis = dernier ?? seances.reduce((x, f) => Math.min(x, f.debut), t)
  return { depuis, seances }
}
export function bilanDu(h: SeanceFaite[], dernier: number | null, t: number) {
  const { depuis, seances } = periodeBilan(h, dernier, t)
  return t - depuis >= PERIODE_BILAN && seances.length >= 2
}

export type Avancee = { suivi: Suivi; mesure: 'poids' | 'nombre'; de: number; a: number; charge?: number; deux?: true }

// À la charge la plus lourde, prendre les répétitions de cette même série.
// Une baisse de drop set et un échauffement ne sont pas des séries de travail.
const meilleure = (series: Serie[], avecPoids: boolean) => series.reduce((a, b) => {
  const x = avecPoids ? a.poids ?? 0 : 0, y = avecPoids ? b.poids ?? 0 : 0
  return y > x || (y === x && b.nombre > a.nombre) ? b : a
})

export function bilan(faites: SeanceFaite[], dernier: number | null, t: number) {
  const { depuis, seances } = periodeBilan(faites, dernier, t)
  const avancees: Avancee[] = []
  let stables = 0, baisses = 0, incomparables = 0
  for (const suivi of suivis(seances)) {
    const debut = suivi.seances[0], fin = suivi.seances.at(-1)!
    if (debut === fin || debut.deux !== fin.deux || debut.cote !== fin.cote || debut.mixte || fin.mixte) {
      incomparables++
      continue
    }
    const charge = suivi.charge && suivi.unite === 'rep'
    const x = meilleure(debut.series, charge), y = meilleure(fin.series, charge)
    const kg = charge ? (y.poids ?? 0) - (x.poids ?? 0) : 0
    const nombre = y.nombre - x.nombre
    // Plus lourd avec moins de répétitions (ou l’inverse) ne suffit pas pour conclure.
    if ((charge && (!x.poids || !y.poids)) || kg * nombre < 0) incomparables++
    else if (kg > 0) avancees.push({ suivi, mesure: 'poids', de: x.poids!, a: y.poids!, deux: fin.deux })
    else if (nombre > 0) avancees.push({ suivi, mesure: 'nombre', de: x.nombre, a: y.nombre, ...(charge && { charge: x.poids!, deux: fin.deux }) })
    else if (kg < 0 || nombre < 0) baisses++
    else stables++
  }
  avancees.sort((x, y) => y.a / y.de - x.a / x.de)
  return { depuis, seances: seances.length, parSemaine: seances.length / Math.max(1, (t - depuis) / (7 * JOUR)), avancees, stables, baisses, incomparables }
}
