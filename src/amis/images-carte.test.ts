import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { MACHINES, MONDE, rectDe } from './carte'
import { demander, image, MACHINES_VIDES, morceaux, quitter, utiles, VILLE } from './images-carte'
import planche from './planche.json'

const la = (nom: string) => existsSync(`public/${nom}.webp`)
it('réutilise les tuiles au retour, puis libère la mémoire après 30 s ou immédiatement si elle est limitée', async () => {
  vi.useFakeTimers()
  const fermer = vi.fn(), decoder = vi.fn(async () => ({ close: fermer }))
  vi.stubGlobal('createImageBitmap', decoder)
  vi.stubGlobal('fetch', async () => ({ ok: true, blob: async () => new Blob() }))
  vi.stubGlobal('navigator', { deviceMemory: 4 })
  try {
    const tuiles = morceaux(0, 0, MONDE.l, MONDE.h).map(([n]) => n)
    demander(tuiles)
    await vi.advanceTimersByTimeAsync(1)
    expect(decoder).toHaveBeenCalledTimes(20)
    quitter()
    expect(tuiles.filter(image)).toHaveLength(12)
    await vi.advanceTimersByTimeAsync(20_000)
    demander(tuiles.slice(0, 12))
    await vi.advanceTimersByTimeAsync(15_000)
    expect(tuiles.filter(image)).toHaveLength(12)
    expect(decoder).toHaveBeenCalledTimes(20)
    quitter()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(tuiles.filter(image)).toHaveLength(0)
    expect(fermer).toHaveBeenCalledTimes(20)
    vi.stubGlobal('navigator', { deviceMemory: 2 })
    demander(tuiles.slice(0, 1))
    await vi.advanceTimersByTimeAsync(1)
    quitter()
    expect(fermer).toHaveBeenCalledTimes(21)
  } finally {
    quitter()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})

describe('les images de la carte', () => {
  it('sont toutes livrées, et couvrent toute la carte sans trou', () => {
    const l = morceaux(0, 0, MONDE.l, MONDE.h)
    expect(new Set(l.map(([n]) => n)).size).toBe(20)
    expect(l.filter(([n]) => !la(n))).toEqual([])
    expect(l.reduce((s, [, , , a, b]) => s + a * b, 0)).toBeCloseTo(MONDE.l * MONDE.h, 3)
    expect([VILLE, MACHINES_VIDES, '3d/avion'].every(la)).toBe(true)
  })
  it('la vue d’ensemble arrive toujours en premier, et fait partie de l’app', () => {
    for (const px of [0.3, 0.72, 2.4]) expect(utiles(px, 900, 1300, 1400, 1700)[0]).toBe(VILLE)
    expect(utiles(0.3, 0, 0, MONDE.l, MONDE.h)).toHaveLength(2)
  })
  it('de près, seulement les morceaux qu’on regarde', () => {
    const l = utiles(2.4, 1500, 2000, 450, 600)
    expect(l.filter((n) => n.startsWith('carte/')).length).toBeLessThanOrEqual(4)
    expect(morceaux(-500, -500, 300, 300)).toEqual([])
    expect(morceaux(875, 818, 875, 818)).toEqual([['carte/fr-1-1', 875, 818, 875, 818]])
  })
  it('limite le poids du panorama et des détails à charger', () => {
    const poids = (n: string) => statSync('public/' + n + '.webp').size
    expect(poids(VILLE)).toBeLessThan(350_000)
    expect(morceaux(0, 0, MONDE.l, MONDE.h).reduce((s, [n]) => s + poids(n), 0)).toBeLessThan(1_500_000)
  })
  it('la planche connaît chaque machine, à sa place', () => {
    for (const q of MACHINES) {
      const p = (planche as Record<string, number[]>)[q.id], [x, y, l, h] = rectDe(q)
      expect(p, q.id).toHaveLength(8)
      expect(p[4] >= x && p[5] >= y && p[4] + p[6] <= x + l + 1 && p[5] + p[7] <= y + h + 1, q.id).toBe(true)
    }
    // les deux listes viennent du même calcul : une place changée oblige à refaire la planche
    expect(Object.keys(planche).sort()).toEqual([...MACHINES.map((q) => q.id), 'guirlandes'].sort())
    expect(readFileSync('src/amis/planche.json', 'utf8').length).toBeLessThan(4000)
  })
})

it('garde le panorama et les machines sans réseau, et télécharge les détails à la demande', async () => {
  const { A_LA_DEMANDE } = await import('../hors-ligne/modele')
  for (const nom of [VILLE, MACHINES_VIDES, '3d/avion']) expect(A_LA_DEMANDE.test('/' + nom + '.webp')).toBe(false)
  for (const [nom] of morceaux(0, 0, MONDE.l, MONDE.h)) expect(A_LA_DEMANDE.test('/' + nom + '.webp')).toBe(true)
})
