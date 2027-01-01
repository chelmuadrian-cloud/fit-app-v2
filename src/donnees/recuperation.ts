import { canon, cleSeance, LISTES } from '../synchro/fiches'
import { accesTiroirs, prefixeEcartees as prefixe } from './acces-tiroirs'
import { attendre, avec, CLE_PROPRIETAIRE, CLE_RETOUR, enFile, lireDonnees, lireSeanceLocale, proprietaireDe, type Donnees } from './base'
import { creerSauvegarde } from './sauvegarde'
import type { SeanceFaite } from './seance'

type Brute = { id: IDBValidKey }
const plage = (id?: string) => IDBKeyRange.bound(prefixe(id), prefixe(id) + '\uffff')

/** Une seconde lecture indépendante, sans écriture et sans démarrer la synchronisation.
 * N'énumérer ni le compte, ni les clés de connexion, ni les autres tiroirs. */
export async function lireSecours() {
  const { qui, brutes, reglages } = await avec('readonly', async (r, s) => ({
    qui: (await attendre(r.get(CLE_PROPRIETAIRE)))?.id as string | undefined,
    brutes: await attendre(s.getAll()) as Brute[],
    reglages: Object.fromEntries(await Promise.all([...LISTES, 'genes'].map(async (k) => [k, await attendre(r.get(k))]))),
  }))
  const saines: SeanceFaite[] = [], illisibles: Brute[] = []
  for (const x of brutes) {
    const f = lireSeanceLocale(x as SeanceFaite)
    if (f) saines.push(f)
    else illisibles.push(x)
  }
  const d = lireDonnees({ ...reglages, historique: saines })
  return { qui, brutes, saines, illisibles, copie: d?.profil ? creerSauvegarde(d) : null }
}

export type Secours = Awaited<ReturnType<typeof lireSecours>>

/** Après confirmation uniquement. Garder l'original intégral avant tout retrait.
 * Retirer le marquage évite d'envoyer la fiche abîmée ou une suppression au serveur. */
export function mettreDeCote(x: Secours): Promise<void> {
  return enFile(() => avec('readwrite', async (r, s, m) => {
    if ((await attendre(r.get(CLE_PROPRIETAIRE)))?.id !== x.qui) throw new Error('Compte modifié')
    for (const brute of x.illisibles) {
      const ici = await attendre(s.get(brute.id))
      if (!ici || lireSeanceLocale(ici) || canon(ici) !== canon(brute)) throw new Error('Fiche modifiée')
      const cle = typeof brute.id === 'string' ? cleSeance(brute.id) : null
      const marque = cle && await attendre(m.get(cle))
      await attendre(r.add({ seance: ici, marque }, prefixe(x.qui) + crypto.randomUUID()))
      if (cle) await attendre(m.delete(cle))
      await attendre(s.delete(brute.id))
    }
  }))
}

/** L'ouverture du panneau n'a besoin que des clés, sans charger les historiques. */
export const copiesDisponibles = (d: Donnees) => avec('readonly', async (r) => {
  const id = proprietaireDe(d)
  const qui = await attendre(r.get(CLE_PROPRIETAIRE))
  if (qui?.id !== id || accesTiroirs(await attendre(r.get('compte')), qui) !== (id ?? null)) return { retour: false, ecartees: false }
  return { retour: !!await attendre(r.getKey(CLE_RETOUR)), ecartees: !!await attendre(r.getKey(plage(id))) }
})

export const lireEcartees = (d: Donnees) => avec('readonly', async (r) => {
  const id = proprietaireDe(d)
  const qui = await attendre(r.get(CLE_PROPRIETAIRE))
  if (qui?.id !== id) throw new Error('Compte modifié')
  if (accesTiroirs(await attendre(r.get('compte')), qui) !== (id ?? null)) return []
  return (await attendre(r.getAll(plage(id)))).map((x) => x.seance as Brute)
})

/** Un fichier d'inspection distinct du format importable. Jamais de marque de synchro. */
export const fichierBrut = (seances: Brute[]) => new File([JSON.stringify({ seances })], 'fit-app-v2-seances-brutes.json', { type: 'application/json' })
