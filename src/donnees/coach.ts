import { objectifsRep } from './repetitions'
import { arrondi, chargesPossibles, poidsSerie } from './charges'
import { pasPoids, proposable, technique, VARIANTES, type Catalogue, type Exercice } from './exercices'
import type { Donnees } from './base'
import { conseilGene, geneDe } from './genes'
import type { Profil } from './profil'
import { LIMITES, nouvelId, type Ligne, type Seance } from './programme'
import { suivis, type Suivi } from './progres'
import { derniereFois, estCardio, foisPrecedentes, poidsChoisi, poidsInitial, poidsReference, texteCote, texteKilos, type Fois, type SeanceFaite, type Serie } from './seance'
import { estSport } from './sport'

const JOUR = 86_400_000
export const PERIODE_BILAN = 56 * JOUR

/** poids reste la charge effective. Seule une action dans la fiche applique la proposition. */
export type Conseil = {
  texte: string
  poids: number | null
  nombres: number[]
  variante?: string
  depart?: true // attendre une confirmation en guidé
  proposition?: { poids: number } | { repetitions: number[] }
}

type Objectif = Pick<Ligne, 'series' | 'min' | 'max' | 'repetitions' | 'kg' | 'ecarts' | 'saut' | 'deux' | 'cote' | 'place'>
type Connu = Pick<Donnees, 'historique' | 'profil'> & Partial<Pick<Donnees, 'genes' | 'pesees'>>
const objectifs = (l: Objectif, e: Exercice) => e.unite === 'rep' ? objectifsRep(l) : Array.from({ length: l.series }, () => l.min)

// Règles de prudence de l’application. Chaque place a son historique de travail.
// Les dates sont celles de cet exercice, même si on a fait du cardio entre-temps.
const REPOS = 2 * JOUR, PAUSE = 14 * JOUR, REPRISE = 28 * JOUR
function comparable(d: Fois, l: Objectif, base: number | null) {
  return !!d.deux === !!l.deux && d.cote === l.cote && d.series.length === l.series && d.series.every((s, k) =>
    base === null ? s.poids === null : s.poids !== null && s.poids > 0 && s.poids === poidsSerie(l, k, base))
}

function maitrise(d: Fois, cibles: number[]) {
  const note = d.series.at(-1)?.difficulte
  return (note === 1 || note === 2) && d.ressenti !== 'dur' &&
    d.series.every((s, k) => s.nombre >= cibles[k] && (s.difficulte ?? 0) < 4)
}

const difficile = (d: Fois) => d.ressenti === 'dur' || d.series.some((s) => s.difficulte === 5) ||
  d.series.filter((s) => s.difficulte === 4).length * 2 >= d.series.length
const manqueNet = (d: Fois, cibles: number[]) =>
  d.series.filter((s, k) => s.nombre <= cibles[k] * 0.8).length * 2 >= cibles.length

export function conseiller(l: Objectif, e: Exercice, h: SeanceFaite[], t: number, cat?: Catalogue, profil?: Profil | null, genes?: Donnees['genes']): Conseil | null {
  if (l.kg || e.unite === 'm') return null
  const [d, avant, debut] = foisPrecedentes(e.id, h, l.place)
  if (!d) return null
  const pause = t - d.le
  if (e.unite === 's') {
    if (l.min === l.max) return null
    // Garder le dernier temps dans la plage prévue, sans ajouter cinq secondes à chaque passage.
    const nombres = Array.from({ length: l.series }, (_, k) =>
      pause >= PAUSE ? l.min : Math.max(l.min, Math.min(l.max, d.series[k]?.nombre ?? l.min)))
    return { poids: null, nombres, texte: `Vise ${nombres[0]} s${l.series > 1 ? ' pour la première série' : ''}.` }
  }

  const poids = e.charge ? poidsReference(d, l) : null
  if (e.charge && !poids) return null
  const nombres = objectifsRep(l)
  const garder = (texte: string): Conseil => ({ poids, nombres, texte })
  const pas = l.saut ?? pasPoids(e)
  const kg = (x: number) => texteKilos(x, l.deux)
  const revoir = (texte: string, part: number): Conseil => {
    const avis: Conseil = { ...garder(texte), depart: true }
    if (!poids || !comparable(d, l, poids)) return avis
    // Un nombre entier de paliers, sans imposer une grande baisse aux petites séries.
    const minimum = Math.min(...d.series.map((s) => s.poids!))
    const ecart = Math.floor(minimum * part / pas) * pas
    const cible = arrondi(poids - ecart)
    if (ecart < poids * 0.05 || !chargesPossibles(l, cible)) return avis
    return { ...avis, proposition: { poids: cible } }
  }
  if (pause >= PAUSE) return revoir(poids ? 'Reprise après une pause. Essaie plus léger.' : 'Reprends progressivement après cette pause.', pause >= REPRISE ? 0.2 : 0.1)
  if (!comparable(d, l, poids)) return poids ? { ...garder('Vérifie les poids et les répétitions de chaque série.'), depart: true } : null

  const deux = avant && d.le - avant.le >= REPOS && d.le - avant.le < PAUSE && comparable(avant, l, poids)
  if (deux && poids && manqueNet(d, nombres) && manqueNet(avant, nombres)) return revoir('Deux séances nettement sous l’objectif. Essaie plus léger.', 0.1)
  if (deux && difficile(d) && difficile(avant)) return { ...garder('Deux séances difficiles. Revois l’effort et le repos.'), depart: true }
  const debutant = !profil || profil.niveau === 'debutant'
  const habitue = !debutant || (debut && avant && avant.le - debut.le >= REPOS && avant.le - debut.le < REPRISE)
  if (!deux || !habitue || pause < REPOS || !maitrise(d, nombres) || !maitrise(avant, nombres)) {
    if (!poids) return null
    return garder(difficile(d) ? 'Séance difficile. Vérifie ton effort avant de continuer.' : `Garde ${kg(poids)} si tu es à l’aise.`)
  }
  if (poids) {
    const suivant = arrondi(poids + pas)
    if (!chargesPossibles(l, suivant)) return garder('Vérifie les poids par série avant d’augmenter la charge.')
    if (d.series.some((s) => pas > s.poids! * 0.05)) {
      const texte = 'Palier supérieur à 5 %. Garde la charge.'
      if (nombres.at(-1)! >= LIMITES.quantite.rep) return garder(texte)
      const repetitions = [...nombres]
      repetitions[repetitions.length - 1]++
      return { ...garder(texte), proposition: { repetitions } }
    }
    return { ...garder('Deux séances maîtrisées à la même charge.'), proposition: { poids: suivant } }
  }
  const v = cat && profil ? VARIANTES[e.id]?.map((id) => cat.get(id)).find((x) => x && proposable(x, profil) && !technique(x, profil) && !geneDe(x, genes)) : undefined
  return v ? { ...garder(`Tu peux essayer ${v.nom}.`), variante: v.id } : garder('Tu peux ajuster la cible dans Programme.')
}

/** Pas d’estimation à partir du poids du corps. La charge choisie et les gênes ont priorité. */
export function proposer(l: Objectif & Pick<Ligne, 'poids'>, e: Exercice, d: Connu, t: number, cat?: Catalogue): Conseil | null {
  const avant = derniereFois(e.id, d.historique, l.place)
  const gene = geneDe(e, d.genes)
  if (gene) return { poids: e.charge ? poidsInitial(l, avant) : null, nombres: objectifs(l, e), texte: conseilGene(gene), depart: true }
  const choix = e.charge ? poidsChoisi(l, avant) : null
  if (choix !== null) {
    const dernier = avant && poidsReference(avant, l)
    return { poids: choix, nombres: objectifs(l, e), texte: `Tu as choisi ${texteKilos(choix, l.deux)}.${dernier ? ` Dernière fois\u00a0: ${texteKilos(dernier, avant?.deux)}.` : ''}` }
  }
  return conseiller(l, e, d.historique, t, cat, d.profil, d.genes)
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

const musculation = (f: SeanceFaite) => !estSport(f) && !estCardio(f) && !f.course

/** Une seule indication dans le choix Libre / Guidé, limitée aux trois premières séances. */
export function repereDebutant(s: Seance, cat: Catalogue, d: Pick<Donnees, 'profil' | 'historique'>, t: number) {
  const l = s.exercices[0]
  if (d.profil?.niveau !== 'debutant' || !l) return null
  let n = 0
  for (const f of d.historique) {
    if (f.debut > t || !musculation(f)) continue
    n++
    if (n === 3) return null
  }
  if (n === 2) return 'Les étoiles sont facultatives. Une étoile signifie « très facile », cinq « très dur ».'
  if (n === 1) return 'Après une série, tu peux corriger le résultat pour noter ce que tu as vraiment fait.'
  if (l.groupe) return 'En superset, tu enchaînes les exercices du groupe avant de te reposer. Cela fait un tour.'
  const e = cat.get(l.exercice)
  if (!e || e.unite !== 'rep') return 'Une série correspond à un passage sur un exercice. Le repos sépare les séries.'
  const rep = objectifsRep(l)
  const cote = l.cote ? ` ${texteCote(l.cote)}` : ''
  const depart = l.echauffement ? 'Après l’échauffement, fais' : 'Fais'
  const cible = l.repetitions ? `${rep.join(', puis ')} répétitions` : `${l.series} série${l.series > 1 ? 's' : ''} de ${rep[0]} répétition${rep[0] > 1 ? 's' : ''}`
  return `${e.nom} · ${depart} ${cible}${cote}.`
}

/* ---- Bilan tous les deux mois ---- */
// Le rappel et le bilan portent sur les mêmes séances de musculation.
function periodeBilan(h: SeanceFaite[], dernier: number | null, t: number) {
  const seances = h.filter((f) => musculation(f) && f.debut <= t && (dernier === null || f.debut >= dernier))
  const depuis = dernier ?? seances.reduce((x, f) => Math.min(x, f.debut), t)
  return { depuis, seances }
}
export function bilanDu(h: SeanceFaite[], dernier: number | null, t: number) {
  const { depuis, seances } = periodeBilan(h, dernier, t)
  return t - depuis >= PERIODE_BILAN && seances.length >= 2
}

export type Avancee = { suivi: Suivi; mesure: 'poids' | 'nombre' | 'effort'; de: number; a: number; charge?: number; deux?: true }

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
    else {
      const de = debut.series.at(-1)?.difficulte, a = fin.series.at(-1)?.difficulte
      const identiques = debut.series.length === fin.series.length && debut.series.every((s, k) => {
        const t = fin.series[k]
        return s.nombre === t.nombre && s.poids === t.poids && (!charge || !!s.poids) && !s.baisses?.length && !t.baisses?.length
      })
      if (de && a && a < de && identiques && suivi.unite === 'rep') avancees.push({ suivi, mesure: 'effort', de, a })
      else stables++
    }
  }
  avancees.sort((x, y) => y.a / y.de - x.a / x.de)
  return { depuis, seances: seances.length, parSemaine: seances.length / Math.max(1, (t - depuis) / (7 * JOUR)), avancees, stables, baisses, incomparables }
}
