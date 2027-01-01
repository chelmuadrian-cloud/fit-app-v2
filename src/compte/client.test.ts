/** L'app et le vrai serveur ensemble : le réseau coupe au pire moment, rien ne se perd. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { demarrer, ORIGINE, vider } from '../../serveur/local'
import serveur, { type Env } from '../../serveur/src/comptes'
import { charger, ecrireCle, enregistrer, lireCle, toutEffacer, VIDE } from '../donnees/base'
import { creerSauvegarde, lireSauvegarde } from '../donnees/sauvegarde'
import { ecrireCode, lireCode, nouveauCode } from './codes'
import type { Connexion } from './client'

vi.stubEnv('VITE_SERVEUR', 'https://serveur.example')
const C = await import('./client')
const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>
/** ce que fait le réseau : null, tout passe. aller : rien n'arrive. retour : le serveur a fait, la réponse se perd. */
let panne: null | 'aller' | 'retour' = null
let demandes: string[] = []

beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory()
  await vider(env)
  panne = null
  demandes = []
  vi.stubGlobal('fetch', async (url: string, x: RequestInit) => {
    demandes.push(`${x.method} ${new URL(url).pathname}`)
    if (panne === 'aller') throw new TypeError('coupé')
    const { signal: _, cache: __, credentials: ___, referrerPolicy: ____, ...reste } = x
    const r = await serveur.fetch(new Request(url, { ...reste, headers: { ...(x.headers as object), Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.1' } }), env)
    if (panne === 'retour') throw new TypeError('coupé')
    return r
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks() })
const connexion = async () => (await lireCle('compte')) as Connexion | undefined
const raisonDe = (p: Promise<unknown>) => p.then(() => 'ok', C.raison)
const comptes = async () => (await env.BASE.prepare('SELECT COUNT(*) AS n FROM comptes').first<{ n: number }>())!.n

describe('les codes', () => {
  it('se relisent comme on les tape', () => {
    for (const g of ['invitation', 'secours'] as const) {
      const c = nouveauCode(g)
      expect(lireCode(ecrireCode(c).toLowerCase(), g)).toBe(c)
      expect(lireCode(` ${ecrireCode(c).replace(/-/g, ' ')}\n`, g)).toBe(c)
    }
    expect(lireCode('oil0-1111-2222-3333', 'invitation')).toBe('0110111122223333')
    for (const faux of ['', 'ABCD', 'UUUU-UUUU-UUUU-UUUU', 'ABCD-EFGH-JKMN-PQRST', 5, null]) expect(lireCode(faux, 'invitation')).toBeNull()
  })
  it('sont tous différents et utilisent tous les signes', () => {
    const l = Array.from({ length: 500 }, () => nouveauCode('secours'))
    expect(new Set(l).size).toBe(500)
    expect(new Set(l.join('')).size).toBe(32)
  })
})

describe('entrer', () => {
  it('crée le compte, garde le code de secours jusqu’à ce qu’il soit noté', async () => {
    await C.inscrire(ADMIN)
    const c = (await connexion())!
    expect(c.compte).toMatchObject({ surnom: 'Moi', admin: true })
    expect(lireCode(c.aNoter, 'secours')).toBe(c.aNoter)
    await C.codeNote()
    expect(await connexion()).not.toHaveProperty('aNoter', expect.anything())
    expect(await lireCle('compte-attente')).toBeUndefined()
    // un autre téléphone, avec ce code
    globalThis.indexedDB = new IDBFactory()
    await C.connecter(c.aNoter!)
    expect((await connexion())!.compte).toEqual(c.compte)
  })
  it('si la réponse se perd, la même invitation retrouve le compte déjà créé', async () => {
    panne = 'retour'
    expect(await raisonDe(C.inscrire(ADMIN))).toBe('reseau')
    expect(await comptes()).toBe(1)
    expect(await connexion()).toBeUndefined()
    panne = null
    await C.inscrire(ADMIN)
    expect(await comptes()).toBe(1)
    const c = (await connexion())!
    globalThis.indexedDB = new IDBFactory()
    await C.connecter(c.aNoter!)
  })
  it('dit ce qui ne va pas', async () => {
    expect(await raisonDe(C.connecter(nouveauCode('secours')))).toBe('code-inconnu')
    for (let i = 0; i < 9; i++) await raisonDe(C.connecter(nouveauCode('secours')))
    expect(await raisonDe(C.connecter(nouveauCode('secours')))).toBe('trop-d-essais')
    panne = 'aller'
    expect(await raisonDe(C.connecter(nouveauCode('secours')))).toBe('reseau')
    for (const r of ['reseau', 'code-inconnu', 'trop-d-essais', 'deconnecte', 'acces-expire', 'panne'] as const) expect(C.MESSAGES[r]).toMatch(/\.$/)
  })
})

describe('rester connecté', () => {
  const vieillir = async (x: Partial<Connexion>) => ecrireCle('compte', { ...(await connexion())!, ...x })
  it('SEC-01 : un autre compte prend la place pendant le renouvellement préventif', async () => {
    await C.inscrire(ADMIN)
    const avant = (await connexion())!
    await vieillir({ fin: 0 })
    demandes = []
    // Simule une autre fenêtre qui a terminé sa connexion avant la prise du verrou.
    vi.stubGlobal('navigator', { locks: { request: async (_nom: string, faire: () => Promise<unknown>) => {
      await vieillir({ compte: { ...avant.compte, id: 'autre' }, renouvellement: 'autre' })
      return faire()
    } } })
    expect(await raisonDe(C.cacherVitrine(avant.compte.id))).toBe('autre-compte')
    expect(demandes).toEqual([])
  })
  it('renouvelle seul un accès expiré, même si une réponse s’est perdue', async () => {
    await C.inscrire(ADMIN)
    const avant = (await connexion())!
    await vieillir({ fin: 0 })
    panne = 'retour'
    expect(await raisonDe(C.exporterCompte())).toBe('reseau')
    expect((await connexion())!.renouvellement).toBe(avant.renouvellement)
    panne = null
    expect(await C.exporterCompte()).toMatchObject({ compte: { surnom: 'Moi' } })
    expect((await connexion())!.renouvellement).not.toBe(avant.renouvellement)
  })
  it('plusieurs demandes en même temps ne renouvellent qu’une fois', async () => {
    await C.inscrire(ADMIN)
    await vieillir({ fin: 0 })
    demandes = []
    await Promise.all([C.exporterCompte(), C.lireAmis(), C.exporterCompte()])
    expect(demandes.filter((x) => x.endsWith('/renouveler'))).toHaveLength(1)
  })
  it('à l’ouverture : une fois par jour au plus, et rien du tout sans compte ou sans réseau', async () => {
    await C.entretenir()
    expect(demandes).toEqual([])
    await C.inscrire(ADMIN)
    demandes = []
    await C.entretenir()
    expect(demandes).toEqual([])
    await vieillir({ vuLe: Date.now() - 90_000_000 })
    panne = 'aller'
    await C.entretenir()
    expect(await connexion()).toBeTruthy()
    panne = null
    await C.entretenir()
    expect(demandes).toEqual(['POST /v1/renouveler', 'POST /v1/renouveler'])
    expect(Date.now() - (await connexion())!.vuLe).toBeLessThan(5000)
  })
  it('déconnecté par le serveur : le téléphone l’oublie, les séances restent', async () => {
    const s = lireSauvegarde(readFileSync('src/donnees/anciennes/format-9.json', 'utf8'))
    if ('erreur' in s) throw new Error(s.erreur)
    await enregistrer({ profil: s.sauvegarde.profil, perso: s.sauvegarde.perso, programme: s.sauvegarde.programme, seances: s.sauvegarde.historique })
    await C.inscrire(ADMIN)
    const avant = await charger()
    await env.BASE.prepare('DELETE FROM appareils').run()
    expect(await raisonDe(C.exporterCompte())).toBe('deconnecte')
    expect(await connexion()).toBeUndefined()
    // on le dit à la personne, jusqu'à ce qu'elle revienne
    expect(await lireCle('compte-coupe')).toBe(true)
    expect(await charger()).toEqual(avant)
    expect(avant.historique).toHaveLength(8)
  })
})

describe('changer de code et partir', () => {
  it('un nouveau code dont la réponse s’est perdue repart à l’identique, puis s’affiche', async () => {
    await C.inscrire(ADMIN)
    await C.codeNote()
    panne = 'retour'
    expect(await raisonDe(C.nouveauSecours())).toBe('reseau')
    const envoye = (await connexion())!.aEnvoyer!
    expect((await connexion())!.aNoter).toBeUndefined()
    panne = null
    await C.entretenir()
    expect(await connexion()).toMatchObject({ aNoter: envoye })
    globalThis.indexedDB = new IDBFactory()
    await C.connecter(envoye)
  })
  it('SEC-03 — une réponse perdue ou une déconnexion ne confirme pas une suppression', async () => {
    await C.inscrire(ADMIN)
    const id = (await connexion())!.compte.id
    panne = 'aller'
    expect(await raisonDe(C.supprimerCompte(id))).toBe('suppression-incertaine')
    expect(await comptes()).toBe(1)
    expect(await connexion()).toBeTruthy()
    panne = 'retour'
    expect(await raisonDe(C.supprimerCompte(id))).toBe('suppression-incertaine')
    panne = null
    expect(await raisonDe(C.supprimerCompte(id))).toBe('deconnecte')
    expect([await comptes(), await connexion()]).toEqual([0, undefined])
  })
  it('SEC-03 — refuse un accusé vide ou portant le nom d’un autre compte', async () => {
    await C.inscrire(ADMIN)
    const avant = (await connexion())!
    for (const retour of [{}, { supprime: 'autre' }]) {
      vi.stubGlobal('fetch', async () => Response.json(retour))
      expect(await raisonDe(C.supprimerCompte(avant.compte.id))).toBe('suppression-incertaine')
      expect(await connexion()).toEqual(avant)
    }
  })
  it('SEC-03 — une autre connexion durant le renouvellement ou la réponse reste intacte', async () => {
    await C.inscrire(ADMIN)
    const a = (await connexion())!, b = { ...a, compte: { ...a.compte, id: 'autre' }, renouvellement: 'nouveau' }
    const requete = globalThis.fetch
    expect(await raisonDe(C.supprimerCompte(b.compte.id))).toBe('autre-compte')
    for (const renouveler of [true, false]) {
      await ecrireCle('compte', renouveler ? { ...a, fin: 0 } : a)
      demandes = []
      vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
        const r = await requete(...args)
        await ecrireCle('compte', b)
        return r
      })
      expect(await raisonDe(C.supprimerCompte(a.compte.id))).toBe('autre-compte')
      expect(await connexion()).toEqual(b)
      expect(demandes).toEqual([renouveler ? 'POST /v1/renouveler' : 'DELETE /v1/compte'])
    }
  })
  it('« Tout effacer » oublie aussi la connexion, même sans réseau, et prévient le serveur', async () => {
    await C.inscrire(ADMIN)
    await C.oublier(toutEffacer)
    expect(await charger()).toEqual(VIDE)
    expect(await connexion()).toBeUndefined()
    expect(await lireCle('compte-coupe')).toBeUndefined()
    await vi.waitFor(async () => expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM appareils').first<{ n: number }>())!.n).toBe(0))
    expect(await comptes()).toBe(1)
  })
  it('« Tout effacer » qui échoue ne déconnecte pas', async () => {
    await C.inscrire(ADMIN)
    await expect(C.oublier(async () => { throw new Error('plein') })).rejects.toThrow('plein')
    expect(await connexion()).toBeTruthy()
  })
  it('la sauvegarde ne contient rien du compte', async () => {
    await C.inscrire(ADMIN)
    const c = (await connexion())!
    const texte = JSON.stringify(creerSauvegarde(await charger()))
    for (const x of [c.jeton, c.renouvellement, c.aNoter!, c.compte.id]) expect(texte).not.toContain(x)
  })
})
