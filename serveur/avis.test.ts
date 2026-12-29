/** Les avis : chacun envoie les siens, seul l'administrateur les lit. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AVIS_MAX, AVIS_PAR_JOUR, lireAvis, toutEnTexte, type AvisRecu } from '../src/compte/avis'
import { nouveauCode } from '../src/compte/codes'
import { demarrer, ORIGINE, vider } from './local'
import serveur, { ROUTES, type Env } from './src/comptes'

const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => { vi.useRealTimers(); await vider(env) })

async function demander(jeton: string | null, methode: string, chemin: string, corps?: object): Promise<{ statut: number; x: any }> {
  const r = await serveur.fetch(new Request(`https://s.example${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps) }), headers: { Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.8', ...(corps && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }) } }), env)
  return { statut: r.status, x: await r.json() }
}
type Qui = { jeton: string; id: string }
const entrer = async (invitation: string, accord = 3): Promise<Qui> => { const { x } = await demander(null, 'POST', '/v1/inscription', { invitation, secours: nouveauCode('secours'), accord }); return { jeton: x.jeton, id: x.compte.id } }
const inviter = async (moi: Qui, surnom: string): Promise<Qui> => { const code = nouveauCode('invitation'); await demander(moi.jeton, 'POST', '/v1/cercle/invitations', { surnom, invitation: code }); return entrer(code) }
const avis = (texte: string, x: object = {}) => ({ id: crypto.randomUUID(), genre: 'idee', texte, version: '2.23.0', le: Date.now(), ...x })
const envoyer = (q: Qui, a: object, compte = q.id) => demander(q.jeton, 'POST', '/v1/avis', { compte, avis: a })
const lire = async (q: Qui) => (await demander(q.jeton, 'GET', '/v1/avis')).x.avis as AvisRecu[]

describe('qui peut quoi', () => {
  it('chacun envoie, seul l’administrateur lit, marque et supprime', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), sam = await inviter(moi, 'Sam')
    const a = avis('Un minuteur plus gros')
    expect((await envoyer(lea, a)).statut).toBe(200)
    const [vu] = await lire(moi)
    expect(vu).toEqual({ id: a.id, genre: 'idee', texte: a.texte, version: '2.23.0', le: a.le, surnom: 'Léa', lu: false, traite: false })
    // ni Léa, ni Sam, ni un inconnu : rien à lire, rien à changer
    const interdits: [string, string, object?][] = [['GET', '/v1/avis'], ['GET', '/v1/avis/nouveaux'], ['POST', '/v1/avis/lus', { ids: [a.id] }], ['POST', `/v1/avis/${a.id}`, { traite: true }], ['DELETE', `/v1/avis/${a.id}`]]
    for (const [m, c, corps] of interdits) {
      for (const q of [lea, sam]) { const r = await demander(q.jeton, m, c, corps); expect(r, `${m} ${c}`).toEqual({ statut: 403, x: { erreur: 'interdit' } }) }
      expect((await demander(null, m, c, corps)).statut, `${m} ${c}`).toBe(401)
    }
    expect(await lire(moi)).toEqual([vu])
    // une nouvelle route sur les avis doit rester à l'administrateur
    expect(ROUTES.filter((r) => r.chemin.startsWith('/v1/avis') && r.qui !== 'admin').map((r) => `${r.methode} ${r.chemin}`)).toEqual(['POST /v1/avis'])
  })
  it('sans compte, ou au nom d’un autre, rien ne s’écrit', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa')
    expect((await demander(null, 'POST', '/v1/avis', { compte: lea.id, avis: avis('x') })).statut).toBe(401)
    expect(await envoyer(lea, avis('x'), moi.id)).toEqual({ statut: 409, x: { erreur: 'autre-compte' } })
    expect(await lire(moi)).toEqual([])
  })
  it('compte les nouveaux, les marque lus, puis traités', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), a = avis('un'), b = avis('deux')
    await envoyer(lea, a); await envoyer(lea, b)
    const nouveaux = async () => (await demander(moi.jeton, 'GET', '/v1/avis/nouveaux')).x.nouveaux
    expect(await nouveaux()).toBe(2)
    await demander(moi.jeton, 'POST', '/v1/avis/lus', { ids: [a.id] })
    expect(await nouveaux()).toBe(1)
    expect((await demander(moi.jeton, 'POST', `/v1/avis/${b.id}`, { traite: true })).x).toEqual({ traite: true })
    expect((await lire(moi)).map((x) => [x.texte, x.lu, x.traite]).sort()).toEqual([['deux', true, true], ['un', true, false]])
    expect((await demander(moi.jeton, 'POST', `/v1/avis/${b.id}`, { traite: 'oui' })).statut).toBe(400)
    await demander(moi.jeton, 'DELETE', `/v1/avis/${b.id}`)
    expect((await lire(moi)).map((x) => x.texte)).toEqual(['un'])
  })
})

describe('un avis', () => {
  it('renvoyé après une coupure, n’arrive qu’une fois', async () => {
    const moi = await entrer(ADMIN), a = avis('une fois')
    for (let i = 0; i < 4; i++) expect((await envoyer(moi, a)).statut).toBe(200)
    expect(await lire(moi)).toHaveLength(1)
  })
  it('cinq par personne et par jour, même envoyés en même temps', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), l = Array.from({ length: 9 }, (_, i) => avis(`avis ${i}`))
    const r = await Promise.all(l.map((a) => envoyer(lea, a)))
    expect(r.filter((x) => x.statut === 200)).toHaveLength(AVIS_PAR_JOUR)
    expect(r.find((x) => x.statut !== 200)).toEqual({ statut: 429, x: { erreur: 'trop-d-avis' } })
    // un avis déjà reçu se renvoie sans erreur ; quelqu'un d'autre n'est pas gêné
    expect((await envoyer(lea, l[r.findIndex((x) => x.statut === 200)])).statut).toBe(200)
    expect((await envoyer(moi, avis('à moi'))).statut).toBe(200)
    // le lendemain, celui qui attendait part
    await env.BASE.prepare('UPDATE avis SET recu_le = recu_le - 86400001').run()
    expect((await envoyer(lea, l[r.findIndex((x) => x.statut !== 200)])).statut).toBe(200)
  })
  it('se relit champ par champ, et rien d’autre n’est gardé', async () => {
    const moi = await entrer(ADMIN)
    for (const x of [avis(''), avis('  \n '), avis('x'.repeat(AVIS_MAX + 1)), avis('x', { genre: 'plainte' }), avis('x', { id: 'pas-un-id' }), avis('x', { version: '<b>' }), avis('x', { le: -1 }), avis('x', { texte: 5 }), null, 'x']) expect((await envoyer(moi, x as object)).statut, JSON.stringify(x)?.slice(0, 60)).toBe(400)
    expect((await envoyer(moi, avis('é"\n😀'.repeat(200)))).statut).toBe(200)
    await envoyer(moi, avis('<script>alert(1)</script>', { poids: 80, seances: ['secret'], le: Date.now() + 9e9 }))
    const code = (await lire(moi)).find((x) => x.texte.startsWith('<script'))!
    expect(Object.keys(code).sort()).toEqual(['genre', 'id', 'le', 'lu', 'surnom', 'texte', 'traite', 'version'])
    expect(code.texte).toBe('<script>alert(1)</script>')
    // une horloge en avance est ramenée à celle du serveur
    expect(code.le).toBeLessThanOrEqual(Date.now())
    expect(JSON.stringify((await env.BASE.prepare('SELECT * FROM avis').all()).results)).not.toContain('secret')
    expect(lireAvis(avis(' a\u202eb\r\nc\u0000 '))!.texte).toBe('a b\nc')
  })
  it('part avec le compte, et se trouve dans son export', async () => {
    const moi = await entrer(ADMIN), lea = await inviter(moi, 'Léa'), sam = await inviter(moi, 'Sam')
    await envoyer(lea, avis('de Léa')); await envoyer(sam, avis('de Sam'))
    const x = (await demander(lea.jeton, 'GET', '/v1/compte')).x
    expect(x.avis.map((a: { texte: string }) => a.texte)).toEqual(['de Léa'])
    expect(JSON.stringify(x)).not.toContain('de Sam')
    await demander(lea.jeton, 'DELETE', '/v1/compte')
    expect((await lire(moi)).map((a) => a.texte)).toEqual(['de Sam'])
    // retiré par l'administrateur : pareil
    await demander(moi.jeton, 'DELETE', `/v1/amis/comptes/${sam.id}`)
    expect(await lire(moi)).toEqual([])
  })
})

it('« Tout copier » : ce qui reste à traiter, par genre, sans les surnoms', () => {
  const a = (texte: string, genre: AvisRecu['genre'], traite = false): AvisRecu => ({ id: texte, genre, texte, version: '2.23.0', le: Date.UTC(2026, 11, 29, 12), surnom: 'SURNOM', lu: true, traite })
  const t = toutEnTexte([a('Plus gros\nle minuteur', 'idee'), a('Ça se ferme', 'probleme'), a('Déjà fait', 'idee', true)])
  expect(t).not.toMatch(/SURNOM|Déjà fait/)
  expect(t.split('\n')).toEqual(['Avis sur Fit App à traiter : 2', '', 'Idées (1)', '- 29 décembre 2026, version 2.23.0 : Plus gros', '  le minuteur', '', 'Problèmes (1)', '- 29 décembre 2026, version 2.23.0 : Ça se ferme'])
})
