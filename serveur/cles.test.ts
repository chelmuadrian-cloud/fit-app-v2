/** Les clés d'accès : on n'entre qu'avec sa propre clé, une question à la fois, et personne ne touche à celles d'un autre. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { deBase64url, enBase64url, nouveauCode } from '../src/compte/codes'
import { demarrer, ORIGINE, vider } from './local'
import { CLES_MAX, DEFIS_MAX, enDeuxNombres } from './src/cles'
import serveur, { DUREES, ESSAIS_MAX, type Env } from './src/comptes'

const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>, temps = Date.parse('2027-01-04T08:00:00Z')
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => { vi.spyOn(Date, 'now').mockImplementation(() => temps); await vider(env) })
afterEach(() => { vi.restoreAllMocks() })

async function demander(methode: string, chemin: string, { corps, jeton, ip = '192.0.2.1' }: { corps?: object; jeton?: string; ip?: string } = {}): Promise<{ statut: number; x: any }> {
  const r = await serveur.fetch(new Request(`https://s.example${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps) }), headers: { Origin: ORIGINE, 'CF-Connecting-IP': ip, ...(corps && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }) } }), env)
  return { statut: r.status, x: await r.json() }
}
type Qui = { jeton: string; renouvellement: string; compte: { id: string; surnom: string; cle: boolean }; secours: string }
const entrer = async (invitation: string, plus: object = {}): Promise<Qui> => { const secours = nouveauCode('secours'); return { ...(await demander('POST', '/v1/inscription', { corps: { invitation, secours, accord: 3, ...plus } })).x, secours } }
const inviter = async (moi: Qui, surnom: string, plus: object = {}): Promise<Qui> => { const code = nouveauCode('invitation'); await demander('POST', '/v1/cercle/invitations', { jeton: moi.jeton, corps: { surnom, invitation: code } }); return entrer(code, plus) }

/* ---- Un téléphone fictif : il garde la clé privée et signe comme un vrai ---- */
const texte = (x: string) => new TextEncoder().encode(x)
const sha = async (x: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest('SHA-256', x))
const entier = (x: Uint8Array) => { let i = 0; while (i < x.length - 1 && x[i] === 0) i++; const y = x.subarray(i); return y[0] & 0x80 ? [0x02, y.length + 1, 0, ...y] : [0x02, y.length, ...y] }
const enDer = (s: Uint8Array) => { const l = [...entier(s.subarray(0, 32)), ...entier(s.subarray(32))]; return Uint8Array.from([0x30, l.length, ...l]) }
type Telephone = Awaited<ReturnType<typeof telephone>>
async function telephone(algo: -7 | -257 = -7) {
  const p = (await crypto.subtle.generateKey(algo === -7 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.from([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  return { algo, privee: p.privateKey, cle: enBase64url(crypto.getRandomValues(new Uint8Array(32))), publique: enBase64url(new Uint8Array(await crypto.subtle.exportKey('spki', p.publicKey))) }
}
const poser = (q: Qui, k: Telephone) => demander('POST', '/v1/cles', { jeton: q.jeton, corps: { cle: k.cle, publique: k.publique, algo: k.algo } })
const demanderDefi = async () => (await demander('POST', '/v1/connexion/defi', { corps: {} })).x.defi as string
type Triche = { origine?: string; adresse?: string; type?: string; drapeaux?: number; cle?: string; ailleurs?: boolean }
async function signer(k: Telephone, defi: string, x: Triche = {}) {
  const client = texte(JSON.stringify({ type: x.type ?? 'webauthn.get', challenge: defi, origin: x.origine ?? ORIGINE, crossOrigin: x.ailleurs ?? false }))
  const donnees = Uint8Array.from([...(await sha(texte(x.adresse ?? 'fit.chelmu.ch'))), x.drapeaux ?? 0x1d, 0, 0, 0, 0])
  const message = Uint8Array.from([...donnees, ...(await sha(client))])
  const s = new Uint8Array(await crypto.subtle.sign(k.algo === -7 ? { name: 'ECDSA', hash: 'SHA-256' } : 'RSASSA-PKCS1-v1_5', k.privee, message))
  return { cle: x.cle ?? k.cle, client: enBase64url(client), donnees: enBase64url(donnees), signature: enBase64url(k.algo === -7 ? enDer(s) : s) }
}
const connecter = async (k: Telephone, x: Triche = {}, ip?: string) => demander('POST', '/v1/connexion/cle', { corps: await signer(k, await demanderDefi(), x), ip })

describe('entrer avec sa clé', () => {
  it('ouvre son compte, et seulement le sien, avec les deux sortes de clés', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), a = await telephone(), b = await telephone(-257)
    expect(lea.compte.cle).toBe(false)
    expect((await poser(moi, a)).statut).toBe(200)
    expect((await poser(lea, b)).statut).toBe(200)
    for (let i = 0; i < 4; i++) expect((await connecter(a)).x.compte).toMatchObject({ id: moi.compte.id, admin: true, cle: true })
    const r = await connecter(b)
    expect(r).toMatchObject({ statut: 200, x: { compte: { id: lea.compte.id, surnom: 'Léa', admin: false, cle: true } } })
    expect((await demander('GET', '/v1/compte', { jeton: r.x.jeton })).x.compte.id).toBe(lea.compte.id)
    // le code de secours marche toujours
    expect((await demander('POST', '/v1/connexion', { corps: { secours: lea.secours } })).statut).toBe(200)
  })
  it('refuse une réponse déjà servie, trop vieille, ou à une question que le serveur n’a pas posée', async () => {
    const moi = await entrer(ADMIN), a = await telephone(); await poser(moi, a)
    const bonne = await signer(a, await demanderDefi())
    expect((await demander('POST', '/v1/connexion/cle', { corps: bonne })).statut).toBe(200)
    expect(await demander('POST', '/v1/connexion/cle', { corps: bonne })).toEqual({ statut: 403, x: { erreur: 'defi-expire' } })
    const deux = await signer(a, await demanderDefi())
    expect((await Promise.all([1, 2, 3].map(() => demander('POST', '/v1/connexion/cle', { corps: deux })))).filter((r) => r.statut === 200)).toHaveLength(1)
    const vieille = await signer(a, await demanderDefi()); temps += DUREES.defi
    expect((await demander('POST', '/v1/connexion/cle', { corps: vieille })).x.erreur).toBe('defi-expire')
    expect((await demander('POST', '/v1/connexion/cle', { corps: await signer(a, enBase64url(crypto.getRandomValues(new Uint8Array(32)))) })).x.erreur).toBe('defi-expire')
  })
  it('refuse une autre adresse, une personne non reconnue, une signature d’une autre clé', async () => {
    const moi = await entrer(ADMIN), a = await telephone(), voleur = await telephone(); await poser(moi, a)
    const compter = async () => (await env.BASE.prepare('SELECT COUNT(*) AS n FROM appareils').first<{ n: number }>())!.n
    const avant = await compter()
    for (const x of [{ origine: 'https://faux.example' }, { type: 'webauthn.create' }, { ailleurs: true }]) expect((await connecter(a, x)).statut, JSON.stringify(x)).toBe(400)
    for (const x of [{ adresse: 'faux.example' }, { drapeaux: 0x01 }, { drapeaux: 0x00 }]) expect((await connecter(a, x)).x.erreur, JSON.stringify(x)).toBe('cle-inconnue')
    // le nom de la clé d'un autre, signé avec la sienne ; puis une clé jamais vue
    expect((await connecter(voleur, { cle: a.cle })).x.erreur).toBe('cle-inconnue')
    expect((await connecter(voleur)).x.erreur).toBe('cle-inconnue')
    const s = await signer(a, await demanderDefi())
    expect((await demander('POST', '/v1/connexion/cle', { corps: { ...s, signature: enBase64url(new Uint8Array(70)) } })).x.erreur).toBe('cle-inconnue')
    for (const x of [{}, { ...s, client: 'pas du json' }, { ...s, client: enBase64url(texte('null')) }, { ...s, cle: 5 }, { ...s, donnees: '***' }, { ...s, signature: '' }]) expect((await demander('POST', '/v1/connexion/cle', { corps: x })).statut).toBe(400)
    expect(await compter()).toBe(avant)
  })
  it('dix échecs bloquent ce réseau, pas les autres, et une réussite ne compte pas', async () => {
    const moi = await entrer(ADMIN), a = await telephone(), voleur = await telephone(); await poser(moi, a)
    for (let i = 0; i < 12; i++) expect((await connecter(a, {}, '198.51.100.7')).statut).toBe(200)
    for (let i = 0; i < ESSAIS_MAX; i++) expect((await connecter(voleur, { cle: a.cle }, '203.0.113.9')).statut).toBe(403)
    expect(await connecter(a, {}, '203.0.113.9')).toEqual({ statut: 429, x: { erreur: 'trop-d-essais' } })
    expect((await connecter(a, {}, '198.51.100.7')).statut).toBe(200)
  })
  it('trop de questions en attente : on patiente, et le code de secours marche encore', async () => {
    const moi = await entrer(ADMIN)
    await env.BASE.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${DEFIS_MAX}) INSERT INTO defis (empreinte, fin) SELECT 'x' || i, ? FROM n`).bind(temps + 1000).run()
    expect((await demander('POST', '/v1/connexion/defi', { corps: {} })).statut).toBe(503)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: moi.secours } })).statut).toBe(200)
    temps += 1000
    expect((await demander('POST', '/v1/connexion/defi', { corps: {} })).statut).toBe(200)
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM defis').first<{ n: number }>())!.n).toBe(1)
    temps += DUREES.defi; await serveur.scheduled(null, env)
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM defis').first<{ n: number }>())!.n).toBe(0)
  })
  it('lit une signature dans tous ses formats, et refuse le reste', () => {
    for (const [r, s] of [[1, 1], [0x7f, 0x80], [0xff, 0xff]]) {
      const x = new Uint8Array(64); x[0] = r === 0xff ? 0xff : 0; x[31] = r; x[63] = s; x[32] = s === 0xff ? 0xff : 0
      expect(enDeuxNombres(enDer(x))).toEqual(x)
    }
    for (const faux of [[], [0x30], [0x30, 0], [0x31, 6, 2, 1, 1, 2, 1, 1], [0x30, 6, 2, 1, 1, 2, 9, 1], [0x30, 7, 2, 1, 1, 2, 1, 1, 0], [0x30, 4, 2, 0, 2, 0]]) expect(enDeuxNombres(Uint8Array.from(faux)), faux.join()).toBeNull()
    expect(deBase64url('a')).toBeNull()
    expect(deBase64url('é')).toBeNull()
    expect(enBase64url(deBase64url('-_8A')!)).toBe('-_8A')
  })
})

describe('ses clés', () => {
  it('chacun voit et enlève les siennes, jamais celles d’un autre', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), a = await telephone(), b = await telephone()
    await poser(moi, a); await poser(lea, b)
    const [k] = (await demander('GET', '/v1/cles', { jeton: moi.jeton })).x.cles
    expect(k).toEqual({ id: k.id, cle: a.cle, creeLe: temps, vueLe: temps })
    expect(JSON.stringify((await demander('GET', '/v1/cles', { jeton: lea.jeton })).x)).not.toContain(a.cle)
    expect(await demander('DELETE', `/v1/cles/${k.id}`, { jeton: lea.jeton })).toEqual({ statut: 200, x: { reste: 1 } })
    expect((await connecter(a)).statut).toBe(200)
    // prendre pour soi le nom de la clé d'un autre ne change ni sa clé, ni son compte
    expect((await demander('POST', '/v1/cles', { jeton: lea.jeton, corps: { cle: a.cle, publique: b.publique, algo: -7 } })).statut).toBe(409)
    expect((await connecter(a)).x.compte.id).toBe(moi.compte.id)
    expect(await demander('DELETE', `/v1/cles/${k.id}`, { jeton: moi.jeton })).toEqual({ statut: 200, x: { reste: 0 } })
    expect((await connecter(a)).x.erreur).toBe('cle-inconnue')
  })
  it('la même envoyée deux fois ne compte qu’une fois ; dix au plus ; rien de mal formé', async () => {
    const moi = await entrer(ADMIN), a = await telephone()
    for (let i = 0; i < 3; i++) expect((await poser(moi, a)).statut).toBe(200)
    for (let i = 1; i < CLES_MAX; i++) expect((await poser(moi, { ...a, cle: enBase64url(Uint8Array.from([i, 2, 3])) })).statut).toBe(200)
    expect(await poser(moi, { ...a, cle: 'AAAA' })).toEqual({ statut: 409, x: { erreur: 'trop-de-cles' } })
    expect((await poser(moi, a)).statut).toBe(200)
    for (const x of [{ cle: '' }, { cle: 5 }, { cle: 'x'.repeat(1500) }, { publique: 'AAAA' }, { publique: '' }, { algo: -8 }, { algo: '-7' }]) expect((await demander('POST', '/v1/cles', { jeton: moi.jeton, corps: { cle: a.cle, publique: a.publique, algo: a.algo, ...x } })).statut, JSON.stringify(x)).toBe(400)
  })
  it('partent avec le compte, et sont dans son export sans rien qui permette d’entrer', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), a = await telephone(); await poser(lea, a)
    const x = (await demander('GET', '/v1/compte', { jeton: lea.jeton })).x
    expect(x.cles).toEqual([{ creeLe: temps, dernierUsage: temps }])
    await demander('DELETE', '/v1/compte', { jeton: lea.jeton })
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM cles').first<{ n: number }>())!.n).toBe(0)
    expect((await connecter(a)).x.erreur).toBe('cle-inconnue')
  })
  it('la base ne garde ni question ni code en clair', async () => {
    const moi = await entrer(ADMIN), defi = await demanderDefi()
    const tout = JSON.stringify([(await env.BASE.prepare('SELECT * FROM defis').all()).results, (await env.BASE.prepare('SELECT * FROM acces').all()).results])
    expect(tout).not.toContain(defi)
    expect(tout).not.toContain(moi.secours)
  })
})

describe('le code de secours', () => {
  it('dit quand il a été créé, puis quand il a été gardé', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), cree = temps, lire = async (q: Qui) => (await demander('GET', '/v1/cles', { jeton: q.jeton })).x.secours
    expect(await lire(moi)).toEqual({ creeLe: cree, noteLe: null })
    temps += 1000
    await demander('POST', '/v1/compte/secours/note', { jeton: moi.jeton, corps: {} })
    expect(await lire(moi)).toEqual({ creeLe: cree, noteLe: temps })
    expect((await lire(lea)).noteLe).toBeNull()
    // un nouveau code repart de zéro
    await demander('POST', '/v1/compte/secours', { jeton: moi.jeton, corps: { secours: nouveauCode('secours') } })
    expect(await lire(moi)).toEqual({ creeLe: temps, noteLe: null })
  })
})

describe('le surnom à l’inscription', () => {
  it('est celui que la personne choisit ; sinon celui de l’invitation, comme avant', async () => {
    const moi = await entrer(ADMIN)
    expect((await inviter(moi, 'Léa', { surnom: '  Lili ' })).compte.surnom).toBe('Lili')
    expect((await inviter(moi, 'Sam')).compte.surnom).toBe('Sam')
    const code = nouveauCode('invitation'); await demander('POST', '/v1/cercle/invitations', { jeton: moi.jeton, corps: { surnom: 'Zoé', invitation: code } })
    for (const surnom of ['', ' ', 5, 'x'.repeat(31), null]) expect((await demander('POST', '/v1/inscription', { corps: { invitation: code, secours: nouveauCode('secours'), accord: 3, surnom } })).statut).toBe(400)
    // l'invitation n'est pas perdue
    expect((await entrer(code)).compte.surnom).toBe('Zoé')
  })
  it('sans invitation, pas de compte', async () => {
    for (const x of [{}, { invitation: '' }, { invitation: null }]) expect((await demander('POST', '/v1/inscription', { corps: { secours: nouveauCode('secours'), accord: 3, surnom: 'Moi', ...x } })).statut).toBe(400)
    expect((await demander('POST', '/v1/inscription', { corps: { invitation: nouveauCode('invitation'), secours: nouveauCode('secours'), accord: 3, surnom: 'Moi' } })).x.erreur).toBe('code-inconnu')
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM comptes').first<{ n: number }>())!.n).toBe(0)
  })
})
