import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CORPS_MUSCLES } from './corps-muscles'
import { MUSCLES, PRECISIONS, type Muscle, type Precision } from './donnees/exercices'
import { familleDe, muscleTouche } from './toucher-muscle'

const vues = Object.entries(CORPS_MUSCLES).flatMap(([p, c]) => (['face', 'dos'] as const).map((k) => ({ p, k, v: c[k] })))

describe('le corps de « Par muscle »', () => {
  it('a ses images, pour les deux personnages', () => {
    for (const { p, k } of vues) expect(existsSync(`public/muscles-${p}-${k}.webp`), `${p} ${k}`).toBe(true)
  })
  it('montre chaque famille et chaque partie, de face ou de dos', () => {
    for (const p of ['homme', 'femme'] as const) {
      const vus = [...Object.keys(CORPS_MUSCLES[p].face.formes), ...Object.keys(CORPS_MUSCLES[p].dos.formes)]
      for (const x of Object.keys(PRECISIONS)) expect(vus, `${p} ${x}`).toContain(x)
      for (const m of Object.keys(MUSCLES) as Muscle[]) expect(vus.some((x) => familleDe(x as Muscle | Precision) === m), `${p} ${m}`).toBe(true)
    }
  })
  it('reconnaît le muscle sous le doigt, dans toute sa forme', () => {
    for (const { p, k, v } of vues) for (const [x, d] of Object.entries(v.formes)) {
      const formes = d.slice(1, -1).split('ZM').map((f) => f.split('L').map((q) => q.split(' ').map(Number)))
      // chaque point du contour, à peine hors ou dans la forme : c'est elle, ou sa voisine collée
      for (const f of formes) {
        const n = f.filter(([a, b]) => muscleTouche(v, a, b, 1) === familleDe(x as Muscle | Precision)).length
        expect(n / f.length, `${p} ${k} ${x}`).toBeGreaterThan(0.6)
      }
    }
  })
  it('un petit muscle se touche aussi juste à côté, mais pas dans le vide', () => {
    const v = CORPS_MUSCLES.homme.face
    expect(muscleTouche(v, 10, 360, 60)).toBe('avantbras')
    expect(muscleTouche(v, 10, 360, 5)).toBeNull()
    // la tête n'est pas un muscle
    expect(muscleTouche(v, v.taille[0] / 2, 60, 60)).toBeNull()
  })
})
