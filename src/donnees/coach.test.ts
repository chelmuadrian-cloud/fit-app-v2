import { describe, expect, it } from 'vitest'
import { absence, bilan, bilanDu, conseiller } from './coach'
import { catalogue, VARIANTES } from './exercices'
import { equivalents } from './programme'
import type { Profil } from './profil'
import type { Ressenti, SeanceFaite } from './seance'

const J = 86_400_000, T = 200 * J
const cat = catalogue()
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'maison', materiel: [], jours: 3, duree: 45, personnage: 'homme', cibles: [] }
const l = { series: 3, min: 8, max: 12 }
const normal = (x?: string) => x?.replaceAll('\u00a0', ' ')
const f = (jours: number, exercice: string, poids: number | null, nombres: number[], ressenti: Ressenti | null = null): SeanceFaite => ({
  id: `${exercice}${jours}`, seance: 's', nom: 'S', debut: T - jours * J, fin: T - jours * J + 1, ressenti,
  exercices: [{ exercice, nom: exercice, unite: cat.get(exercice)!.unite, series: nombres.map((nombre, i) => ({ poids, nombre, le: i + 1 })) }],
})
const c = (id: string, ...h: SeanceFaite[]) => conseiller(l, cat.get(id)!, h, T, cat, profil)

describe('avec du poids', () => {
  it('ne propose rien sans passé', () => expect(c('squat')).toBeNull())
  it('monte quand le haut est atteint partout, selon le matériel', () => {
    expect(c('squat', f(3, 'squat', 60, [12, 12, 12]))).toMatchObject({ poids: 62.5, nombres: [12, 12, 12] })
    expect(c('curl', f(3, 'curl', 10, [12, 12, 13]))?.poids).toBe(11)
    expect(normal(c('squat', f(3, 'squat', 60, [12, 12, 12]))?.texte)).toBe('12 répétitions réussies partout : passe de 60 kg à 62,5 kg.')
  })
  it('garde si une série manque, n’est pas au bout, ou si c’était dur', () => {
    expect(c('squat', f(3, 'squat', 60, [12, 12]))?.poids).toBe(60)
    expect(c('squat', f(3, 'squat', 60, [12, 11, 10]))).toMatchObject({ poids: 60, nombres: [12, 12, 12] })
    expect(c('squat', f(3, 'squat', 60, [12, 12, 12], 'dur'))?.poids).toBe(60)
  })
  it('ne monte jamais une petite charge pour alléger après deux séances sous la cible', () => {
    expect(c('squat', f(3, 'squat', 1, [10, 10, 10]), f(7, 'squat', 1, [9, 9, 9]))?.poids).toBe(1)
  })
  it('allège après deux séances sous l’objectif, pas après une', () => {
    expect(c('squat', f(3, 'squat', 60, [7, 6, 6]))?.poids).toBe(60)
    expect(c('squat', f(3, 'squat', 60, [7, 6, 6]), f(6, 'squat', 60, [7, 7, 8]))?.poids).toBe(55)
    // déjà allégé la dernière fois : on ne baisse pas encore
    expect(c('squat', f(3, 'squat', 55, [7, 6, 6]), f(6, 'squat', 60, [7, 7, 7]))?.poids).toBe(55)
    expect(c('curl', f(3, 'curl', 2, [5, 5, 5]), f(6, 'curl', 2, [5, 5, 5]))?.poids).toBe(1)
  })
  it('baisse après une absence, même quand d’autres séances ont repris', () => {
    expect(c('squat', f(15, 'squat', 60, [12, 12, 12]))?.poids).toBe(55)
    expect(c('squat', f(30, 'squat', 60, [12, 12, 12]))?.poids).toBe(47.5)
    expect(c('squat', f(20, 'squat', 60, [10, 10, 10]), f(2, 'curl', 10, [10]))?.poids).toBe(55)
    expect(c('squat', f(20, 'squat', 60, [10, 10, 10]), f(12, 'curl', 10, [10]), f(4, 'curl', 10, [10]))?.poids).toBe(60)
    expect(absence(T - 20 * J, [f(20, 'squat', 60, [1]), f(12, 'curl', 1, [1])], T)).toBe(12 * J)
  })
  it('se tait si aucun poids n’est noté', () => expect(c('squat', f(3, 'squat', null, [12, 12, 12]))).toBeNull())
})

describe('sans poids', () => {
  it('respecte les répétitions choisies et progresse encore de 5 secondes en durée', () => {
    expect(c('pompes', f(3, 'pompes', null, [10, 9, 12]))).toBeNull()
    expect(conseiller({ series: 2, min: 30, max: 45 }, cat.get('gainage')!, [f(3, 'gainage', null, [35, 43])], T)?.nombres).toEqual([40, 45])
  })
  it('propose une variante possible au maximum', () => {
    expect(c('pompes', f(3, 'pompes', null, [12, 12, 12]))).toMatchObject({ variante: 'pompes-pike' })
    expect(conseiller(l, cat.get('pompes')!, [f(3, 'pompes', null, [12, 12, 12])], T, cat, { ...profil, materiel: ['halteres', 'banc'] })?.variante).toBe('developpe-halteres')
    expect(c('dips-banc', f(3, 'dips-banc', null, [12, 12, 12]))?.variante).toBeUndefined()
  })
  it('chaque variante existe et se trouve dans « Remplacer »', () => {
    const tout: Profil = { ...profil, lieu: 'salle' }
    for (const [id, l] of Object.entries(VARIANTES)) for (const v of l) {
      expect(cat.has(v), v).toBe(true)
      expect(equivalents(cat.get(id)!, cat, tout).map((x) => x.id), `${id} → ${v}`).toContain(v)
    }
  })
  it('laisse les distances tranquilles', () => expect(c('course', f(3, 'course', null, [500, 500, 500]))).toBeNull())
})

describe('bilan', () => {
  const h = [f(60, 'squat', 60, [8, 8, 8]), f(30, 'squat', 65, [8, 8, 8]), f(2, 'squat', 62.5, [8, 8, 8]), f(50, 'pompes', null, [10]), f(5, 'pompes', null, [10])]
  it('arrive tous les deux mois', () => {
    expect(bilanDu(h, null, T)).toBe(true)
    expect(bilanDu(h, T - 10 * J, T)).toBe(false)
    expect(bilanDu([f(20, 'squat', 60, [8])], null, T)).toBe(false)
    expect(bilanDu([], null, T)).toBe(false)
    // plus aucune séance depuis le dernier bilan : rien à regarder
    expect(bilanDu([f(90, 'squat', 60, [8])], T - 80 * J, T)).toBe(false)
  })
  it('reconnaît des répétitions supplémentaires à charge identique sans confondre pic et progression', () => {
    const x = bilan([f(60, 'curl', 12, [8]), f(20, 'curl', 15, [10]), f(1, 'curl', 12, [10])], null, T)
    expect(x.avancees).toMatchObject([{ charge: 12, mesure: 'nombre', de: 8, a: 10 }])
    const y = bilan([f(60, 'squat', 40, [8]), f(12, 'squat', 50, [8]), f(1, 'squat', 40, [8])], null, T)
    expect(y).toMatchObject({ stables: 1, baisses: 0, avancees: [] })
  })
  it('distingue une baisse, une seule séance et deux séries non comparables', () => {
    const x = bilan([f(50, 'pompes', null, [10]), f(1, 'pompes', null, [9]), f(45, 'curl', 10, [10]),
      f(3, 'curl', 12, [7]), f(30, 'gainage', null, [40])], null, T)
    expect(x).toMatchObject({ stables: 0, baisses: 1, incomparables: 2, avancees: [] })
    const dernier = f(1, 'curl', 12, [10])
    dernier.exercices[0].deux = true
    expect(bilan([f(50, 'curl', 10, [8]), dernier], null, T).incomparables).toBe(1)
  })
  it('ignore le cardio isolé et les dates futures dans le rappel comme dans les chiffres', () => {
    const h = [{ ...f(80, 'velo', null, [900]), seance: 'cardio' }, f(1, 'pompes', null, [8]), f(-2, 'pompes', null, [12])]
    expect(bilanDu(h, null, T)).toBe(false)
    expect(bilan(h, null, T)).toMatchObject({ depuis: T - J, seances: 1, avancees: [] })
    expect(bilan([], null, T)).toMatchObject({ depuis: T, seances: 0, parSemaine: 0 })
  })
  it('compte les séances et montre ce qui a progressé', () => {
    const b = bilan(h, null, T)
    expect([b.seances, b.stables]).toEqual([5, 1])
    expect(b.avancees.map((a) => [a.suivi.id, a.de, a.a])).toEqual([['squat', 60, 62.5]])
    expect(b.parSemaine).toBeCloseTo(5 / (60 / 7))
  })
})

it('ne propose pas de progression au-delà de la limite, même avec des écarts par série', () => {
  expect(c('squat', f(1, 'squat', 1000, [12, 12, 12]))?.poids).toBe(1000)
  expect(conseiller({ ...l, ecarts: [0, 10, 5] }, cat.get('curl')!, [f(1, 'curl', 990, [12, 12, 12])], T)?.poids).toBe(990)
})
