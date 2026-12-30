import { describe, expect, it } from 'vitest'
import { CADRAGES, cadrePortrait, morceau } from './ecrans/Portrait'
import { DECOR } from './atelier'

describe('le cadrage des portraits', () => {
  it.each([[320, 185], [360, 240], [385, 306], [400, 505], [620, 310]])('garde la silhouette en boutique sur %i × %i', (l, h) => {
    const { decor, sujet } = cadrePortrait(CADRAGES.plein, l, h, 3)
    expect(decor[0]).toBeGreaterThanOrEqual(0)
    expect(decor[1]).toBeGreaterThanOrEqual(0)
    expect(decor[0] + decor[2]).toBeLessThanOrEqual(DECOR.l)
    expect(decor[1] + decor[3]).toBeLessThanOrEqual(DECOR.h)
    expect(sujet.rect[3]).toBeGreaterThanOrEqual(1000)
    expect(sujet.l / sujet.h).toBeCloseTo(sujet.rect[2] / sujet.rect[3], 2)
    expect(sujet.l * sujet.h).toBeLessThan(702000)
  })
  it('préserve le cadrage de la salle et des amis', () => {
    for (const c of [CADRAGES.corps, CADRAGES.visage]) {
      const { decor, sujet } = cadrePortrait(c, 350, 205, 2)
      expect(sujet.rect).toEqual(morceau(c, 350, 205))
      expect(sujet.rect).toEqual(decor)
      expect([sujet.l, sujet.h]).toEqual([700, 410])
    }
  })
})
