import { describe, expect, it } from 'vitest'
import { CADRAGES, cadrageVisage, cadrePortrait, morceau } from './ecrans/Portrait'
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
    for (const c of [CADRAGES.corps, cadrageVisage('h', 'salle'), cadrageVisage('f', 'salle')]) {
      const { decor, sujet } = cadrePortrait(c, 350, 205, 2)
      expect(sujet.rect).toEqual(morceau(c, 350, 205))
      expect(sujet.rect).toEqual(decor)
      expect([sujet.l, sujet.h]).toEqual([700, 410])
    }
  })
  // Enveloppes observées sur les rendus de l'atelier, du haut de la tête
  // au dernier point de contact avec le terrain, matériel compris.
  it.each([
    ['velo', 394, 340, 390, 966, 1104],
    ['basket', 394, 396, 456, 814, 1146],
    ['foot', 382, 366, 426, 776, 1184],
    ['unihockey', 118, 434, 484, 748, 1296],
    ['course', 442, 346, 410, 810, 1082],
    ['raquettes', 428, 358, 422, 756, 1166],
    ['autre', 452, 334, 402, 736, 1118],
  ] as const)('garde le geste et le matériel en entier en %s', (lieu, gauche, teteH, teteF, droite, bas) => {
    for (const perso of ['h', 'f'] as const) {
      for (const [l, h] of [[286, 86], [351, 128], [351, 182], [378, 340], [310, 550], [1080, 800]]) {
        const { decor, sujet } = cadrePortrait(CADRAGES.corps, l, h, 3, { lieu, geste: '' }, perso)
        const [x, y, largeur, hauteur] = sujet.rect
        expect(x).toBeLessThan(gauche)
        expect(x + largeur).toBeGreaterThan(droite)
        expect(y).toBeLessThan(perso === 'f' ? teteF : teteH)
        expect(y + hauteur).toBeGreaterThan(bas)
        expect(Math.abs(sujet.l - sujet.h * largeur / hauteur)).toBeLessThan(1.5)
        expect(sujet.l * sujet.h).toBeLessThan(702000)
        expect(decor[0]).toBeGreaterThanOrEqual(0)
        expect(decor[1]).toBeGreaterThanOrEqual(0)
        expect(decor[0] + decor[2]).toBeLessThanOrEqual(DECOR.l)
        expect(decor[1] + decor[3]).toBeLessThanOrEqual(DECOR.h)
      }
    }
  })
  it('respecte une pose choisie et les vignettes même sur un terrain de sport', () => {
    for (const c of [CADRAGES.corps, cadrageVisage('f', 'velo')]) {
      const vue = cadrePortrait(c, 350, 130, 2)
      expect(cadrePortrait(c, 350, 130, 2, { lieu: 'velo', geste: 'droit' }, 'f')).toEqual(vue)
      expect(cadrePortrait(c, 350, 130, 2, { lieu: 'salle', geste: 'squat' }, 'f')).toEqual(vue)
    }
  })
  // Repères mesurés sur les rendus debout (yeux en hauteur, largeur du visage).
  it.each([
    ['salle', 396, 455, 72, 65],
    ['basket', 390, 449, 73, 66],
    ['velo', 417, 471, 65, 59],
  ] as const)('aligne les yeux et la taille du visage dans les ronds en %s', (lieu, yeuxH, yeuxF, largeurH, largeurF) => {
    const rang = (p: 'h' | 'f', yeux: number, largeur: number) => {
      const { rect, l, h } = cadrePortrait(cadrageVisage(p, lieu), 52, 52, 2.5).sujet
      expect([l, h]).toEqual([130, 130])
      return { y: (yeux - rect[1]) * 52 / rect[3], l: largeur * 52 / rect[2] }
    }
    const a = rang('h', yeuxH, largeurH), b = rang('f', yeuxF, largeurF)
    expect(Math.abs(a.y - b.y)).toBeLessThan(1)
    expect(Math.abs(a.l - b.l)).toBeLessThan(1)
    expect(Math.abs(a.y - 21)).toBeLessThan(1)
  })
})
