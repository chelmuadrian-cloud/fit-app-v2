import { describe, expect, it } from 'vitest'
import { avancement, corrigerSerie, dernieresFois, enleverSerie, forceEstimee, meilleureSerie, mesures, points, records, reperes, suivis, texteMesure, texteRepere } from './progres'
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

describe('repères pendant la séance', () => {
  const serie = (poids: number | null, nombre: number) => ({ poids, nombre, le: 1 })
  const lire = (r: ReturnType<typeof reperes>, u: ExerciceFait['unite'] = 'rep') => [r.derniere, r.record].map((x) => x && normal(texteRepere(x, u)))
  const incline = [
    f('a', 1, ex('incline', 'rep', [30, 12], [36, 6], [34, 8])),
    f('b', 8, ex('incline', 'rep', [32, 12], [34, 7], [34, 8], [32, 9])),
  ]
  it('la plus lourde, puis celle où l’on en a fait le plus', () => {
    expect(meilleureSerie([])).toBeNull()
    expect(meilleureSerie([serie(34, 7), serie(34, 8), serie(32, 12)])).toMatchObject({ poids: 34, nombre: 8 })
    expect(meilleureSerie([serie(null, 12), serie(null, 15)])).toMatchObject({ nombre: 15 })
    // une série sans répétition n'est pas un record
    expect(meilleureSerie([serie(40, 0), serie(34, 8)])).toMatchObject({ poids: 34 })
  })
  it('compare la même série de la dernière fois, dans l’ordre', () => {
    const r = [0, 1, 2, 3].map((k) => reperes(incline, { exercice: 'incline' }, k))
    expect(r.map((x) => lire(x)[0])).toEqual(['32 kg × 12', '34 kg × 7', '34 kg × 8', '32 kg × 9'])
    expect(r.map((x) => x.derniere!.n)).toEqual([1, 2, 3, 4])
    // une série de plus que la dernière fois : la dernière faite, avec son numéro
    expect(reperes(incline, { exercice: 'incline' }, 6).derniere).toMatchObject({ n: 4, serie: { poids: 32, nombre: 9 } })
  })
  it('donne la dernière fois et le record, séance du jour comprise', () => {
    expect(lire(reperes(incline, { exercice: 'incline' }, 0))).toEqual(['32 kg × 12', '36 kg × 6'])
    expect(lire(reperes(incline, { exercice: 'incline' }, 1, [serie(36, 7)]))).toEqual(['34 kg × 7', '36 kg × 7'])
    expect(lire(reperes(incline, { exercice: 'squat' }, 0))).toEqual([null, null])
    expect(lire(reperes(incline, { exercice: 'squat' }, 1, [serie(50, 5)]))).toEqual([null, '50 kg × 5'])
  })
  it('un exercice qui revient : sa dernière fois est à sa place, son record est commun', () => {
    const h = [f('a', 1, ex('incline', 'rep', [36, 6]), { ...ex('incline', 'rep', [20, 15]), place: 'fin' })]
    expect(lire(reperes(h, { exercice: 'incline', place: 'fin' }, 0))).toEqual(['20 kg × 15', '36 kg × 6'])
  })
  it('l’historique de l’exercice : la plus récente en premier, une ligne par place', () => {
    const revient = f('c', 9, ex('incline', 'rep', [36, 6]), ex('squat', 'rep', [80, 5]), { ...ex('incline', 'rep', [20, 15]), place: 'fin' })
    const r = dernieresFois([...incline, revient, f('d', 10, ex('squat', 'rep', [80, 5]))], 'incline')
    expect(r.map((x) => [x.id, x.fait.length])).toEqual([['c', 2], ['b', 1], ['a', 1]])
    expect(dernieresFois(incline, 'squat')).toEqual([])
    // à égalité, le record garde sa première date
    expect(reperes([revient, ...incline], { exercice: 'incline' }, 0).record!.serie).toBe(incline[0].exercices[0].series[1])
  })
  it('ne compare pas un haltère à deux, ni un côté à deux', () => {
    const h = [f('a', 1, ex('fentes', 'rep', [40, 10])), f('b', 2, { ...ex('fentes', 'rep', [20, 10]), deux: true, cote: 'jambe' })]
    expect(lire(reperes(h, { exercice: 'fentes', deux: true, cote: 'jambe' }, 0))).toEqual(['2 × 20 kg × 10', '2 × 20 kg × 10'])
    expect(lire(reperes(h, { exercice: 'fentes' }, 0))[1]).toBe('40 kg × 10')
  })
  it('se lit sans poids, en secondes, et sans les baisses d’un drop set', () => {
    const h = [f('a', 1, ex('pompes', 'rep', [null, 20]), ex('gainage', 's', [null, 50], [null, 60]), { ...ex('curl', 'rep'), series: [{ ...serie(20, 10), baisses: [serie(16, 8)] }] })]
    expect(lire(reperes(h, { exercice: 'pompes' }, 0))[0]).toBe('20 fois')
    expect(lire(reperes(h, { exercice: 'gainage' }, 0), 's')[1]).toBe('60 s')
    expect(lire(reperes(h, { exercice: 'curl' }, 0))[1]).toBe('20 kg × 10')
  })
})
