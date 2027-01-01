import { classeur, csv, EXCEL } from '../excel'
import type { Resultat, Travail } from './fichiers'
import { fichierJson, lireFichier } from './sauvegarde'
import { enUnTableau, nomTableau, tableaux } from './tableaux'

async function calculer(t: Travail): Promise<Resultat> {
  if (t.type === 'lire') return lireFichier(t.fichier)
  if (t.type === 'json') return { fichier: await fichierJson(t.sauvegarde) }
  const { date, source } = t
  const contenu = t.type === 'csv' ? csv(enUnTableau(source)) : await classeur(tableaux(source, date.getTime()), date)
  return { fichier: new File([contenu], nomTableau(date, t.type), { type: t.type === 'csv' ? 'text/csv' : EXCEL }) }
}

self.onmessage = async (e: MessageEvent<Travail>) => {
  try { self.postMessage(await calculer(e.data)) }
  catch (err) {
    const erreur = e.data.type === 'json' && err instanceof Error && err.message.includes('64 Mo')
      ? err.message : 'Impossible de préparer le fichier. Tes données restent sur ce téléphone.'
    self.postMessage({ erreur })
  }
}
