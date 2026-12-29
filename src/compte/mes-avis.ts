/**
 * Mes avis en attente d'envoi. Le téléphone garde d'abord, puis envoie : sans réseau, l'avis part plus tard, une seule fois.
 * Chacun est lié au compte qui l'a écrit : il ne part jamais sous un autre nom.
 */
import { ecrireCle, lireCle } from '../donnees/base'
import type { Avis, GenreAvis } from './avis'
import * as C from './client'

const CLE = 'avis-attente'
type EnAttente = Avis & { compte: string }
let suite: Promise<unknown> = Promise.resolve()
const seul = <T>(faire: () => Promise<T>): Promise<T> => { const r = suite.then(faire); suite = r.catch(() => {}); return r }
const lire = async (): Promise<EnAttente[]> => { const l = await lireCle(CLE); return Array.isArray(l) ? l : [] }
const garder = (l: EnAttente[]) => ecrireCle(CLE, l.length ? l : null)

/** Envoie ce qui attend pour ce compte, du plus ancien au plus récent. Rend la raison qui a arrêté, ou null si tout est parti. */
async function vider(): Promise<C.Raison | null> {
  const c = await C.lireConnexion()
  if (!c) return 'deconnecte'
  for (const { compte, ...avis } of (await lire()).filter((a) => a.compte === c.compte.id)) {
    try {
      await C.envoyerAvis(compte, avis)
    } catch (e) {
      const r = C.raison(e)
      // refusé pour de bon : le garder bloquerait les suivants
      if (r !== 'invalide') return r
    }
    await garder((await lire()).filter((a) => a.id !== avis.id))
  }
  return null
}

/** À l'ouverture et au retour du réseau, sans rien dire. */
export const envoyerEnAttente = (): Promise<void> => seul(async () => { if (C.SERVEUR && (await lire()).length) await vider() }).catch(() => {})

/** Rend null si l'avis est parti, sinon pourquoi il attend. */
export const donnerAvis = (genre: GenreAvis, texte: string, t = Date.now()): Promise<C.Raison | null> => seul(async () => {
  const c = await C.lireConnexion()
  if (!c) throw new C.Echec('deconnecte')
  const id = crypto.randomUUID()
  await garder([...await lire(), { id, genre, texte, version: __VERSION__, le: t, compte: c.compte.id }])
  const r = await vider()
  return (await lire()).some((a) => a.id === id) ? r ?? 'panne' : null
})
/** Avec le compte : ses avis en attente n'ont plus de destinataire. */
export const oublierAvis = (compte: string) => seul(async () => garder((await lire()).filter((a) => a.compte !== compte)))
