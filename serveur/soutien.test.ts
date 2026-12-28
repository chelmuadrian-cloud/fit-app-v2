import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { nouveauCode } from '../src/compte/codes'
import { ecrireNumero, lireNumero } from '../src/compte/soutien'
import { demarrer, ORIGINE, vider } from './local'
import serveur, { type Env } from './src/comptes'

const ADMIN = nouveauCode('invitation')
let env: Env, fermer: () => Promise<void>
beforeAll(async () => { ({ env, fermer } = await demarrer(ADMIN)) }, 60_000)
afterAll(() => fermer())
beforeEach(() => vider(env))
async function demander(jeton: string | null, methode: string, corps?: object, chemin = '/v1/soutien'): Promise<{ statut: number; x: any }> {
  const r = await serveur.fetch(new Request(`https://s.example${chemin}`, { method: methode, ...(corps && { body: JSON.stringify(corps) }), headers: { Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.9', ...(corps && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }) } }), env)
  return { statut: r.status, x: await r.json() }
}
const entrer = async (invitation: string) => (await demander(null, 'POST', { invitation, secours: nouveauCode('secours'), accord: 3 }, '/v1/inscription')).x.jeton as string

describe('soutenir l’app', () => {
  it('l’administrateur écrit le numéro, les comptes le lisent, personne d’autre', async () => {
    const moi = await entrer(ADMIN), code = nouveauCode('invitation')
    await demander(moi, 'POST', { surnom: 'Léa', invitation: code }, '/v1/cercle/invitations')
    const lea = await entrer(code)
    expect((await demander(lea, 'GET')).x).toEqual({ numero: null })
    expect((await demander(moi, 'POST', { numero: '+41 79 000 00 00' })).x).toEqual({ numero: '0790000000' })
    expect((await demander(lea, 'GET')).x).toEqual({ numero: '0790000000' })
    expect((await demander(null, 'GET')).statut).toBe(401)
    expect(await demander(lea, 'POST', { numero: '079 111 11 11' })).toMatchObject({ statut: 403 })
    expect(await demander(lea, 'DELETE')).toMatchObject({ statut: 403 })
    expect((await demander(moi, 'POST', { numero: 'pas un numéro' })).statut).toBe(400)
    expect((await demander(lea, 'GET')).x).toEqual({ numero: '0790000000' })
    expect((await demander(moi, 'DELETE')).x).toEqual({ numero: null })
    expect((await demander(lea, 'GET')).x).toEqual({ numero: null })
  })
  it('lit un numéro écrit de plusieurs façons', () => {
    for (const x of ['079 000 00 00', '0790000000', '+41 79 000 00 00', '0041790000000', '+41 (0)79 000 00 00', '079/000.00.00']) expect(lireNumero(x), x).toBe('0790000000')
    for (const x of ['', '079 000 00', '022 000 00 00', '+33 6 00 00 00 00', '079 000 00 00 0', 'abc', null, 79]) expect(lireNumero(x), String(x)).toBeNull()
    expect(ecrireNumero('0790000000')).toBe('079 000 00 00')
  })
})
