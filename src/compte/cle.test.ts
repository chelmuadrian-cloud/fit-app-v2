/** La clé d'accès vue de l'app, avec le vrai serveur et un téléphone fictif. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { demarrer, ORIGINE, vider } from '../../serveur/local'
import serveur, { type Env } from '../../serveur/src/comptes'
import { lireCle } from '../donnees/base'
import type { Connexion } from './client'
import { enBase64url, nouveauCode } from './codes'

vi.stubEnv('VITE_SERVEUR', 'https://serveur.example')
const C = await import('./client'), K = await import('./cle')
const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>, coupe = false, demandes: string[] = []
const sha = async (x: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest('SHA-256', x)), texte = (x: string) => new TextEncoder().encode(x)
const refus = (name: string) => Promise.reject(Object.assign(new Error(name), { name }))

/** Garde ses clés, refuse d'en faire deux pour le même compte, et signe comme un vrai. */
class Telephone {
  cles: { id: Uint8Array<ArrayBuffer>; qui: string; paire: CryptoKeyPair }[] = []
  panne = ''
  async create({ publicKey: p }: any) {
    if (this.panne) return refus(this.panne)
    if (this.cles.some((c) => p.excludeCredentials.some((x: any) => enBase64url(x.id) === enBase64url(c.id)))) return refus('InvalidStateError')
    const paire = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair, id = crypto.getRandomValues(new Uint8Array(16))
    this.cles.push({ id, qui: p.user.name, paire })
    const publique = await crypto.subtle.exportKey('spki', paire.publicKey)
    return { rawId: id.buffer, response: { getPublicKey: () => publique, getPublicKeyAlgorithm: () => -7 } }
  }
  async get({ publicKey: p }: any) {
    if (this.panne || !this.cles.length) return refus(this.panne || 'NotAllowedError')
    const c = this.cles.at(-1)!, client = texte(JSON.stringify({ type: 'webauthn.get', challenge: enBase64url(p.challenge), origin: ORIGINE }))
    const donnees = Uint8Array.from([...(await sha(texte(p.rpId))), 0x1d, 0, 0, 0, 0])
    const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, c.paire.privateKey, Uint8Array.from([...donnees, ...(await sha(client))])))
    const n = (x: Uint8Array) => { let i = 0; while (i < 31 && !x[i]) i++; const y = x.subarray(i); return y[0] & 0x80 ? [2, y.length + 1, 0, ...y] : [2, y.length, ...y] }, l = [...n(s.subarray(0, 32)), ...n(s.subarray(32))]
    return { rawId: c.id.buffer, response: { clientDataJSON: client.buffer, authenticatorData: donnees.buffer, signature: Uint8Array.from([0x30, l.length, ...l]).buffer } }
  }
}
let tel: Telephone
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory()
  await vider(env)
  tel = new Telephone(); coupe = false; demandes = []
  vi.stubGlobal('PublicKeyCredential', function () {})
  vi.stubGlobal('navigator', { credentials: tel })
  vi.stubGlobal('location', { hostname: 'fit.chelmu.ch', origin: ORIGINE })
  vi.stubGlobal('fetch', async (url: string, x: RequestInit) => {
    demandes.push(`${x.method} ${new URL(url).pathname}`)
    if (coupe) throw new TypeError('coupé')
    const { signal: _, cache: __, credentials: ___, referrerPolicy: ____, ...reste } = x
    return serveur.fetch(new Request(url, { ...reste, headers: { ...(x.headers as object), Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.1' } }), env)
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
const connexion = async () => (await lireCle('compte')) as Connexion | undefined
const raisonDe = (p: Promise<unknown>) => p.then(() => 'ok', C.raison)

describe('la clé d’accès', () => {
  it('se crée après l’inscription, puis ouvre le compte sur un autre téléphone', async () => {
    await C.inscrire(ADMIN, 'Zoé')
    const c = (await connexion())!
    expect(c.compte).toMatchObject({ surnom: 'Zoé', admin: true, cle: false })
    expect(c.aNoter).toHaveLength(24)
    await K.creerCle(c.compte, [])
    expect((await connexion())!.compte.cle).toBe(true)
    expect(tel.cles.map((x) => x.qui)).toEqual(['Zoé'])
    // le code de secours est toujours là, à garder quand on veut
    expect((await connexion())!.aNoter).toBe(c.aNoter)
    globalThis.indexedDB = new IDBFactory()
    await K.entrerAvecCle()
    expect((await connexion())!.compte).toMatchObject({ id: c.compte.id, surnom: 'Zoé', cle: true })
    expect((await connexion())!.aNoter).toBeUndefined()
  })
  it('pas deux au même endroit ; enlevée, elle n’ouvre plus rien', async () => {
    await C.inscrire(ADMIN, 'Zoé')
    const { compte } = (await connexion())!
    await K.creerCle(compte, [])
    const l = await C.lireCles(compte.id)
    expect(l.cles).toHaveLength(1)
    expect(await raisonDe(K.creerCle(compte, l.cles.map((x) => x.cle)))).toBe('cle-deja')
    await C.enleverCle(compte.id, l.cles[0].id)
    expect((await connexion())!.compte.cle).toBe(false)
    expect(await raisonDe(K.entrerAvecCle())).toBe('cle-inconnue')
  })
  it('refus, vieux téléphone, réseau coupé : un message, et rien ne change', async () => {
    expect(await raisonDe(K.entrerAvecCle())).toBe('cle-annulee')
    tel.panne = 'NotSupportedError'
    expect(await raisonDe(K.entrerAvecCle())).toBe('cle-impossible')
    expect(await connexion()).toBeUndefined()
    tel.panne = ''
    await C.inscrire(ADMIN)
    const avant = await connexion()
    vi.stubGlobal('PublicKeyCredential', undefined)
    expect(await raisonDe(K.creerCle(avant!.compte, []))).toBe('cle-impossible')
    expect(await connexion()).toEqual(avant)
    for (const r of ['cle-inconnue', 'defi-expire', 'trop-de-cles', 'cle-annulee', 'cle-deja', 'cle-impossible'] as const) expect(C.MESSAGES[r]).toMatch(/\.$/)
  })
  it('la question du serveur est demandée d’avance, une seule fois, et change à chaque essai', async () => {
    await C.inscrire(ADMIN); await K.creerCle((await connexion())!.compte, [])
    demandes = []
    const a = await K.preparer()
    expect(await K.preparer()).toBe(a)
    await K.entrerAvecCle()
    expect(demandes).toEqual(['POST /v1/connexion/defi', 'POST /v1/connexion/cle'])
    expect(await K.preparer()).not.toBe(a)
    coupe = true
    expect(await raisonDe(K.entrerAvecCle())).toBe('reseau')
    coupe = false
    await K.entrerAvecCle()
  })
  it('le code gardé s’oublie sur le téléphone, et le serveur en retient le jour', async () => {
    await C.inscrire(ADMIN)
    const { compte } = (await connexion())!
    expect((await C.lireCles(compte.id)).secours).toMatchObject({ noteLe: null })
    await C.codeNote()
    expect((await connexion())!.aNoter).toBeUndefined()
    await vi.waitFor(async () => expect((await C.lireCles(compte.id)).secours!.noteLe).toBeGreaterThan(0))
    // sans réseau, le code s'oublie quand même
    await C.nouveauSecours(); coupe = true; await C.codeNote()
    expect((await connexion())!.aNoter).toBeUndefined()
  })
})
