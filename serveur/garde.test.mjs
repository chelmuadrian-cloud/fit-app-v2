import { expect, it } from 'vitest'
import { verifierBase, verifierRetour } from './garde.mjs'

it('SEC-05 — exige une réponse positive pour la bonne base et la juridiction eu', async () => {
  const attendu = { uuid: 'fictive', jurisdiction: 'eu' }
  for (const result of [null, {}, { uuid: 'fictive' }, { ...attendu, jurisdiction: 'autre' }, { ...attendu, uuid: 'autre' }]) {
    await expect(verifierBase(Response.json({ success: true, result }), attendu.uuid)).rejects.toThrow()
  }
  for (const x of [Response.json({ success: false, result: attendu }), Response.json({ success: true, result: attendu }, { status: 503 })]) {
    await expect(verifierBase(x, attendu.uuid)).rejects.toThrow()
  }
  await verifierBase(Response.json({ success: true, result: attendu }), attendu.uuid)
})
it('DEP-01 — bloque avant migration si la récupération n’est pas confirmée', () => {
  for (const info of [null, {}, { bookmark: '' }, { bookmark: 1 }]) expect(() => verifierRetour(info)).toThrow()
  verifierRetour({ bookmark: 'reprise-fictive' })
})
