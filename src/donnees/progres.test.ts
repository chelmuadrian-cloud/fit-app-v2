import { describe, expect, it } from 'vitest'
import { avancement, corrigerSerie, enleverSerie, forceEstimee, mesures, points, records, suivis, texteMesure } from './progres'
import type { ExerciceFait, SeanceFaite } from './seance'
import { gains } from './boutique'
import { suiviCible } from './objectifs'
import { butGagne } from './trophees'

const J = 86_400_000
const normal = (x: string) => x.replace(/[\u00a0\u202f]/g, ' ')
const ex = (exercice: string, unite: ExerciceFait['unite'], ...s: [number | null, number][]): ExerciceFait => ({ exercice, nom: exercice, unite, series: s.map(([poids, nombre], i) => ({ poids, nombre, le: i + 1 })) })
const f = (id: string, jour: number, ...exercices: ExerciceFait[]): SeanceFaite => ({ id, seance: 's', nom: 'S', debut: jour * J, fin: jour * J + 1, ressenti: null, exercices })
const h = [
  f('b', 5, ex('squat', 'rep', [65, 5], [60, 10]), ex('tractions', 'rep', [null, 7], [null, 5])),
  f('a', 1, ex('squat', 'rep', [60, 10], [60, 8]), ex('gainage', 's', [null, 40])),
  f('c', 9, ex('squat', 'rep', [65, 5])),
]

describe('progrès', () => {
  it.each([597, 598, 599, 600])('SPORT-05 — objectif, trophée et points vélo à %i secondes', (s) => {
    const h = [{ ...f('velo', 1, ex('velo', 's', [null, s])), seance: 'cardio' }]
    const but = { quoi: 'velo-min' as const, valeur: 10, depart: 0 }
    expect(avancement(but, h).atteint).toBe(s / 60)
    expect(suiviCible(but, h, []).atteint).toBe(s >= 600)
    expect(!!butGagne(but, [], h, [])).toBe(s >= 600)
    expect(gains(h).get('velo')!.total > 0).toBe(s >= 600)
  })
  it('range par exercice, le plus récent en premier, séances dans l’ordre', () => {
    const s = suivis(h)
    expect(s.map((x) => x.id)).toEqual(['squat', 'tractions', 'gainage'])
    expect(s[0].seances.map((x) => x.seance)).toEqual(['a', 'b', 'c'])
    expect([mesures(s[0]), mesures(s[1])]).toEqual([['poids', 'volume', 'force'], ['nombre', 'total']])
  })
  it('calcule poids, volume et force estimée', () => {
    const s = suivis(h)[0]
    expect(points(s, 'poids').map((p) => p.valeur)).toEqual([60, 65, 65])
    expect(points(s, 'volume').map((p) => p.valeur)).toEqual([1080, 925, 325])
    expect(points(s, 'force').map((p) => p.valeur)).toEqual([80, 80, 65 * (1 + 5 / 30)])
    expect(forceEstimee(100, 1)).toBe(100)
    expect(normal(texteMesure(75.83, 'force', s))).toBe('76 kg')
  })
  it('donne les records avec leur première date', () => {
    const r = records(suivis(h)[0])
    expect(r.map((x) => [x.nom, normal(x.valeur), x.le / J])).toEqual([
      ['Poids le plus lourd', '65 kg × 5', 5], ['Plus de répétitions', '10 rép. à 60 kg', 1], ['Meilleur volume', expect.stringMatching(/^1.?080 kg$/), 1], ['Force estimée', '80 kg', 1],
    ])
    expect(records(suivis(h)[1]).map((x) => normal(x.valeur))).toEqual(['7 rép.', '12 rép.'])
  })
  it('ignore les séances sans poids noté dans le graphique', () => {
    const s = suivis([...h, f('d', 12, ex('squat', 'rep', [null, 8]))])[0]
    expect(points(s, 'poids')).toHaveLength(3)
    expect(s.seances).toHaveLength(4)
  })
  it('situe par rapport au but', () => {
    expect(avancement({ quoi: 'tractions', valeur: 10 }, h)).toEqual({ atteint: 7, part: 0.7, texte: '7 sur 10 répétitions' })
    expect(avancement({ quoi: 'squat', valeur: 60 }, h).part).toBe(1)
    expect(avancement({ quoi: 'pompes', valeur: 20 }, h).atteint).toBe(0)
  })
  it('corrige et enlève sans toucher à l’original', () => {
    const avant = structuredClone(h[0])
    expect(corrigerSerie(h[0], 0, 1, { poids: 62.5 }).exercices[0].series[1]).toMatchObject({ poids: 62.5, nombre: 10 })
    expect(enleverSerie(h[0], 1, 0)!.exercices[1].series).toHaveLength(1)
    expect(enleverSerie(h[2], 0, 0)).toBeNull()
    expect(h[0]).toEqual(avant)
  })
})
