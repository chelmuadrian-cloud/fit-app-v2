import type { Donnees, Ecriture } from './base'
import { favorisDabord, possible, technique, type Catalogue, type Exercice } from './exercices'
import { geneDe, type Gene } from './genes'
import { LIEUX, MATERIEL, NIVEAUX, OBJECTIFS, type Profil } from './profil'
import { ECHAUFFEMENT, LIMITES, minutes, nouvelId, programmeVide, type Ligne, type Programme, type Seance } from './programme'
import type { Preferences } from './seance'

const FORMAT_IA = 'fit-programme-1'
const MAX_TEXTE = 64_000
const unite = (e: Exercice) => e.unite === 's' ? 'secondes' : 'repetitions'

/** Même sélection pour le prompt et le contrôle au retour. Aucun texte libre du profil ne sort. */
export function catalogueIA(profil: Profil, cat: Catalogue, genes: Gene[]): Catalogue {
  const choix = [...cat.values()].filter((e) => !e.perso && e.unite !== 'm' && possible(e, profil)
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
  const reps = liste.filter((e) => e.unite === 'rep'), secondes = liste.filter((e) => e.unite === 's')
  const favoris = liste.filter((e) => e.favori)
  const ids = (exercices: Exercice[]) => exercices.map((e) => e.id).join(', ')
  const tempo = preferences.mode === 'guide' ? preferences.tempo : 3.5
  return [
    `Crée pour moi exactement ${p.jours} séances différentes de ${p.duree} min par semaine. Équilibre les groupes musculaires et adapte l’effort à mon niveau.`,
    profilIA(p),
    `Compte ${ECHAUFFEMENT / 60} min d’échauffement, 2 min par exercice, ${tempo} s par répétition et le repos entre séries. N’écris pas l’échauffement.`,
    'Choisis uniquement parmi ces identifiants, sans doublon dans une séance.',
    reps.length && `En répétitions — ${ids(reps)}`,
    secondes.length && `En secondes — ${ids(secondes)}`,
    favoris.length && `Mes favoris — ${ids(favoris)}`,
    'Réponds dans un seul bloc de code texte, sans explication ni poids. Noms courts, séances nommées différemment.',
    `Chaque ligne d’exercice contient l’identifiant exact puis 3 entiers séparés par des espaces (séries de 1 à ${LIMITES.series}, répétitions ou secondes par série, repos en secondes de 0 à ${LIMITES.repos}).`,
    `Modèle à adapter. Écris PROGRAMME une fois et SEANCE ${p.jours} fois avec les exercices de chaque séance.`,
    'PROGRAMME Ma semaine',
    'SEANCE A',
    reps.length && `${reps[0].id} 3 10 60`,
    secondes.length && `${secondes[0].id} 2 30 45`,
  ].filter(Boolean).join('\n')
}

export const correctionIA = (erreur: string) =>
  `Corrige ta dernière réponse pour Fit App. ${erreur} Garde les éléments valides. Renvoie tout le programme dans un seul bloc de texte, avec PROGRAMME puis chaque SEANCE et ses exercices. Une ligne par exercice avec son identifiant exact, le nombre de séries, la quantité par série et le repos en secondes, séparés par des espaces. Aucun poids ni commentaire.`

/** Les deux formats passent ensuite par les mêmes contrôles, sans accepter d'unité inventée. */
function lireBloc(texte: string, choix: Catalogue): { valeur: unknown } | { erreur: string } {
  const bloc = /^```(?:json|text|txt|plaintext)?([\s\S]*)```$/i.exec(texte)
  const brut = (bloc?.[1] ?? texte).trim()
  if (brut.startsWith('{')) {
    // Les réponses aux prompts déjà copiés en 2.65 et 2.66 restent utilisables.
    try { return { valeur: JSON.parse(brut) } }
    catch { return { erreur: 'Le JSON est incomplet ou illisible. Copie le bloc entier.' } }
  }

  const [titre, ...lignes] = brut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  const nom = /^programme\b[\s:|-]+(.+)$/i.exec(titre)?.[1]
  if (!nom) return { erreur: 'Copie le bloc de réponse complet, à partir de la ligne PROGRAMME.' }
  const seances: { nom: string; exercices: Objet[] }[] = []
  for (const ligne of lignes) {
    const debut = /^s[eé]ance\b[\s:|-]+(.+)$/i.exec(ligne)
    if (debut) {
      seances.push({ nom: debut[1], exercices: [] })
      continue
    }
    const s = seances.at(-1)
    if (!s) return { erreur: 'Commence chaque séance par SEANCE suivi de son nom.' }
    const ou = `Séance ${seances.length}, exercice ${s.exercices.length + 1} · `
    const [id, ...valeurs] = ligne.split(/\s+/)
    const e = choix.get(id)
    if (!e) return { erreur: ou + 'Choisis un identifiant de la liste fournie.' }
    if (valeurs.length !== 3 || !valeurs.every((v) => /^\d{1,5}$/.test(v)))
      return { erreur: ou + 'Indique seulement l’identifiant, les séries, la quantité et le repos en secondes.' }
    const [series, n, repos] = valeurs.map(Number)
    s.exercices.push({ id, series, [unite(e)]: n, repos })
  }
  return { valeur: { format: FORMAT_IA, nom, seances } }
}

type Objet = Record<string, unknown>
const objet = (x: unknown): x is Objet => !!x && typeof x === 'object' && !Array.isArray(x)
const exact = (o: Objet, ...cles: string[]) => Object.keys(o).length === cles.length && cles.every((c) => Object.hasOwn(o, c))
const entier = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
export const nomIA = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= 40 && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(x)

/** Même estimation qu'à l'écran, au rythme choisi. Une séance dépassant le double
 * de l'objectif est refusée. Sous la moitié ou au-delà d'un tiers de plus, demander confirmation. */
export function dureeIA(s: Seance, cible: number, choix: Catalogue, rythme?: Preferences) {
  const estimee = minutes(s, choix, rythme?.mode, rythme?.tempo)
  return { estimee, refus: estimee > 2 * cible, confirmer: estimee < cible / 2 || estimee > cible * 4 / 3 }
}

/** Construire un programme neuf, sans jamais étaler le JSON reçu sur les données de l'app. */
export function lireReponseIA(texte: string, profil: Profil, choix: Catalogue, rythme?: Preferences): { programme: Programme } | { erreur: string } {
  if (texte.length > MAX_TEXTE) return { erreur: 'Réponse trop longue. Garde seulement le programme.' }
  const lu = lireBloc(texte.trim(), choix)
  if ('erreur' in lu) return lu
  const p = lu.valeur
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
    const seance = { id: nouvelId(), nom, exercices }
    const estimation = dureeIA(seance, profil.duree, choix, rythme)
    if (estimation.refus) return { erreur: `${ici} · Environ ${estimation.estimee} min pour ${profil.duree} demandées. Réduis les séries, les durées ou les repos.` }
    programme.seances.push(seance)
  }
  return { programme }
}

/** Le seul cas où la création choisit aussi le programme actif est la toute première création. */
export function ajoutIA(d: Pick<Donnees, 'programme' | 'autres'>, p: Programme): Ecriture | null {
  const tous = d.programme ? [d.programme, ...d.autres] : d.autres
  if (tous.length >= LIMITES.programmes || tous.some((x) => x.id === p.id)) return null
  return tous.length ? { autres: [...d.autres, p] } : { programme: p }
}
