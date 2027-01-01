import type { Donnees } from './base'
import type { Sauvegarde } from './sauvegarde'

type Source = Pick<Donnees, 'historique' | 'programme' | 'autres' | 'perso'>
export type Travail =
  | { type: 'xlsx' | 'csv'; source: Source; date: Date }
  | { type: 'json'; sauvegarde: Sauvegarde }
  | { type: 'lire'; fichier: File }

export type Resultat = { fichier: File } | { sauvegarde: Sauvegarde } | { erreur: string }

/** Une demande explicite, un calcul. Fermer le panneau libère aussi le gros historique. */
export function preparer(travail: Travail, recevoir: (r: Resultat) => void) {
  let actif = true
  let ouvrier: Worker | undefined
  const terminer = (r: Resultat) => {
    ouvrier?.terminate()
    if (actif) recevoir(r)
    actif = false
  }
  const echec = () => terminer({ erreur: 'Le fichier n’a pas pu être préparé. Vérifie la place disponible puis réessaie.' })
  try {
    ouvrier = new Worker(new URL('./fichiers.worker.ts', import.meta.url), { type: 'module' })
    ouvrier.onmessage = (e: MessageEvent<Resultat>) => terminer(e.data)
    ouvrier.onerror = ouvrier.onmessageerror = echec
    ouvrier.postMessage(travail)
  } catch { echec() }
  return () => { actif = false; ouvrier?.terminate() }
}
