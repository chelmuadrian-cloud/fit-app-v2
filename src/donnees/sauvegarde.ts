import { MARQUE } from '../identite'
import { lireDonnees, type Donnees } from './base'

/** 1 : profil. 2 : programme et exercices ajoutés. 3 : séances faites. 4 : achats et habits. 5 : buts atteints. 6 : semaine type et cardio. 7 : plusieurs programmes, objectifs et pesées. 8 : programme Hyrox. 9 : courses complètes. 10 : poids choisi, âge et taille. 11 : gênes. 12 : difficulté d'une série, note d'un exercice, objectifs sans limite. 13 : poids par série, échauffement, saut de poids, par jambe ou par bras. 14 : « Mon sport ». 15 : la nouvelle boutique. 16 : 18 sports de plus. 17 : supersets, un ou deux haltères. 18 : avant-bras, et la partie d'un muscle pour un exercice créé. 19 : 27 exercices de plus. 20 à 22 : muscles, dates du programme, drop set. 23 : un sport prévu une fois, ou enlevé une seule semaine. 24 : un exercice de l'app avec un autre nom. 25 : un exercice qui revient dans la même séance. 26 : répétitions par série. 27 : favoris et exercices écartés. */
export const FORMAT = 27
/** Les sauvegardes qu'on sait lire, et jusqu'à quel format : celles d'ici, et celles de fit-app (version 1), qui a sa propre suite de numéros. Depuis sa version 0.18, ses supersets et « 2 × » sont dans son format 10. */
const CONNUES: Record<string, number> = { [MARQUE]: FORMAT, 'fit-app': 10 }
export type Sauvegarde = { app: typeof MARQUE; format: number; creeLe: string } & Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo'>

export const creerSauvegarde = (d: Omit<Donnees, 'encours' | 'preferences' | 'bilan' | 'photo'>, maintenant = new Date()): Sauvegarde => ({
  app: MARQUE, format: FORMAT, creeLe: maintenant.toISOString(), profil: d.profil, programme: d.programme, autres: d.autres, pesees: d.pesees, perso: d.perso, historique: d.historique, boutique: d.boutique, buts: d.buts, genes: d.genes, sport: d.sport,
})

export function nomFichier(d: Date): string {
  const n = (x: number) => String(x).padStart(2, '0')
  return `${MARQUE}-sauvegarde-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.json`
}

/** Relit un fichier de sauvegarde, même ancien. Rien n'est modifié ici : l'app montre d'abord le contenu. */
export function lireSauvegarde(texte: string): { sauvegarde: Sauvegarde } | { erreur: string } {
  let x: Record<string, unknown>
  try {
    x = JSON.parse(texte)
  } catch {
    return { erreur: 'Ce fichier n’est pas une sauvegarde de Fit App.' }
  }
  if (!x || typeof x !== 'object' || typeof x.app !== 'string' || !Object.hasOwn(CONNUES, x.app) || typeof x.format !== 'number') {
    return { erreur: 'Ce fichier n’est pas une sauvegarde de Fit App.' }
  }
  if (x.format > CONNUES[x.app]) return { erreur: 'Cette sauvegarde vient d’une version plus récente. Mets d’abord l’app à jour.' }
  const d = lireDonnees(x)
  if (!d?.profil || typeof x.creeLe !== 'string' || Number.isNaN(Date.parse(x.creeLe))) {
    return { erreur: 'Cette sauvegarde est abîmée. Tes données actuelles n’ont pas changé.' }
  }
  return { sauvegarde: { app: MARQUE, format: FORMAT, creeLe: x.creeLe, ...d } }
}
