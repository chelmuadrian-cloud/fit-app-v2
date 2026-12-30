import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MACHINES, MONDE, rectDe } from './carte'
import { FINS, MACHINES_VIDES, morceaux, MOYENS, utiles, VILLE } from './images-carte'
import planche from './planche.json'

const la = (nom: string) => existsSync(`public/${nom}.webp`)
describe('les images de la carte', () => {
  it('sont toutes livrées, et couvrent toute la carte sans trou', () => {
    for (const g of [MOYENS, FINS]) {
      const l = morceaux(g, 0, 0, MONDE.l, MONDE.h)
      expect(l).toHaveLength(g.nx * g.ny)
      expect(l.filter(([n]) => !la(n))).toEqual([])
      expect(l.reduce((s, [, , , a, b]) => s + a * b, 0)).toBeCloseTo(MONDE.l * MONDE.h, 3)
    }
    expect([VILLE, MACHINES_VIDES, '3d/avion'].every(la)).toBe(true)
  })
  it('la vue d’ensemble arrive toujours en premier, et fait partie de l’app', () => {
    for (const px of [0.3, 0.72, 2.4]) expect(utiles(px, 900, 1300, 1400, 1700)[0]).toBe(VILLE)
    expect(utiles(0.3, 0, 0, MONDE.l, MONDE.h)).toHaveLength(2)
  })
  it('de près, seulement les morceaux qu’on regarde', () => {
    const l = utiles(2.4, 1500, 2000, 450, 600)
    expect(l.filter((n) => n.startsWith('carte/f-')).length).toBeLessThanOrEqual(9)
    expect(l.filter((n) => n.startsWith('carte/m-')).length).toBeLessThanOrEqual(4)
    // hors de la carte, rien à charger
    expect(morceaux(FINS, -500, -500, 300, 300)).toEqual([])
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
