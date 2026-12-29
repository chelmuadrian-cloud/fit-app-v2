/**
 * Les illustrations des exercices : deux planches (public/dessins-homme.webp, dessins-femme.webp) tirées de la 3D par
 * outils/dessins/dessiner.py. L'ordre est celui des planches : un nouveau dessin s'ajoute à la fin, puis on relance l'outil.
 */
import { mouvement } from './scene3d'

export const DESSINS = [
  'sqb', 'press', 'goblet', 'sqh', 'sqc', 'fente', 'step', 'fentec', 'sdt', 'sdtr', 'hip', 'swing',
  'pont', 'mollets', 'dc', 'dch', 'incl', 'pompe4', 'mil', 'mile', 'pike', 'row', 'tirh', 'rowh',
  'rowe', 'sup', 'tirv', 'trac', 'lat', 'curl', 'curle', 'tri', 'dips', 'gain4', 'jambes', 'run',
  'velo', 'corde', 'ski', 'spush', 'spull', 'burpee', 'rameur', 'farm', 'fentesac', 'wall', 'marche', 'tapis',
  'elliptique', 'escalier', 'dipb', 'ecinc', 'ecp', 'cinc', 'cpup', 'marteau', 'latp', 'latm', 'oisp', 'oish', 'facep', 'tritete', 'triinv', 'pullov', 'tirvs', 'lombe', 'shrb', 'shrh', 'bulg', 'legext', 'legcurl', 'molm', 'molass', 'curlinv', 'pflex', 'pext', 'crunch',
]
const COLONNES = 10
const LIGNES = Math.ceil(DESSINS.length / COLONNES)

/** La place du dessin sur la planche, ou null pour un exercice créé par la personne. */
export function placeDessin(exercice: string): { backgroundSize: string; backgroundPosition: string } | null {
  const i = DESSINS.indexOf(mouvement(exercice) ?? '')
  if (i < 0) return null
  return {
    backgroundSize: `${COLONNES * 100}% ${LIGNES * 100}%`,
    backgroundPosition: `${((i % COLONNES) / (COLONNES - 1)) * 100}% ${(Math.floor(i / COLONNES) / (LIGNES - 1)) * 100}%`,
  }
}
