import { afterEach, expect, it, vi } from 'vitest'
import { activation } from './enregistrer'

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
  expect(m.postMessage).toHaveBeenCalledExactlyOnceWith('installer')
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
