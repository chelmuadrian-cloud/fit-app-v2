/** Les amis, avec une vraie base D1 locale. Le plus important : on ne voit que ce qu'un ami accepté a choisi de montrer, et rien d'autre. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHOIX, lireVitrine, type Vitrine } from '../src/amis/vitrine'
import { nouveauCode } from '../src/compte/codes'
import { demarrer, ORIGINE, vider } from './local'
import { LIMITES } from './src/cercle'
import serveur, { DUREES, type Env } from './src/comptes'

const ADMIN = nouveauCode('invitation'), J = 86_400_000
let env: Env, fermer: () => Promise<void>, temps = Date.parse('2027-03-01T08:00:00Z')
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => { vi.spyOn(Date, 'now').mockImplementation(() => temps); await vider(env) })
afterEach(() => { vi.restoreAllMocks() })

type Qui = { jeton: string; id: string }
async function demander(q: Qui | null, methode: string, chemin: string, corps?: object): Promise<{ statut: number; x: any }> {
  const r = await serveur.fetch(new Request(`https://s.example${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps) }), headers: { Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.1', ...(corps && { 'Content-Type': 'application/json' }), ...(q && { Authorization: `Bearer ${q.jeton}` }) } }), env)
  return { statut: r.status, x: await r.json() }
}
const entrer = async (invitation: string, accord = 3): Promise<Qui> => {
  const r = await demander(null, 'POST', '/v1/inscription', { invitation, secours: nouveauCode('secours'), accord })
  expect(r.statut).toBe(200)
  return { jeton: r.x.jeton, id: r.x.compte.id }
}
const inviter = async (q: Qui, surnom: string) => {
  const invitation = nouveauCode('invitation')
  expect((await demander(q, 'POST', '/v1/cercle/invitations', { surnom, invitation })).statut).toBe(200)
  return invitation
}
const cercle = async (q: Qui) => (await demander(q, 'GET', '/v1/cercle')).x
const noms = async (q: Qui) => (await cercle(q)).amis.map((a: any) => a.surnom)
const vitrine = (cle = 'c1'): Vitrine => ({
  v: 1, look: { perso: 'f', peau: 3, cheveux: 'long', teinte: 'roux', haut: 'tshirt', chaut: 'rouge', bas: 'short', cbas: 'noir', pieds: 'noires', cpieds: 'noir', acc: [['bonnet', 'jaune']] },
  pose: '', materiel: ['gourde'], bulle: { c: 'rouge', contour: 'or', symbole: 'etoile' }, carte: { lieu: 'salle', geste: 'tirh' }, dernier: '2027-02-28',
  seances: [{ cle, jour: '2027-02-28', moment: 'soir', quoi: 'salle', exos: [['squat', 4], ['perso', 3]] }], etoiles: 3, total: 41, trophees: [['squat-100', '2027-01-03']],
})
const publier = (q: Qui, v: object = vitrine(), compte = q.id) => demander(q, 'POST', '/v1/cercle/vitrine', { compte, vitrine: v })

describe('devenir amis', () => {
  it('chacun peut inviter ; le nouveau et celui qui invite se voient, les autres non', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), sam = await entrer(await inviter(lea, 'Sam'))
    expect([await noms(moi), await noms(lea), await noms(sam)]).toEqual([['Léa'], ['Moi', 'Sam'], ['Léa']])
  })
  it('quelqu’un qui a déjà un compte accepte avec le code, une seule fois', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), sam = await entrer(await inviter(moi, 'Sam'))
    const invitation = await inviter(lea, 'Sam')
    expect(await noms(sam)).toEqual(['Moi'])
    expect((await demander(sam, 'POST', '/v1/cercle/rejoindre', { invitation })).x).toEqual({ ami: { id: lea.id, surnom: 'Léa' } })
    expect([(await noms(sam)).sort(), (await noms(lea)).sort()]).toEqual([['Léa', 'Moi'], ['Moi', 'Sam']])
    expect((await demander(moi, 'POST', '/v1/cercle/rejoindre', { invitation })).statut).toBe(403)
  })
  it('on ne devient pas ami avec soi-même, ni avec une invitation expirée', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), mienne = await inviter(lea, 'X')
    expect((await demander(lea, 'POST', '/v1/cercle/rejoindre', { invitation: mienne })).statut).toBe(403)
    const sam = await entrer(await inviter(moi, 'Sam')), vieille = await inviter(lea, 'Y')
    temps += DUREES.invitation + 1
    const r = await demander(sam, 'POST', '/v1/cercle/rejoindre', { invitation: vieille })
    expect(r.statut).not.toBe(200)
  })
  it('retirer un ami : chacun disparaît chez l’autre', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    await publier(lea)
    await demander(moi, 'POST', `/v1/cercle/amis/${lea.id}/bravo`, { seance: 'c1' })
    expect((await demander(lea, 'DELETE', `/v1/cercle/amis/${moi.id}`)).statut).toBe(200)
    expect([await noms(moi), await noms(lea), (await cercle(lea)).recus]).toEqual([[], [], []])
  })
  it('un lien dit qui invite, sans s’user ; il sert une fois, puis ne dit plus rien', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    const invitation = nouveauCode('invitation'), voir = (x: string = invitation) => demander(null, 'POST', '/v1/invitation', { invitation: x })
    // plus de surnom à donner : la personne choisira le sien
    expect((await demander(lea, 'POST', '/v1/cercle/invitations', { invitation })).statut).toBe(200)
    expect((await cercle(lea)).invitations.map((x: { surnom: string }) => x.surnom)).toEqual(['Invité'])
    for (let i = 0; i < 12; i++) expect(await voir()).toEqual({ statut: 200, x: { de: { id: lea.id, surnom: 'Léa' } } })
    // deux personnes ouvrent le même lien en même temps : une seule entre
    const deux = await Promise.all(['Sam', 'Zoé'].map((surnom) => demander(null, 'POST', '/v1/inscription', { invitation, secours: nouveauCode('secours'), accord: 3, surnom })))
    expect(deux.map((r) => r.statut).sort()).toEqual([200, 403])
    expect((await cercle(lea)).amis).toHaveLength(2)
    expect(await voir()).toEqual({ statut: 403, x: { erreur: 'code-inconnu' } })
    // annulé ou expiré : pareil
    const b = await inviter(lea, 'B'), [x] = (await cercle(lea)).invitations
    await demander(lea, 'DELETE', `/v1/cercle/invitations/${x.id}`)
    expect((await voir(b)).statut).toBe(403)
    const c = await inviter(lea, 'C'); temps += DUREES.invitation
    expect((await voir(c)).statut).toBe(403)
    for (const faux of ['', 'ABCD', 5]) expect((await voir(faux as string)).statut).toBe(400)
  })
  it('le code de l’administrateur ouvre le tout premier compte, puis ne dit plus rien', async () => {
    expect(await demander(null, 'POST', '/v1/invitation', { invitation: ADMIN })).toEqual({ statut: 200, x: { de: null } })
    await entrer(ADMIN)
    expect((await demander(null, 'POST', '/v1/invitation', { invitation: ADMIN })).statut).toBe(403)
  })
  it('ses invitations seulement, dix au plus', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    for (let i = 0; i < LIMITES.invitations; i++) await inviter(lea, `Ami ${i}`)
    expect(await demander(lea, 'POST', '/v1/cercle/invitations', { surnom: 'Trop', invitation: nouveauCode('invitation') })).toMatchObject({ statut: 409, x: { erreur: 'complet' } })
    const [une] = (await cercle(lea)).invitations
    expect((await cercle(moi)).invitations).toEqual([])
    await demander(moi, 'DELETE', `/v1/cercle/invitations/${une.id}`)
    expect((await cercle(lea)).invitations).toHaveLength(LIMITES.invitations)
    await demander(lea, 'DELETE', `/v1/cercle/invitations/${une.id}`)
    expect((await cercle(lea)).invitations).toHaveLength(LIMITES.invitations - 1)
  })
})

describe('se montrer', () => {
  it('un ami voit la vitrine, un inconnu ne voit rien, et personne ne lit les fiches d’un autre', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), sam = await entrer(await inviter(lea, 'Sam'))
    await publier(sam)
    const f = { cle: 'seance/secret', base: 0, le: temps, format: 15, contenu: JSON.stringify({ note: 'TRES-SECRET', poids: 87.5 }) }
    expect((await demander(sam, 'POST', '/v1/fiches', { compte: sam.id, fiches: [f] })).statut).toBe(200)
    expect((await cercle(lea)).amis.find((a: any) => a.surnom === 'Sam').vitrine).toEqual(vitrine())
    const vuParMoi = await cercle(moi)
    expect(vuParMoi.amis.map((a: any) => a.surnom)).toEqual(['Léa'])
    expect(JSON.stringify([vuParMoi, await cercle(lea)])).not.toContain('TRES-SECRET')
    expect((await demander(lea, 'GET', `/v1/fiches?compte=${sam.id}&depuis=0`)).statut).toBe(409)
  })
  it('ce qui n’a rien à faire là n’est jamais gardé, même si une app l’envoie', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), v = vitrine()
    const trop = { ...v, age: 34, poids: 71, genes: ['genou'], lieu: 'Mon club', seances: [{ ...v.seances[0], nom: 'Séance chez Paul', note: 'mal au dos', heure: 1234, exos: [['squat', 4, 100], ['perso-chez-moi', 2]] }], trophees: [['squat-100', '2027-01-03'], ['but-poids-70', '2027-01-03']] }
    expect((await publier(lea, trop)).statut).toBe(200)
    const vue = (await cercle(moi)).amis[0].vitrine
    expect(vue).toEqual({ ...v, seances: [{ ...v.seances[0], exos: [['squat', 4], ['perso', 2]] }] })
    expect(JSON.stringify(vue)).not.toMatch(/34|71|genou|club|Paul|dos|1234|chez/)
  })
  it('sans le nouvel accord : invisible, et on ne voit personne', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'), 2)
    expect(await demander(lea, 'GET', '/v1/cercle')).toMatchObject({ statut: 403, x: { erreur: 'accord' } })
    expect((await publier(lea)).statut).toBe(403)
    // une vitrine d'avant un retrait d'accord ne se montrerait pas non plus
    await env.BASE.prepare('INSERT INTO vitrines (compte, contenu, le, revision) VALUES (?, ?, ?, 0)').bind(lea.id, JSON.stringify(vitrine()), temps).run()
    expect((await cercle(moi)).amis).toMatchObject([{ surnom: 'Léa', vitrine: null }])
    expect((await demander(moi, 'POST', `/v1/cercle/amis/${lea.id}/bravo`, { seance: 'c1' })).statut).toBe(404)
    await demander(lea, 'POST', '/v1/compte/accord', { accord: 3 })
    expect((await cercle(moi)).amis[0].vitrine).toBeTruthy()
  })
  it('se cacher efface la vitrine ; un téléphone qui se trompe de compte n’écrit rien', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    expect((await publier(lea, vitrine(), moi.id)).statut).toBe(409)
    await publier(lea)
    expect((await demander(lea, 'DELETE', '/v1/cercle/vitrine')).statut).toBe(200)
    expect((await cercle(moi)).amis[0].vitrine).toBeNull()
  })
  it('DEP-01 — une ancienne écriture sans révision échoue aussi pendant la bascule', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    const ancienne = () => env.BASE.prepare('INSERT INTO vitrines (compte, contenu, le) VALUES (?1, ?2, ?3) ON CONFLICT (compte) DO UPDATE SET contenu = excluded.contenu, le = excluded.le')
      .bind(lea.id, '{}', temps).run()
    await expect(ancienne()).rejects.toThrow()
    expect((await cercle(moi)).amis[0].vitrine).toBeNull()
    expect((await publier(lea)).statut).toBe(200)
    await expect(ancienne()).rejects.toThrow()
    expect((await cercle(moi)).amis[0].vitrine).toEqual(vitrine())
  })
  it('SEC-02 — masquer sur A résiste au retour de B, même avec une ancienne app', async () => {
    const ami = await entrer(ADMIN), a = await entrer(await inviter(ami, 'Léa'))
    const b = (await cercle(a)).visibilite
    await publier(a)
    expect((await cercle(ami)).amis[0].vitrine).toBeTruthy()
    await demander(a, 'DELETE', '/v1/cercle/vitrine')
    expect((await publier(a, vitrine('ancienne'))).statut).toBe(409)
    const stale = { compte: a.id, revision: b.revision, choix: b.choix }
    expect((await demander(a, 'POST', '/v1/cercle/vitrine', { ...stale, vitrine: vitrine('nouvelle') })).statut).toBe(409)
    expect((await demander(a, 'POST', '/v1/cercle/visibilite', stale)).statut).toBe(409)
    expect((await cercle(ami)).amis[0].vitrine).toBeNull()
    const maintenant = (await cercle(a)).visibilite
    expect(maintenant.cache).toBe(true)
    const reglage = await demander(a, 'POST', '/v1/cercle/visibilite', { ...stale, revision: maintenant.revision })
    expect(reglage.statut).toBe(200)
    expect((await demander(a, 'POST', '/v1/cercle/vitrine', { compte: a.id, revision: reglage.x.revision, vitrine: vitrine() })).statut).toBe(200)
    expect((await cercle(ami)).amis[0].vitrine).toEqual(vitrine())
  })
  it('SEC-08 — une restriction retire la fiche précédente et filtre aussi les trophées côté serveur', async () => {
    const ami = await entrer(ADMIN), a = await entrer(await inviter(ami, 'Sam'))
    await publier(a)
    const choix = { jours: false, sports: false, carte: false, exercices: false }
    const reglage = await demander(a, 'POST', '/v1/cercle/visibilite', { compte: a.id, choix, revision: 0 })
    expect(reglage.statut).toBe(200)
    expect((await cercle(ami)).amis[0].vitrine).toBeNull()
    const contenu = { compte: a.id, revision: reglage.x.revision, vitrine: vitrine() }
    expect((await demander(a, 'POST', '/v1/cercle/vitrine', contenu)).statut).toBe(200)
    expect((await cercle(ami)).amis[0].vitrine).toEqual({ ...vitrine(), dernier: null, carte: null, trophees: [], seances: [{ cle: 'c1', quoi: 'salle' }] })
    expect((await cercle(a)).visibilite.choix).toEqual(choix)
  })
  it('refuse ce qui n’est pas une vitrine, ou trop grand', async () => {
    const moi = await entrer(ADMIN)
    for (const x of [null, [], {}, { v: 2 }, { v: 1 }, { ...vitrine(), look: { perso: 'x' } }]) expect((await publier(moi, x as object)).statut).toBe(400)
    expect((await publier(moi, { ...vitrine(), rien: 'x'.repeat(20_000) })).statut).toBe(400)
  })
})

describe('bravo', () => {
  it('une fois par personne et par séance, pour la dernière séance d’un ami, et il le voit', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), sam = await entrer(await inviter(lea, 'Sam'))
    await publier(lea)
    const dire = (q: Qui, seance = 'c1') => demander(q, 'POST', `/v1/cercle/amis/${lea.id}/bravo`, { seance })
    expect([(await dire(moi)).statut, (await dire(moi)).statut, (await dire(sam)).statut]).toEqual([200, 200, 200])
    expect((await cercle(lea)).recus.map((b: any) => [b.surnom, b.seance]).sort()).toEqual([['Moi', 'c1'], ['Sam', 'c1']])
    expect((await cercle(moi)).donnes).toEqual([{ pour: lea.id, seance: 'c1' }])
    expect((await dire(moi, 'autre')).statut).toBe(404)
    // pas d'ami, pas de bravo
    await publier(sam, vitrine('s1'))
    expect((await demander(moi, 'POST', `/v1/cercle/amis/${sam.id}/bravo`, { seance: 's1' })).statut).toBe(404)
  })
  it('supprimer son compte n’en laisse rien', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    await publier(lea)
    await publier(moi, vitrine('m1'))
    await inviter(lea, 'Un')
    await demander(moi, 'POST', `/v1/cercle/amis/${lea.id}/bravo`, { seance: 'c1' })
    await demander(lea, 'POST', `/v1/cercle/amis/${moi.id}/bravo`, { seance: 'm1' })
    expect((await demander(lea, 'DELETE', '/v1/compte')).statut).toBe(200)
    for (const [t, q] of [['amities', 'a = ?1 OR b = ?1'], ['vitrines', 'compte = ?1'], ['bravos', 'de = ?1 OR pour = ?1'], ['invitations', 'par = ?1']]) expect((await env.BASE.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${q}`).bind(lea.id).first<{ n: number }>())!.n, t).toBe(0)
    expect(await noms(moi)).toEqual([])
  })
  it('les bravos anciens s’effacent la nuit', async () => {
    const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa'))
    await publier(lea)
    await demander(moi, 'POST', `/v1/cercle/amis/${lea.id}/bravo`, { seance: 'c1' })
    temps += 61 * J
    await serveur.scheduled(null, env)
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM bravos').first<{ n: number }>())!.n).toBe(0)
  })
})

it('la vitrine se relit telle quelle, et une abîmée est refusée', () => {
  expect(lireVitrine(JSON.parse(JSON.stringify(vitrine())))).toEqual(vitrine())
  expect(lireVitrine('x')).toBeNull()
  expect(Object.values(CHOIX)).toEqual([true, true, true, true])
})

it('à capacité, protège la dernière inscription et conserve le lien pour deux comptes existants', async () => {
  const moi = await entrer(ADMIN), lea = await entrer(await inviter(moi, 'Léa')), sam = await entrer(await inviter(moi, 'Sam'))
  await env.BASE.prepare(`WITH RECURSIVE serie(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM serie WHERE i < ?)
    INSERT INTO comptes(id, surnom, cree_le, accord, accord_le) SELECT 'membre-' || i, 'Test', 1, 3, 1 FROM serie`).bind(LIMITES.comptes - 4).run()
  const liens = [await inviter(lea, 'A'), await inviter(lea, 'B')]
  const essai = (invitation: string) => demander(null, 'POST', '/v1/inscription', { invitation, secours: nouveauCode('secours'), accord: 3 })
  const resultats = await Promise.all(liens.map(essai))
  expect(resultats.map((r) => r.statut).sort()).toEqual([200, 409])
  const libre = liens[resultats.findIndex((r) => r.statut === 409)]
  expect(await essai(libre)).toMatchObject({ statut: 409, x: { erreur: 'inscriptions-pleines' } })
  expect(await env.BASE.prepare('SELECT COUNT(*) AS n FROM essais').first()).toEqual({ n: 0 })
  expect(await env.BASE.prepare('SELECT COUNT(*) AS n FROM comptes').first()).toEqual({ n: LIMITES.comptes })
  expect((await demander(sam, 'POST', '/v1/cercle/rejoindre', { invitation: libre })).statut).toBe(200)
  expect((await noms(lea))).toContain('Sam')
  expect(await inviter(lea, 'Autre')).toBeTruthy()
})
