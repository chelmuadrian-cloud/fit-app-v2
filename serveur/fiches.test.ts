/** Les fiches synchronisées, avec une vraie base D1 locale. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { nouveauCode } from '../src/compte/codes'
import { demarrer, ORIGINE, vider } from './local'
import serveur, { type Env } from './src/comptes'
import { VERSIONS_JOURS } from './src/fiches'

const ADMIN = nouveauCode('invitation'), J = 86_400_000
let env: Env, fermer: () => Promise<void>, temps = Date.parse('2027-02-01T08:00:00Z')
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => { vi.spyOn(Date, 'now').mockImplementation(() => temps); await vider(env) })
afterEach(() => { vi.restoreAllMocks() })

type Qui = { jeton: string; id: string }
async function demander(q: Qui | null, methode: string, chemin: string, corps?: object): Promise<{ statut: number; x: any }> {
  const r = await serveur.fetch(new Request(`https://s.example${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps) }), headers: { Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.1', ...(corps && { 'Content-Type': 'application/json' }), ...(q && { Authorization: `Bearer ${q.jeton}` }) } }), env)
  return { statut: r.status, x: await r.json() }
}
async function compte(accord = 2): Promise<Qui> {
  const invitation = nouveauCode('invitation'), id = crypto.randomUUID()
  const { empreinte } = await import('./src/comptes')
  await env.BASE.prepare('INSERT INTO invitations (id, empreinte, surnom, cree_le, expire_le) VALUES (?, ?, ?, ?, ?)').bind(id, await empreinte('invitation', invitation), 'X', temps, temps + J).run()
  const r = await demander(null, 'POST', '/v1/inscription', { invitation, secours: nouveauCode('secours'), accord })
  return { jeton: r.x.jeton, id: r.x.compte.id }
}
const f = (cle: string, contenu: unknown, base = 0, x: object = {}) => ({ cle, base, le: temps, format: 10, contenu: contenu === null ? null : JSON.stringify(contenu), ...x })
const envoyer = (q: Qui, fiches: object[], x: object = {}) => demander(q, 'POST', '/v1/fiches', { compte: q.id, fiches, ...x })
const lire = async (q: Qui, depuis = 0) => (await demander(q, 'GET', `/v1/fiches?compte=${q.id}&depuis=${depuis}`)).x
const versions = async (q: Qui) => (await demander(q, 'GET', `/v1/versions?compte=${q.id}`)).x.versions

describe('envoyer et lire', () => {
  it('garde, numérote et rend dans l’ordre, sans rien changer au contenu', async () => {
    const a = await compte()
    const r = await envoyer(a, [f('seance/un', { nom: 'É « ’ " \\ 💪', n: 1.5 }), f('programme/p', { x: null })])
    expect(r).toMatchObject({ statut: 200, x: { de: 0, a: 2, acceptees: [{ cle: 'seance/un', rev: 1 }, { cle: 'programme/p', rev: 2 }], conflits: [] } })
    const l = await lire(a)
    expect(l.fiches.map((x: any) => [x.cle, x.rev, JSON.parse(x.contenu)])).toEqual([['seance/un', 1, { nom: 'É « ’ " \\ 💪', n: 1.5 }], ['programme/p', 2, { x: null }]])
    expect(await lire(a, 1)).toMatchObject({ fiches: [{ cle: 'programme/p' }], suite: false, jusqua: 2 })
    expect(await lire(a, 2)).toMatchObject({ fiches: [], jusqua: 2 })
  })
  it('refuse d’écraser une version que le téléphone n’a pas vue, et rend la sienne', async () => {
    const a = await compte()
    await envoyer(a, [f('seance/un', { v: 1 })])
    expect((await envoyer(a, [f('seance/un', { v: 2 }, 1)])).x.acceptees).toEqual([{ cle: 'seance/un', rev: 2 }])
    const r = await envoyer(a, [f('seance/un', { v: 3 }, 1), f('seance/deux', { v: 1 })])
    expect(r.x.acceptees).toEqual([{ cle: 'seance/deux', rev: 4 }])
    expect(r.x.conflits).toMatchObject([{ cle: 'seance/un', rev: 2, contenu: '{"v":2}' }])
    expect((await lire(a)).fiches.map((x: any) => x.contenu)).toEqual(['{"v":2}', '{"v":1}'])
  })
  it('deux téléphones en même temps : un seul gagne', async () => {
    const a = await compte()
    await envoyer(a, [f('seance/un', { v: 0 })])
    const l = await Promise.all(Array.from({ length: 6 }, (_, i) => envoyer(a, [f('seance/un', { v: i + 1 }, 1)])))
    expect(l.filter((r) => r.x.acceptees.length)).toHaveLength(1)
    expect(l.filter((r) => r.x.conflits.length)).toHaveLength(5)
  })
  it('une app plus ancienne n’écrase pas une fiche écrite par une app plus récente', async () => {
    const a = await compte()
    await envoyer(a, [f('programme/p', { neuf: 1 }, 0, { format: 11 })])
    expect((await envoyer(a, [f('programme/p', {}, 1, { format: 10 })])).x.conflits).toMatchObject([{ cle: 'programme/p', format: 11 }])
  })
  it('une horloge en avance ne gagne pas toujours : la date est ramenée à maintenant', async () => {
    const a = await compte()
    await envoyer(a, [f('seance/un', {}, 0, { le: temps + 400 * J })])
    expect((await lire(a)).fiches[0].le).toBe(temps)
  })
  it('rend tout par pages, sans trou ni doublon', async () => {
    const a = await compte()
    for (let k = 0; k < 3; k++) await envoyer(a, Array.from({ length: 90 }, (_, i) => f(`seance/${k}-${i}`, { k, i })))
    const tout: string[] = []
    let depuis = 0, pages = 0
    for (let suite = true; suite; pages++) { const l = await lire(a, depuis); tout.push(...l.fiches.map((x: any) => x.cle)); depuis = l.jusqua; suite = l.suite }
    expect([tout.length, new Set(tout).size, pages]).toEqual([270, 270, 3])
  })
  it('refuse ce qui est mal formé, et n’écrit rien', async () => {
    const a = await compte()
    for (const x of [f('autre/x', {}), f('seance/', {}), f('reglage/inconnu', {}), f('reglage/sport/x', {}), { ...f('seance/a', {}), le: 'hier' }, { ...f('seance/a', {}), contenu: 5 }, { ...f('seance/a', {}), base: -1 }, { ...f('seance/a', {}), contenu: 'x'.repeat(200_001) }, null, f('seance/a\n', {})]) {
      expect((await envoyer(a, [x as object])).statut, JSON.stringify(x)?.slice(0, 60)).toBe(400)
    }
    expect((await envoyer(a, [f('seance/a', {}), f('seance/a', {})])).statut).toBe(400)
    expect((await envoyer(a, Array.from({ length: 101 }, (_, i) => f(`seance/${i}`, {})))).statut).toBe(400)
    expect((await lire(a)).fiches).toEqual([])
  })
})

describe('récupérer', () => {
  it('DATA-06 — la date et l’identifiant de reprise sont contrôlés ensemble, sur le compte demandé', async () => {
    const a = await compte(), b = await compte(), id = crypto.randomUUID()
    const lire = (parametres: string, compte = a.id) => demander(a, 'GET', `/v1/versions?compte=${compte}&${parametres}`)
    for (const p of ['gardeLe=1', `apres=${id}`, 'gardeLe=1&apres=', 'gardeLe=1&apres=incomplet', `gardeLe=-1&apres=${id}`, `gardeLe=hier&apres=${id}`]) {
      expect((await lire(p)).statut).toBe(400)
    }
    expect((await lire(`gardeLe=${temps}&apres=${id}`, b.id)).statut).toBe(409)
  })
  it('une séance supprimée est marquée partout et reste récupérable 30 jours', async () => {
    const a = await compte()
    await envoyer(a, [f('seance/un', { v: 1 })])
    await envoyer(a, [f('seance/un', null, 1)])
    expect((await lire(a, 1)).fiches).toMatchObject([{ cle: 'seance/un', contenu: null, rev: 2 }])
    expect(await versions(a)).toMatchObject([{ cle: 'seance/un', contenu: '{"v":1}', raison: 'supprimee' }])
    // le jeton d'une heure n'est pas le sujet ici
    await env.BASE.prepare('UPDATE appareils SET jeton_fin = ?1, expire_le = ?1').bind(temps + 99 * J).run()
    temps += VERSIONS_JOURS * J - 1000
    await serveur.scheduled(null, env)
    expect(await versions(a)).toHaveLength(1)
    temps += 2000
    expect(await versions(a)).toHaveLength(0)
    await serveur.scheduled(null, env)
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM versions').first<{ n: number }>())!.n).toBe(0)
    // la marque de suppression, elle, reste : un vieux téléphone ne la fera pas revenir
    expect((await lire(a)).fiches).toMatchObject([{ contenu: null }])
    expect((await envoyer(a, [f('seance/un', { v: 1 }, 1)])).x.conflits).toHaveLength(1)
  })
  it('garde ce qu’un conflit remplace, des deux côtés, et une seule fois', async () => {
    const a = await compte(), id = crypto.randomUUID()
    await envoyer(a, [f('seance/un', { v: 'serveur' }), f('reglage/profil', { v: 1 })])
    await envoyer(a, [f('seance/un', { v: 'téléphone' }, 1, { archiver: true }), f('reglage/profil', { v: 2 }, 2, { archiver: true })])
    for (let i = 0; i < 2; i++) expect((await envoyer(a, [], { versions: [{ id, cle: 'seance/deux', le: temps, format: 10, contenu: '{"v":"perdue"}' }] })).x.versions).toEqual([id])
    expect((await versions(a)).map((x: any) => [x.cle, x.contenu, x.raison]).sort()).toEqual([['seance/deux', '{"v":"perdue"}', 'remplacee'], ['seance/un', '{"v":"serveur"}', 'remplacee']])
    // une modification ordinaire n'archive rien
    await envoyer(a, [f('seance/un', { v: 3 }, 3)])
    expect(await versions(a)).toHaveLength(2)
  })
})

describe('l’accord', () => {
  it('sans accord pour la synchronisation, rien ne s’envoie ni ne se lit', async () => {
    const a = await compte(1)
    for (const r of [await envoyer(a, [f('seance/un', {})]), await demander(a, 'GET', `/v1/fiches?compte=${a.id}`), await demander(a, 'GET', `/v1/versions?compte=${a.id}`), await demander(a, 'POST', '/v1/compte/corps', { oui: true })]) expect(r).toMatchObject({ statut: 403, x: { erreur: 'accord' } })
    expect((await demander(a, 'POST', '/v1/compte/accord', { accord: 2 })).x).toEqual({ accord: 2 })
    expect((await envoyer(a, [f('seance/un', {})])).statut).toBe(200)
    await demander(a, 'POST', '/v1/compte/accord', { accord: 1 })
    expect((await envoyer(a, [])).statut).toBe(200)
  })
  it('l’âge, la taille et le poids ne sont acceptés qu’après un oui, et s’effacent aussitôt après un non', async () => {
    const a = await compte(), corps = [f('corps/profil', { taille: 178 }), f('pesee/2027-02-01', { kg: 70 }), f('seance/un', {})]
    const r = await envoyer(a, corps, { versions: [{ id: crypto.randomUUID(), cle: 'pesee/2027-01-01', le: temps, format: 10, contenu: '{"kg":71}' }] })
    expect(r.x).toMatchObject({ acceptees: [{ cle: 'seance/un' }], conflits: [], corps: false })
    expect((await lire(a)).fiches).toHaveLength(1)
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM versions').first<{ n: number }>())!.n).toBe(0)
    await demander(a, 'POST', '/v1/compte/corps', { oui: true })
    expect((await envoyer(a, corps.slice(0, 2))).x).toMatchObject({ acceptees: [{}, {}], corps: true })
    await demander(a, 'POST', '/v1/compte/corps', { oui: false })
    const tout = JSON.stringify([(await env.BASE.prepare('SELECT * FROM fiches').all()).results, (await env.BASE.prepare('SELECT * FROM versions').all()).results])
    expect(tout).not.toMatch(/corps|pesee|178/)
    expect((await lire(a)).fiches).toHaveLength(1)
  })
})

describe('chacun chez soi', () => {
  it('ne lit, ne change et ne récupère que ses propres fiches', async () => {
    const a = await compte(), b = await compte()
    await envoyer(b, [f('seance/meme', { de: 'B' }), f('seance/partie', { de: 'B' })])
    await envoyer(b, [f('seance/partie', null, 2)])
    const avant = [await lire(b), await versions(b)]
    // le même identifiant chez A ne touche pas celui de B
    expect((await envoyer(a, [f('seance/meme', { de: 'A' }), f('seance/partie', null)])).x.acceptees).toHaveLength(2)
    await envoyer(a, [f('seance/meme', null, 1)])
    await envoyer(a, [], { versions: [{ id: avant[1][0].id, cle: 'seance/x', le: temps, format: 10, contenu: '{"de":"A"}' }] })
    await demander(a, 'POST', '/v1/compte/corps', { oui: false })
    expect([await lire(b), await versions(b)]).toEqual(avant)
    expect(JSON.stringify([await lire(a), await versions(a)])).not.toContain('"B')
    await demander(a, 'DELETE', '/v1/compte')
    expect([await lire(b), await versions(b)]).toEqual(avant)
  })
  it('un téléphone qui se trompe de compte n’écrit et ne lit rien', async () => {
    const a = await compte(), b = await compte()
    for (const dit of [b.id, undefined, '']) {
      expect((await demander(a, 'POST', '/v1/fiches', { compte: dit, fiches: [f('seance/un', {})] })).statut).toBe(409)
      expect((await demander(a, 'GET', `/v1/fiches?compte=${dit}`)).statut).toBe(409)
      expect((await demander(a, 'GET', `/v1/versions?compte=${dit}`)).statut).toBe(409)
    }
    expect((await env.BASE.prepare('SELECT COUNT(*) AS n FROM fiches').first<{ n: number }>())!.n).toBe(0)
  })
  it('supprimer son compte enlève aussi ses fiches et ses versions', async () => {
    const a = await compte()
    await envoyer(a, [f('seance/un', {}), f('seance/deux', {})])
    await envoyer(a, [f('seance/un', null, 1)])
    await demander(a, 'DELETE', '/v1/compte')
    for (const t of ['fiches', 'versions', 'comptes']) expect((await env.BASE.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())!.n, t).toBe(0)
  })
})
