/** L'avis est gardé d'abord, puis part une seule fois, et jamais sous un autre compte. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { demarrer, ORIGINE, vider } from '../../serveur/local'
import serveur, { type Env } from '../../serveur/src/comptes'
import { creerSauvegarde } from '../donnees/sauvegarde'
import { charger, lireCle } from '../donnees/base'
import { nouveauCode } from './codes'

vi.stubEnv('VITE_SERVEUR', 'https://serveur.example')
vi.stubGlobal('__VERSION__', '2.23.0')
const C = await import('./client'), A = await import('./mes-avis')
const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>
/** null, tout passe. aller : rien n'arrive. retour : le serveur a fait, la réponse se perd. */
let panne: null | 'aller' | 'retour' = null
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => {
  await vider(env)
  globalThis.indexedDB = new IDBFactory()
  panne = null
  vi.stubGlobal('fetch', async (url: string, x: RequestInit) => {
    const { signal: _, cache: __, credentials: ___, referrerPolicy: ____, ...reste } = x
    if (panne === 'aller') throw new TypeError('coupé')
    const r = await serveur.fetch(new Request(url, { ...reste, headers: { ...(x.headers as object), Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.7' } }), env)
    if (panne === 'retour') throw new TypeError('coupé')
    return r
  })
})
afterEach(() => vi.restoreAllMocks())
const surServeur = async () => (await env.BASE.prepare('SELECT texte, compte FROM avis ORDER BY recu_le, texte').all<{ texte: string; compte: string }>()).results
const attente = async () => ((await lireCle('avis-attente')) as unknown[] | undefined)?.length ?? 0

it('avec du réseau, il part tout de suite', async () => {
  await C.inscrire(ADMIN)
  expect(await A.donnerAvis('idee', 'Bonjour')).toBeNull()
  expect((await surServeur()).map((x) => x.texte)).toEqual(['Bonjour'])
  expect(await attente()).toBe(0)
})
it('sans réseau, il est gardé et part au retour, une seule fois', async () => {
  await C.inscrire(ADMIN)
  panne = 'aller'
  expect(await A.donnerAvis('probleme', 'un')).toBe('reseau')
  expect(await A.donnerAvis('probleme', 'deux')).toBe('reseau')
  expect([await attente(), (await surServeur()).length]).toEqual([2, 0])
  // arrivé, mais la réponse s'est perdue : il repart sans se doubler
  panne = 'retour'
  await A.envoyerEnAttente()
  expect([await attente(), (await surServeur()).length]).toEqual([2, 1])
  panne = null
  await Promise.all([A.envoyerEnAttente(), A.envoyerEnAttente()])
  expect((await surServeur()).map((x) => x.texte).sort()).toEqual(['deux', 'un'])
  expect(await attente()).toBe(0)
})
it('ne part jamais sous un autre compte, ni dans une sauvegarde', async () => {
  await C.inscrire(ADMIN)
  const moi = (await C.lireConnexion())!.compte.id, code = nouveauCode('invitation')
  await C.accepter(moi)
  await C.inviterAmi('Léa', code, moi)
  panne = 'aller'
  await A.donnerAvis('autre', 'à moi')
  expect(JSON.stringify(creerSauvegarde(await charger()))).not.toContain('à moi')
  panne = null
  await C.oublier()
  await C.inscrire(code)
  await A.envoyerEnAttente()
  expect([await attente(), (await surServeur()).length]).toEqual([1, 0])
  expect(await A.donnerAvis('autre', 'de Léa')).toBeNull()
  expect((await surServeur()).map((x) => x.texte)).toEqual(['de Léa'])
  // compte supprimé : son avis en attente s'en va aussi
  await A.oublierAvis(moi)
  expect(await attente()).toBe(0)
})
it('au-delà de cinq par jour, il attend sans se perdre', async () => {
  await C.inscrire(ADMIN)
  for (let i = 0; i < 5; i++) expect(await A.donnerAvis('idee', `avis ${i}`)).toBeNull()
  expect(await A.donnerAvis('idee', 'le sixième')).toBe('trop-d-avis')
  await env.BASE.prepare('UPDATE avis SET recu_le = recu_le - 86400001').run()
  await A.envoyerEnAttente()
  expect([await attente(), (await surServeur()).length]).toEqual([0, 6])
})
