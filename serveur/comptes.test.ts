/** Le serveur, avec une vraie base D1 locale. Le plus important : personne ne lit ni ne modifie le compte d'un autre. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { nouveauCode } from '../src/compte/codes'
import { demarrer, ORIGINE, TABLES, vider } from './local'
import serveur, { DUREES, ESSAIS_MAX, reseau, ROUTES, type Env } from './src/comptes'

const CODE_ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>, temps = Date.parse('2027-01-04T08:00:00Z')

beforeAll(async () => {
  ({ env, fermer } = await demarrer(CODE_ADMIN))
}, 60_000)
afterAll(() => fermer())
beforeEach(async () => {
  vi.spyOn(Date, 'now').mockImplementation(() => temps)
  await vider(env)
})
afterEach(() => { vi.restoreAllMocks() })

type Reponse = { statut: number; x: any; entetes: Headers }
async function demander(methode: string, chemin: string, { corps, jeton, ip = '192.0.2.1', origine = ORIGINE, entetes = {} }: { corps?: unknown; jeton?: string; ip?: string; origine?: string | null; entetes?: Record<string, string> } = {}, e = env): Promise<Reponse> {
  const r = await serveur.fetch(new Request(`https://serveur.example${chemin}`, {
    method: methode, ...(corps !== undefined && { body: typeof corps === 'string' ? corps : JSON.stringify(corps) }),
    headers: { 'CF-Connecting-IP': ip, ...(origine && { Origin: origine }), ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }), ...entetes },
  }), e)
  const texte = await r.text()
  return { statut: r.status, x: texte ? JSON.parse(texte) : null, entetes: r.headers }
}
type Session = { jeton: string; renouvellement: string; secours: string; compte: { id: string; surnom: string; admin: boolean } }
const entrer = async (invitation: string): Promise<Session> => {
  const secours = nouveauCode('secours')
  const r = await demander('POST', '/v1/inscription', { corps: { invitation, secours, accord: 1 } })
  expect(r.statut).toBe(200)
  return { ...r.x, secours }
}
const patron = () => entrer(CODE_ADMIN)
const inviter = async (moi: Session, surnom: string) => {
  const invitation = nouveauCode('invitation')
  expect((await demander('POST', '/v1/amis/invitations', { jeton: moi.jeton, corps: { surnom, invitation } })).statut).toBe(200)
  return invitation
}
const ami = async (moi: Session, surnom: string) => entrer(await inviter(moi, surnom))
/** Tout ce que la base sait d'un compte. */
const traces = async (id: string) => {
  const [c, a, s] = await env.BASE.batch<Record<string, unknown>>([
    env.BASE.prepare('SELECT * FROM comptes WHERE id = ?').bind(id), env.BASE.prepare('SELECT * FROM appareils WHERE compte = ? ORDER BY id').bind(id), env.BASE.prepare('SELECT * FROM acces WHERE compte = ? ORDER BY id').bind(id)])
  return { compte: c.results, appareils: a.results.map(({ confirme: _, ...x }) => x), acces: s.results }
}
const compter = async (table: string) => (await env.BASE.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())!.n

describe('entretien et compteurs sans identifiant', () => {
  const historique = 'https://chelmuadrian-cloud.github.io'
  const jour = () => Math.floor(Date.now() / 86_400_000)
  async function lire(origine: string, chemin: string, e = env) {
    const attentes: Promise<void>[] = []
    const r = await serveur.fetch(new Request('https://serveur.example' + chemin, {
      headers: { Origin: origine, Authorization: 'Bearer ' + 'a'.repeat(43) },
    }), e, { waitUntil: (fin) => { attentes.push(fin) } })
    await Promise.all(attentes)
    return r
  }

  it('SEC-06 — compte les demandes autorisées à l’ancienne adresse, sans compter les visiteurs', async () => {
    expect((await lire(ORIGINE, '/v1/etat')).status).toBe(200)
    expect((await lire('https://autre.example', '/v1/etat')).status).toBe(403)
    expect((await lire(ORIGINE, '/v1/fiches')).status).toBe(401)
    expect(await compter('bilan_service')).toBe(0)
    for (let i = 0; i < 2; i++) expect((await lire(historique, '/v1/etat')).status).toBe(200)
    expect((await env.BASE.prepare('SELECT * FROM bilan_service').all()).results)
      .toEqual([{ jour: jour(), origine_historique: 2, pannes_synchro: 0 }])
  })

  it('DEP-02 — une panne de synchronisation se compte sans conserver le détail de l’erreur', async () => {
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {})
    const indisponible = { ...env, BASE: {
      batch: env.BASE.batch.bind(env.BASE),
      prepare(sql: string) {
        if (sql.startsWith('INSERT INTO bilan_service')) return env.BASE.prepare(sql)
        throw new Error('détail privé fictif')
      },
    } }
    for (const chemin of ['/v1/fiches', '/v1/versions']) {
      const r = await lire(historique, chemin, indisponible)
      expect(r.status).toBe(500)
      expect(await r.json()).toEqual({ erreur: 'panne' })
    }
    expect(erreur.mock.calls).toEqual(Array(2).fill(['Erreur interne du service de comptes']))
    expect(await env.BASE.prepare('SELECT * FROM bilan_service').first())
      .toEqual({ jour: jour(), origine_historique: 2, pannes_synchro: 2 })
    await env.BASE.prepare('INSERT INTO bilan_service (jour) VALUES (?), (?)').bind(jour() - 30, jour() - 29).run()
    await serveur.scheduled(null, env)
    expect((await env.BASE.prepare('SELECT jour FROM bilan_service ORDER BY jour').all()).results)
      .toEqual([{ jour: jour() - 29 }, { jour: jour() }])
  })

  it('INF-04 — interrompt les gros rattrapages et reprend la nuit suivante', async () => {
    await env.BASE.prepare(`WITH RECURSIVE n(v) AS (VALUES (1) UNION ALL SELECT v + 1 FROM n WHERE v < 6001)
      INSERT INTO bilan_service (jour) SELECT ? - 30 - v FROM n`).bind(jour()).run()
    await serveur.scheduled(null, env)
    expect(await compter('bilan_service')).toBe(1)
    await serveur.scheduled(null, env)
    expect(await compter('bilan_service')).toBe(0)
  })
})

describe('entrer', () => {
  it('le code d’administrateur crée un seul compte administrateur', async () => {
    const moi = await patron()
    expect(moi.compte).toMatchObject({ surnom: 'Moi', admin: true })
    expect(await demander('POST', '/v1/inscription', { corps: { invitation: CODE_ADMIN, secours: nouveauCode('secours'), accord: 1 } })).toMatchObject({ statut: 403, x: { erreur: 'code-inconnu' } })
    expect(await compter('comptes')).toBe(1)
  })
  it('sans code d’administrateur posé, personne ne le devient', async () => {
    for (const vide of [undefined, '', 'court']) {
      const r = await demander('POST', '/v1/inscription', { corps: { invitation: CODE_ADMIN, secours: nouveauCode('secours'), accord: 1 } }, { ...env, CODE_ADMIN: vide })
      expect(r.statut).toBe(403)
    }
    expect(await compter('comptes')).toBe(0)
  })
  it('une invitation sert une fois, même demandée dix fois en même temps', async () => {
    const moi = await patron(), invitation = await inviter(moi, 'Ami test')
    const l = await Promise.all(Array.from({ length: 8 }, () => demander('POST', '/v1/inscription', { corps: { invitation, secours: nouveauCode('secours'), accord: 1 } })))
    expect(l.filter((r) => r.statut === 200)).toHaveLength(1)
    expect(l.find((r) => r.statut === 200)!.x.compte).toMatchObject({ surnom: 'Ami test', admin: false })
    expect(await compter('comptes')).toBe(2)
    expect(await compter('invitations')).toBe(0)
  })
  it('une invitation expire après 14 jours', async () => {
    const moi = await patron(), a = await inviter(moi, 'A'), b = await inviter(moi, 'B')
    temps += DUREES.invitation - 1000
    await entrer(a)
    temps += 1000
    expect((await demander('POST', '/v1/inscription', { corps: { invitation: b, secours: nouveauCode('secours'), accord: 1 } })).statut).toBe(403)
  })
  it('demande l’accord, et le garde avec sa date', async () => {
    const moi = await patron(), invitation = await inviter(moi, 'A'), secours = nouveauCode('secours')
    for (const accord of [undefined, 0, true, '1']) expect((await demander('POST', '/v1/inscription', { corps: { invitation, secours, accord } })).statut).toBe(400)
    const a = await entrer(invitation)
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).x.compte.accord).toEqual({ version: 1, le: temps })
  })
  it('si l’inscription rate au milieu, l’invitation reste bonne', async () => {
    const moi = await patron(), a = await ami(moi, 'A'), invitation = await inviter(moi, 'B')
    // un code de secours déjà pris fait échouer toute la demande
    expect((await demander('POST', '/v1/inscription', { corps: { invitation, secours: a.secours, accord: 1 } })).statut).toBe(500)
    expect((await entrer(invitation)).compte.surnom).toBe('B')
  })
  it('le code de secours connecte un autre téléphone au même compte, minuscules et tirets compris', async () => {
    const a = await ami(await patron(), 'A')
    const tape = a.secours.toLowerCase().replace(/(.{4})/g, '$1 - ')
    const r = await demander('POST', '/v1/connexion', { corps: { secours: tape } })
    expect(r).toMatchObject({ statut: 200, x: { compte: a.compte } })
    expect((await demander('GET', '/v1/compte', { jeton: r.x.jeton })).x.appareils).toHaveLength(2)
  })
})

describe('les secrets', () => {
  it('aucun code ni jeton n’est lisible dans la base', async () => {
    const moi = await patron(), attente = await inviter(moi, 'En attente'), a = await ami(moi, 'A')
    await demander('POST', '/v1/connexion', { corps: { secours: nouveauCode('secours') } })
    const tout = JSON.stringify(await Promise.all(TABLES.map(async (t) => (await env.BASE.prepare(`SELECT * FROM ${t}`).all()).results)))
    expect(tout).toContain('En attente')
    for (const s of [CODE_ADMIN, attente, moi, a].flatMap((x) => (typeof x === 'string' ? [x] : [x.secours, x.jeton, x.renouvellement, x.renouvellement.split('.')[1]]))) expect(tout).not.toContain(s)
    expect(tout).not.toContain('192.0.2.1')
  })
  it('dix codes faux en une heure bloquent le réseau, même envoyés tous ensemble', async () => {
    const moi = await patron(), a = await ami(moi, 'A')
    const l = await Promise.all(Array.from({ length: 30 }, () => demander('POST', '/v1/connexion', { corps: { secours: nouveauCode('secours') } })))
    expect(l.filter((r) => r.statut === 403)).toHaveLength(ESSAIS_MAX)
    expect(l.filter((r) => r.statut === 429)).toHaveLength(30 - ESSAIS_MAX)
    // même le bon code attend ; les invitations comptent avec ; un autre réseau n'est pas gêné
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(429)
    expect((await demander('POST', '/v1/inscription', { corps: { invitation: nouveauCode('invitation'), secours: nouveauCode('secours'), accord: 1 } })).statut).toBe(429)
    expect((await demander('POST', '/v1/connexion', { ip: '198.51.100.7', corps: { secours: a.secours } })).statut).toBe(200)
    // un téléphone déjà connecté continue
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).statut).toBe(200)
    temps += DUREES.essais
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(200)
  })
  it('des codes justes ne bloquent jamais, et ne laissent aucune trace du réseau', async () => {
    const a = await ami(await patron(), 'A')
    for (let i = 0; i < ESSAIS_MAX + 3; i++) expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(200)
    expect(await compter('essais')).toBe(0)
  })
  it('compte une box en IPv6 comme un seul réseau', () => {
    expect(reseau('2001:db8:1:2:aaaa::1')).toBe(reseau('2001:0db8:0001:0002:ffff:1:2:3'))
    expect(reseau('2001:db8:1:3::1')).not.toBe(reseau('2001:db8:1:2::1'))
    expect(reseau('2001:db8::1')).toBe('2001:db8:0:0')
    expect(reseau('192.0.2.1')).toBe('192.0.2.1')
  })
})

describe('les jetons', () => {
  const renouveler = (renouvellement: string) => demander('POST', '/v1/renouveler', { corps: { renouvellement } })
  it('l’accès dure une heure et se renouvelle', async () => {
    const a = await ami(await patron(), 'A')
    temps += DUREES.jeton
    expect(await demander('GET', '/v1/compte', { jeton: a.jeton })).toMatchObject({ statut: 401, x: { erreur: 'acces-expire' } })
    const r = await renouveler(a.renouvellement)
    expect(r).toMatchObject({ statut: 200, x: { compte: a.compte } })
    expect((await demander('GET', '/v1/compte', { jeton: r.x.jeton })).statut).toBe(200)
  })
  it('une réponse perdue ne déconnecte pas : l’ancien jeton marche tant que le nouveau n’a pas servi', async () => {
    const a = await ami(await patron(), 'A')
    await renouveler(a.renouvellement)
    const r = await renouveler(a.renouvellement)
    expect(r.statut).toBe(200)
    expect((await demander('GET', '/v1/compte', { jeton: r.x.jeton })).statut).toBe(200)
  })
  it('un vieux jeton qui revient déconnecte l’appareil, voleur compris, même après plusieurs renouvellements', async () => {
    const a = await ami(await patron(), 'A')
    let vole = (await renouveler(a.renouvellement)).x
    for (let i = 0; i < 3; i++) {
      expect((await demander('GET', '/v1/compte', { jeton: vole.jeton })).statut).toBe(200)
      vole = (await renouveler(vole.renouvellement)).x
    }
    expect(await renouveler(a.renouvellement)).toMatchObject({ statut: 401, x: { erreur: 'deconnecte' } })
    expect((await demander('GET', '/v1/compte', { jeton: vole.jeton })).statut).toBe(401)
    expect((await renouveler(vole.renouvellement)).statut).toBe(401)
    // le compte reste, et le code de secours rouvre la porte
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(200)
  })
  it('60 jours sans ouvrir l’app : il faut le code de secours', async () => {
    const a = await ami(await patron(), 'A'), b = await ami(await entrerAdmin(), 'B')
    temps += DUREES.appareil - 1000
    expect((await renouveler(a.renouvellement)).statut).toBe(200)
    temps += 1000
    expect((await renouveler(b.renouvellement)).statut).toBe(401)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: b.secours } })).statut).toBe(200)
  })
  const entrerAdmin = async (): Promise<Session> => {
    const r = await env.BASE.prepare('SELECT id FROM comptes WHERE admin = 1').first<{ id: string }>()
    await env.BASE.prepare('DELETE FROM comptes WHERE id = ?').bind(r!.id).run()
    return patron()
  }
  it('se déconnecter coupe ce téléphone seulement', async () => {
    const a = await ami(await patron(), 'A'), b = (await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).x
    expect((await demander('POST', '/v1/deconnexion', { corps: { renouvellement: a.renouvellement } })).statut).toBe(200)
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).statut).toBe(401)
    expect((await demander('GET', '/v1/compte', { jeton: b.jeton })).statut).toBe(200)
  })
  it('un nouveau code de secours annule l’ancien et déconnecte les autres téléphones', async () => {
    const a = await ami(await patron(), 'A'), b = (await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).x
    const neuf = nouveauCode('secours')
    // la même demande envoyée deux fois donne le même résultat
    for (let i = 0; i < 2; i++) expect((await demander('POST', '/v1/compte/secours', { jeton: a.jeton, corps: { secours: neuf } })).statut).toBe(200)
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).statut).toBe(200)
    expect((await demander('GET', '/v1/compte', { jeton: b.jeton })).statut).toBe(401)
    expect((await renouveler(b.renouvellement)).statut).toBe(401)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(403)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: neuf } })).x.compte).toEqual(a.compte)
  })
})

describe('chacun chez soi', () => {
  it('aucune route privée ne répond sans jeton, avec un faux jeton, ou avec un jeton de renouvellement', async () => {
    const a = await ami(await patron(), 'A')
    const privees = ROUTES.filter((r) => r.qui !== 'tous')
    expect(privees.map((r) => `${r.methode} ${r.chemin}`)).toHaveLength(36)
    for (const r of privees) for (const jeton of [undefined, 'x'.repeat(43), a.renouvellement, a.renouvellement.split('.')[1]]) {
      const x = await demander(r.methode, r.chemin.replace(':id', a.compte.id), { jeton, ...(r.methode === 'POST' && { corps: { secours: nouveauCode('secours'), surnom: 'X', invitation: nouveauCode('invitation') } }) })
      expect(x, `${r.methode} ${r.chemin}`).toMatchObject({ statut: 401, x: { erreur: 'acces-expire' } })
    }
    expect(await compter('comptes')).toBe(2)
  })
  it('un ami ne peut rien faire de ce qui est réservé à l’administrateur', async () => {
    const moi = await patron(), a = await ami(moi, 'A'), b = await ami(moi, 'B')
    const avant = [await traces(b.compte.id), await traces(moi.compte.id)]
    const reservees = ROUTES.filter((r) => r.qui === 'admin')
    expect(reservees).toHaveLength(12)
    for (const r of reservees) for (const cible of [b.compte.id, moi.compte.id, a.compte.id]) {
      const x = await demander(r.methode, r.chemin.replace(':id', cible), { jeton: a.jeton, ...(r.methode === 'POST' && { corps: { secours: nouveauCode('secours'), surnom: 'X', invitation: nouveauCode('invitation') } }) })
      expect(x, `${r.methode} ${r.chemin}`).toMatchObject({ statut: 403, x: { erreur: 'interdit' } })
    }
    expect([await traces(b.compte.id), await traces(moi.compte.id)]).toEqual(avant)
    expect(await compter('invitations')).toBe(0)
  })
  it('un ami ne voit que lui, et ce qu’il fait ne change rien chez un autre', async () => {
    const moi = await patron(), a = await ami(moi, 'Alice'), b = await ami(moi, 'Bob')
    const avant = [await traces(b.compte.id), await traces(moi.compte.id)]
    // glisser l'identifiant d'un autre dans la demande ne sert à rien
    const autre = { id: b.compte.id, compte: b.compte.id, admin: true }
    const vu = await demander('GET', `/v1/compte?id=${b.compte.id}&compte=${b.compte.id}`, { jeton: a.jeton })
    expect(vu.x.compte).toMatchObject({ id: a.compte.id, surnom: 'Alice', admin: false })
    expect(vu.x.appareils).toHaveLength(1)
    expect(JSON.stringify(vu.x)).not.toContain('Bob')
    expect(JSON.stringify(vu.x)).not.toContain(b.compte.id)
    expect((await demander('POST', '/v1/compte/secours', { jeton: a.jeton, corps: { ...autre, secours: nouveauCode('secours') } })).statut).toBe(200)
    expect((await demander('POST', '/v1/renouveler', { corps: { ...autre, renouvellement: a.renouvellement } })).x.compte.id).toBe(a.compte.id)
    const encore = (await demander('POST', '/v1/renouveler', { corps: { renouvellement: a.renouvellement } })).x
    expect((await demander('DELETE', `/v1/compte?id=${b.compte.id}`, { jeton: encore.jeton })).statut).toBe(200)
    expect([await traces(b.compte.id), await traces(moi.compte.id)]).toEqual(avant)
    expect(await traces(a.compte.id)).toEqual({ compte: [], appareils: [], acces: [] })
  })
  it('chacun change son surnom, et seulement le sien', async () => {
    const moi = await patron(), a = await ami(moi, 'Alice'), b = await ami(moi, 'Bob')
    const avant = [await traces(b.compte.id), await traces(moi.compte.id)]
    expect(await demander('POST', '/v1/compte/surnom', { jeton: a.jeton, corps: { surnom: '  Ali « 💪 » ', id: b.compte.id, compte: b.compte.id, admin: true } })).toMatchObject({ statut: 200, x: { surnom: 'Ali « 💪 »' } })
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).x.compte).toMatchObject({ id: a.compte.id, surnom: 'Ali « 💪 »', admin: false })
    expect((await demander('GET', '/v1/amis', { jeton: moi.jeton })).x.comptes.map((x: any) => x.surnom).sort()).toEqual(['Ali « 💪 »', 'Bob'])
    for (const surnom of ['', '   ', 'x'.repeat(31), 5, null, undefined]) expect((await demander('POST', '/v1/compte/surnom', { jeton: a.jeton, corps: { surnom } })).statut).toBe(400)
    expect([await traces(b.compte.id), await traces(moi.compte.id)]).toEqual(avant)
  })
  it('un code de secours déjà pris par un autre n’ouvre pas son compte et ne change rien', async () => {
    const moi = await patron(), a = await ami(moi, 'A'), b = await ami(moi, 'B')
    const avant = await traces(b.compte.id)
    expect((await demander('POST', '/v1/compte/secours', { jeton: a.jeton, corps: { secours: b.secours } })).statut).toBe(500)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).x.compte.id).toBe(a.compte.id)
    expect(await traces(b.compte.id)).toEqual(avant)
  })
  it('SEC-03 — confirme seulement le compte visé et refuse un écran dépassé avant toute suppression', async () => {
    const a = await patron()
    expect(await demander('DELETE', '/v1/compte?compte=autre', { jeton: a.jeton })).toMatchObject({ statut: 409, x: { erreur: 'autre-compte' } })
    expect(await demander('DELETE', `/v1/compte?compte=${a.compte.id}`, { jeton: a.jeton })).toMatchObject({ statut: 200, x: { supprime: a.compte.id } })
  })
  it('supprimer son compte enlève tout, tout de suite', async () => {
    const moi = await patron(), a = await ami(moi, 'A')
    expect((await demander('DELETE', '/v1/compte', { jeton: a.jeton })).statut).toBe(200)
    expect(await traces(a.compte.id)).toEqual({ compte: [], appareils: [], acces: [] })
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).statut).toBe(401)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(403)
    expect((await demander('GET', '/v1/amis', { jeton: moi.jeton })).x).toEqual({ comptes: [], invitations: [] })
  })
})

describe('les amis', () => {
  it('l’administrateur voit les surnoms et les invitations, jamais un code', async () => {
    const moi = await patron(), a = await ami(moi, '  Alice  '), code = await inviter(moi, 'Bob')
    const r = await demander('GET', '/v1/amis', { jeton: moi.jeton })
    expect(r.x).toMatchObject({ comptes: [{ id: a.compte.id, surnom: 'Alice', appareils: 1 }], invitations: [{ surnom: 'Bob', expireLe: temps + DUREES.invitation }] })
    expect(JSON.stringify(r.x)).not.toContain(code)
    expect((await demander('DELETE', `/v1/amis/invitations/${r.x.invitations[0].id}`, { jeton: moi.jeton })).statut).toBe(200)
    expect((await demander('POST', '/v1/inscription', { corps: { invitation: code, secours: nouveauCode('secours'), accord: 1 } })).statut).toBe(403)
  })
  it('refait un code de secours perdu : l’ancien et tous les téléphones de cet ami sont coupés, pas ceux des autres', async () => {
    const moi = await patron(), a = await ami(moi, 'A'), b = await ami(moi, 'B'), neuf = nouveauCode('secours')
    expect((await demander('POST', `/v1/amis/comptes/${a.compte.id}/secours`, { jeton: moi.jeton, corps: { secours: neuf } })).statut).toBe(200)
    expect((await demander('GET', '/v1/compte', { jeton: a.jeton })).statut).toBe(401)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: a.secours } })).statut).toBe(403)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: neuf } })).x.compte).toEqual(a.compte)
    for (const s of [b, moi]) expect((await demander('GET', '/v1/compte', { jeton: s.jeton })).statut).toBe(200)
  })
  it('retire un ami, mais jamais son propre compte par ce chemin', async () => {
    const moi = await patron(), a = await ami(moi, 'A')
    expect((await demander('DELETE', `/v1/amis/comptes/${moi.compte.id}`, { jeton: moi.jeton })).statut).toBe(404)
    expect((await demander('POST', `/v1/amis/comptes/${moi.compte.id}/secours`, { jeton: moi.jeton, corps: { secours: nouveauCode('secours') } })).statut).toBe(404)
    expect((await demander('DELETE', `/v1/amis/comptes/${a.compte.id}`, { jeton: moi.jeton })).statut).toBe(200)
    expect(await traces(a.compte.id)).toEqual({ compte: [], appareils: [], acces: [] })
    expect((await demander('GET', '/v1/compte', { jeton: moi.jeton })).statut).toBe(200)
  })
  it('refuse un surnom vide ou trop long, et ne double pas une invitation renvoyée', async () => {
    const moi = await patron(), invitation = nouveauCode('invitation')
    for (const surnom of ['', '   ', 'x'.repeat(31), 5, null]) expect((await demander('POST', '/v1/amis/invitations', { jeton: moi.jeton, corps: { surnom, invitation } })).statut).toBe(400)
    for (let i = 0; i < 2; i++) await demander('POST', '/v1/amis/invitations', { jeton: moi.jeton, corps: { surnom: 'A', invitation } })
    expect(await compter('invitations')).toBe(1)
  })
})

describe('les demandes', () => {
  it('l’entrée du Worker n’exporte que lui-même, sinon Cloudflare refuse de démarrer', async () => {
    expect(Object.keys(await import('./src/index'))).toEqual(['default'])
  })
  it('n’accepte que l’adresse de l’app', async () => {
    const ok = await demander('GET', '/v1/etat')
    expect(ok).toMatchObject({ statut: 200, x: { ok: true, partageVersionne: true } })
    expect(ok.entetes.get('Access-Control-Allow-Origin')).toBe(ORIGINE)
    const non = await demander('GET', '/v1/etat', { origine: 'https://ailleurs.example' })
    expect(non.statut).toBe(403)
    expect(non.entetes.get('Access-Control-Allow-Origin')).toBeNull()
    const avant = await demander('OPTIONS', '/v1/compte', { entetes: { 'Access-Control-Request-Method': 'DELETE' } })
    expect(avant).toMatchObject({ statut: 204, x: null })
    expect(avant.entetes.get('Access-Control-Allow-Headers')).toContain('Authorization')
  })
  it('refuse proprement ce qui est mal formé, sans compter un essai', async () => {
    for (const corps of ['pas du json', '[]', 'null', '{}', { secours: 5 }, { secours: 'ABCD' }, { secours: 'U'.repeat(24) }, { secours: "' OR 1=1 --" }]) expect((await demander('POST', '/v1/connexion', { corps })).statut).toBe(400)
    expect((await demander('POST', '/v1/connexion', { corps: { secours: 'x'.repeat(5000) } })).statut).toBe(400)
    expect((await demander('POST', '/v1/connexion', { corps: '{}', entetes: { 'Content-Type': 'text/plain' } })).statut).toBe(400)
    expect((await demander('GET', '/v1/rien')).statut).toBe(404)
    expect((await demander('PUT', '/v1/compte')).statut).toBe(405)
    expect(await compter('essais')).toBe(0)
  })
  it('chaque nuit, ce qui est expiré s’en va', async () => {
    const moi = await patron()
    await inviter(moi, 'A')
    await demander('POST', '/v1/connexion', { corps: { secours: nouveauCode('secours') } })
    await serveur.scheduled(null, env)
    expect(await Promise.all(['essais', 'invitations', 'appareils'].map(compter))).toEqual([1, 1, 1])
    temps += DUREES.appareil
    await serveur.scheduled(null, env)
    expect(await Promise.all(['essais', 'invitations', 'appareils', 'comptes'].map(compter))).toEqual([0, 0, 0, 1])
  })
})
