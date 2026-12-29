/**
 * L'ancienne app (0.19) a un programme d'essai avec 19 exercices ajoutés comme si la personne les avait créés, sans dessin ni 3D.
 * Ici, ils existent vraiment : à chaque lecture, ils prennent la place du vrai exercice, dans les programmes, les séances faites et
 * la séance ouverte. Rien d'autre ne change : séries, poids, dates et notes restent, donc les courbes et les records aussi.
 * Seulement ceux-là : un exercice que la personne a créé elle-même ne se transforme jamais. Ne jamais enlever une ligne.
 */
export const PRETS: Record<string, string> = {
  'perso-pret-curl-incline': 'curl-incline', 'perso-pret-dips': 'dips', 'perso-pret-curl-pupitre': 'curl-pupitre', 'perso-pret-elevations-poulie': 'elevations-poulie',
  'perso-pret-ecartes-inclines': 'ecartes-inclines', 'perso-pret-curl-marteau': 'curl-marteau', 'perso-pret-triceps-tete': 'triceps-tete', 'perso-pret-triceps-inverse': 'triceps-inverse',
  'perso-pret-pull-over': 'pull-over-poulie', 'perso-pret-tirage-serre': 'tirage-serre', 'perso-pret-lombaires': 'extension-lombaire', 'perso-pret-leg-curl': 'leg-curl',
  'perso-pret-oiseau-poulie': 'oiseau-poulie', 'perso-pret-squat-bulgare': 'squat-bulgare', 'perso-pret-shrug': 'shrugs-barre', 'perso-pret-mollets-machine': 'mollets-machine', 'perso-pret-leg-extension': 'leg-extension',
  // rangés dans « Biceps » là-bas, faute de mieux ; ici, dans « Avant-bras »
  'perso-pret-poignets-extension': 'poignets-extension', 'perso-pret-poignets-flexion': 'poignets-flexion',
}
export const estPret = (id: string) => Object.hasOwn(PRETS, id)
export const leVrai = <T>(id: T): T | string => (typeof id === 'string' && estPret(id) ? PRETS[id] : id)
