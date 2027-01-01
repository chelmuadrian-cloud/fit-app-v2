import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'
import { apresEcritures, ecrireCle, enFile } from '../donnees/base'
import { activation, apresControle, avantInstallation } from './enregistrer'

function preparer() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const afficher = vi.fn(), recharger = vi.fn(), postMessage = vi.fn()
  const version = { state: 'installed', postMessage } as unknown as ServiceWorker
  const maj = activation(afficher, recharger)
  return { ...maj, installer: () => maj.installer(version), afficher, recharger, postMessage }
}

afterEach(() => { vi.useRealTimers() })

it('réagit tout de suite, ignore le double appui et garde le retour visible si l’activation est rapide', () => {
  const m = preparer()
  m.installer()
  m.installer()
  expect(m.afficher).toHaveBeenCalledWith('installation')
  expect(m.postMessage).toHaveBeenCalledExactlyOnceWith('installer-verifie')
  vi.advanceTimersByTime(100)
  m.activee()
  m.activee()
  vi.advanceTimersByTime(449)
  expect(m.recharger).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(m.recharger).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('permet de réessayer après une attente et recharge dès que l’activation lente aboutit', () => {
  const m = preparer()
  m.installer()
  vi.advanceTimersByTime(15000)
  expect(m.afficher).toHaveBeenLastCalledWith('attente')
  expect(m.recharger).not.toHaveBeenCalled()
  m.installer()
  expect(m.postMessage).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(1000)
  m.activee()
  expect(m.recharger).toHaveBeenCalledOnce()
})

it('permet de réessayer après un échec et annule le délai en quittant', () => {
  const m = preparer()
  m.postMessage.mockImplementationOnce(() => { throw new Error() })
  m.installer()
  expect(m.afficher).toHaveBeenLastCalledWith('erreur')
  m.installer()
  expect(m.afficher).toHaveBeenLastCalledWith('installation')
  m.arreter()
  expect(vi.getTimerCount()).toBe(0)
})

it('SYNC-03 — une écriture lente puis une séance ouverte empêchent le rechargement', async () => {
  globalThis.indexedDB = new IDBFactory()
  const recharger = vi.fn(), phase = vi.fn()
  let finir!: () => void
  const action = enFile(() => new Promise<void>((ok) => { finir = ok }))
  const controle = apresControle(recharger, phase)
  await Promise.resolve()
  const enCours = ecrireCle('encours', { id: 'a' })
  expect(recharger).not.toHaveBeenCalled()
  finir()
  await Promise.all([action, controle, enCours])
  expect(recharger).not.toHaveBeenCalled()
  expect(phase).toHaveBeenCalledWith('seance')
  await ecrireCle('encours', null)
  await apresControle(recharger, phase)
  expect(recharger).toHaveBeenCalledOnce()
})

it('SYNC-03 — un geste arrivé pendant le contrôle impose une deuxième lecture', async () => {
  globalThis.indexedDB = new IDBFactory()
  let n = 0
  const resultat = await apresEcritures(async () => {
    if (++n === 1) void ecrireCle('encours', { id: 'b' })
    return n
  })
  expect(resultat).toBe(2)
  expect(await Promise.all([avantInstallation(), avantInstallation()])).toEqual(['seance', 'seance'])
})

it('SYNC-03 — une lecture impossible ne donne jamais le feu vert', async () => {
  vi.stubGlobal('indexedDB', { open() { throw new Error('lecture impossible') } })
  try { expect(await avantInstallation()).toBe('erreur') }
  finally { vi.unstubAllGlobals() }
})
