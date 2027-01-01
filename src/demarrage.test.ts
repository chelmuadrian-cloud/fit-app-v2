import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { charger, VIDE } from './donnees/base'
import { actualiser } from './amis/cercle'
import { demarrer } from './synchro/moteur'
import { demarrerApp } from './demarrage'

vi.mock('./donnees/base', () => ({ charger: vi.fn(), VIDE: { profil: null, encours: null } }))
vi.mock('./amis/cercle', () => ({ actualiser: vi.fn(async () => {}) }))
vi.mock('./compte/client', () => ({ entretenir: vi.fn(async () => {}) }))
vi.mock('./compte/mes-avis', () => ({ envoyerEnAttente: vi.fn() }))
vi.mock('./nouveautes', () => ({ aMontrer: vi.fn(), derniereVue: vi.fn(), noterVue: vi.fn() }))
vi.mock('./ouverture', () => ({ direPret: vi.fn(), ouvertureFinie: Promise.resolve() }))
vi.mock('./synchro/moteur', () => ({ demarrer: vi.fn(() => vi.fn()) }))

const ecran = () => ({ afficher: vi.fn(), lire: () => VIDE, relire: vi.fn(), erreur: vi.fn(), nouveaute: vi.fn() })
beforeEach(() => {
  const page = new EventTarget()
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page))
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page))
})
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

it('ARCH-04 — une lecture impossible reste en récupération sans envoi', async () => {
  vi.mocked(charger).mockRejectedValueOnce(new Error())
  const vue = ecran(), fin = demarrerApp(vue)
  await Promise.resolve()
  expect(vue.erreur).toHaveBeenCalledOnce()
  expect(actualiser).not.toHaveBeenCalled()
  expect(demarrer).not.toHaveBeenCalled()
  fin()
})

it('ARCH-04 — une ouverture annulée ne laisse pas de synchronisation ni de minuterie', async () => {
  vi.mocked(charger).mockResolvedValue(VIDE)
  const vue = ecran()
  demarrerApp(vue)()
  await Promise.resolve()
  expect(vue.afficher).not.toHaveBeenCalled()
  const fin = demarrerApp(vue)
  await Promise.resolve()
  expect(vue.afficher).toHaveBeenCalledWith(VIDE)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(actualiser).toHaveBeenCalledTimes(2)
  fin()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(actualiser).toHaveBeenCalledTimes(2)
  expect(demarrer).toHaveBeenCalledOnce()
})
