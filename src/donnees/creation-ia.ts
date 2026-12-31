import type { Donnees, Ecriture } from './base'
import { favorisDabord, proposable, technique, type Catalogue, type Exercice } from './exercices'
import { geneDe, type Gene } from './genes'
import { LIEUX, MATERIEL, NIVEAUX, OBJECTIFS, type Profil } from './profil'
import { ECHAUFFEMENT, LIMITES, nouvelId, programmeVide, type Ligne, type Programme } from './programme'
import type { Preferences } from './seance'

const FORMAT_IA = 'fit-programme-1'
const MAX_TEXTE = 64_000
const unite = (e: Exercice) => e.unite === 's' ? 'secondes' : 'repetitions'

/** Même sélection pour le prompt et le contrôle au retour. Aucun texte libre du profil ne sort. */
export function catalogueIA(profil: Profil, cat: Catalogue, genes: Gene[]): Catalogue {
  const choix = [...cat.values()].filter((e) => !e.perso && e.unite !== 'm' && proposable(e, profil)
    && !technique(e, profil) && !geneDe(e, genes))
  return new Map(choix.sort(favorisDabord).map((e) => [e.id, e]))
}

export const lieuIA = (p: Profil) => p.lieu === 'salle' ? LIEUX.salle.nom
  : `À la maison · ${p.materiel.map((m) => MATERIEL[m]).join(', ') || 'Sans matériel'}`

export const profilIA = (p: Profil) =>
  `Objectif « ${OBJECTIFS[p.objectif].nom} » (${OBJECTIFS[p.objectif].aide}). Expérience d’entraînement « ${NIVEAUX[p.niveau].nom} » (${NIVEAUX[p.niveau].aide}). ${lieuIA(p)}.`

export function promptIA(p: Profil, choix: Catalogue, preferences: Preferences): string {
  const liste = [...choix.values()]
  if (!liste.length) return ''
  const exemples = ['rep', 's'].flatMap((u) => {
    const e = liste.find((x) => x.unite === u)
    return e ? [{ id: e.id, series: 2, [unite(e)]: u === 's' ? 30 : 10, repos: 60 }] : []
  })
  const modele = { format: FORMAT_IA, nom: 'Mon programme', seances: [{ nom: 'Séance A', exercices: exemples }] }
  const tempo = preferences.mode === 'guide' ? preferences.tempo : 3.5
  return [
    'Crée un programme hebdomadaire simple et équilibré pour Fit App. Réponds en français.',
    profilIA(p),
    `Crée exactement ${p.jours} séances d’environ ${p.duree} minutes chacune. Adapte le volume à mon niveau, varie les groupes musculaires et prévois la récupération. Privilégie mes favoris quand ils conviennent.`,
    `Pour la durée, compte ${ECHAUFFEMENT / 60} min au début de chaque séance, puis 2 min par exercice, ${tempo} s par répétition ou la durée des séries en secondes. Ajoute le repos entre les séries du même exercice uniquement.`,
    'Réponds uniquement avec un objet JSON valide, sans commentaire, Markdown ou champ supplémentaire. Je choisirai mes jours et mes charges dans Fit App.',
    'Voici un exemple de structure pour une seule séance. Remplace son contenu et complète la semaine.',
    JSON.stringify(modele),
    `Conserve le format "${FORMAT_IA}". Donne un nom court au programme et un nom distinct à chacune des ${p.jours} séances (1 à 40 caractères chacun).`,
    `Par séance, choisis de 1 à ${LIMITES.exercices} exercices sans répéter un id. Utilise des entiers uniquement. Chaque exercice contient "id", "series" (1 à ${LIMITES.series}), "repos" (0 à ${LIMITES.repos} secondes) et la clé indiquée dans le catalogue, "repetitions" (1 à ${LIMITES.quantite.rep}) ou "secondes" (1 à ${LIMITES.quantite.s}) par série.`,
    'Utilise exclusivement ces identifiants exacts. Chaque ligne indique id | nom | clé de quantité | favori éventuel.',
    ...liste.map((e) => `${e.id} | ${e.origine ?? e.nom} | ${unite(e)}${e.preference === 'favori' ? ' | favori' : ''}`),
  ].join('\n')
}

export const correctionIA = (erreur: string) =>
  `Corrige ta dernière réponse pour Fit App. ${erreur} Garde les éléments valides. Vérifie toutes les séances avec le catalogue et les règles du premier message. Renvoie uniquement l’objet JSON complet au format "${FORMAT_IA}", sans autre texte.`

type Objet = Record<string, unknown>
const objet = (x: unknown): x is Objet => !!x && typeof x === 'object' && !Array.isArray(x)
const exact = (o: Objet, ...cles: string[]) => Object.keys(o).length === cles.length && cles.every((c) => Object.hasOwn(o, c))
const entier = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
export const nomIA = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= 40 && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(x)

/** Construire un programme neuf, sans jamais étaler le JSON reçu sur les données de l'app. */
export function lireReponseIA(texte: string, profil: Profil, choix: Catalogue): { programme: Programme } | { erreur: string } {
  if (texte.length > MAX_TEXTE) return { erreur: 'Réponse trop longue. Renvoie seulement le programme en JSON compact.' }
  const brut = texte.trim()
  const bloc = /^```(?:json)?([\s\S]*)```$/i.exec(brut)
  let p: unknown
  try { p = JSON.parse(bloc?.[1] ?? brut) }
  catch { return { erreur: 'Réponse illisible. Il faut le bloc JSON complet entre les accolades.' } }
  if (!objet(p) || !exact(p, 'format', 'nom', 'seances') || p.format !== FORMAT_IA)
    return { erreur: `Utilise uniquement les clés format, nom et seances, au format ${FORMAT_IA}.` }
  if (!nomIA(p.nom)) return { erreur: 'Donne au programme un nom de 1 à 40 caractères sur une ligne.' }
  if (!Array.isArray(p.seances) || p.seances.length !== profil.jours)
    return { erreur: `Le programme doit contenir exactement ${profil.jours} séances.` }

  const programme = programmeVide(p.nom.trim(), profil)
  const noms = new Set<string>()
  for (const [i, s] of p.seances.entries()) {
    const ici = `Séance ${i + 1}`
    if (!objet(s) || !exact(s, 'nom', 'exercices') || !nomIA(s.nom))
      return { erreur: `${ici} · Indique seulement nom (1 à 40 caractères) et exercices.` }
    const nom = s.nom.trim()
    if (noms.has(nom.toLowerCase())) return { erreur: `${ici} · Utilise un nom différent pour chaque séance.` }
    noms.add(nom.toLowerCase())
    if (!Array.isArray(s.exercices) || !entier(s.exercices.length, 1, LIMITES.exercices))
      return { erreur: `${ici} · Prévois entre 1 et ${LIMITES.exercices} exercices.` }
    const exercices: Ligne[] = []
    for (const [j, x] of s.exercices.entries()) {
      const ou = `${ici}, exercice ${j + 1} · `
      const e = objet(x) && typeof x.id === 'string' && choix.get(x.id)
      if (!e) return { erreur: ou + 'Choisis un identifiant du catalogue fourni.' }
      if (exercices.some((l) => l.exercice === e.id)) return { erreur: ou + 'Cet exercice figure déjà dans la séance.' }
      const cle = unite(e), max = LIMITES.quantite[e.unite], n = x[cle]
      if (!exact(x, 'id', 'series', cle, 'repos')) return { erreur: ou + `Conserve seulement id, series, ${cle} et repos, sans charge.` }
      if (!entier(x.series, 1, LIMITES.series)) return { erreur: ou + `Indique de 1 à ${LIMITES.series} séries entières.` }
      if (!entier(n, 1, max)) return { erreur: ou + `La valeur de ${cle} doit être un entier de 1 à ${max}.` }
      if (!entier(x.repos, 0, LIMITES.repos)) return { erreur: ou + `Indique un repos entier de 0 à ${LIMITES.repos} secondes.` }
      exercices.push({ id: nouvelId(), exercice: e.id, series: x.series, min: n, max: n, repos: x.repos })
    }
    programme.seances.push({ id: nouvelId(), nom, exercices })
  }
  return { programme }
}

/** Le seul cas où la création choisit aussi le programme actif est la toute première création. */
export function ajoutIA(d: Pick<Donnees, 'programme' | 'autres'>, p: Programme): Ecriture | null {
  const tous = d.programme ? [d.programme, ...d.autres] : d.autres
  if (tous.length >= LIMITES.programmes || tous.some((x) => x.id === p.id)) return null
  return tous.length ? { autres: [...d.autres, p] } : { programme: p }
}
