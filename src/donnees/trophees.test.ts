import { describe, expect, it } from 'vitest'
import type { SeanceFaite } from './seance'
import { butGagne, lireButs, nouveaux, reunirButs, trophees } from './trophees'

const J = 86_400_000, T = new Date(2026, 0, 5, 18).getTime()
const f = (jour: number, exercice = 'curl', poids: number | null = 10, nombre = 8, minutes = 4): SeanceFaite => ({
  id: `s${jour}`, seance: 'a', nom: 'A', debut: T + jour * J, fin: T + jour * J + 6 * minutes * 60_000, ressenti: null, prevu: { series: 5, jours: 2 },
  exercices: [{ exercice, nom: exercice, unite: exercice === 'gainage' ? 's' : 'rep', series: [1, 2, 3, 4, 5].map((k) => ({ poids, nombre, le: T + jour * J + k * minutes * 60_000 })) }],
})
const gagnes = (h: SeanceFaite[]) => trophees(h, []).filter((t) => t.le).map((t) => t.id)
const un = (h: SeanceFaite[], id: string) => trophees(h, []).find((t) => t.id === id)!

describe('trophées', () => {
  it('32 trophées, tous à gagner au départ, identifiants uniques', () => {
    const t = trophees([], [])
    expect([t.length, new Set(t.map((x) => x.id)).size, t.filter((x) => x.le).length]).toEqual([32, 32, 0])
    expect(un([], 'ans-1').manque).toBe('Dès ta 1re séance')
  })
  it('séances : la date est celle de la séance qui complète le compte', () => {
    const h = Array.from({ length: 11 }, (_, i) => f(i * 7))
    expect(gagnes(h)).toEqual(['seances-1', 'seances-10'])
    expect(un(h, 'seances-10').le).toBe(T + 63 * J)
    expect(un(h, 'seances-50').manque.replace('\u00a0', ' ')).toBe('Encore 39 séances')
  })
  it('semaines tenues au total : une semaine ratée ne remet pas à zéro', () => {
    const h = [0, 1, 3, 5].flatMap((s) => [f(s * 7), f(s * 7 + 2)])
    expect(un(h, 'semaines-4').le).toBe(T + 37 * J)
    expect(un(h.slice(0, 7), 'semaines-4').le).toBeNull()
  })
  it('fidélité : une séance après l’anniversaire', () => {
    expect(un([f(0), f(364)], 'ans-1').le).toBeNull()
    expect(un([f(0), f(365)], 'ans-1').le).toBe(T + 365 * J)
    expect(un([f(0), f(800)], 'ans-2').le).toBe(T + 800 * J)
  })
  it('force : meilleure série ou poids réellement soulevé', () => {
    const h = [f(0, 'squat', 97.5), f(2, 'squat', 100, 1), f(4, 'tractions', null, 9), f(6, 'gainage', null, 120), f(8, 'pompes', null, 20)]
    expect(gagnes(h)).toEqual(['seances-1', 'tractions-1', 'pompes-20', 'gainage-120', 'squat-60', 'squat-100'])
    expect(un(h, 'squat-100').le).toBe(T + 2 * J)
    expect(un(h, 'tractions-10').manque).toBe('Meilleur : 9\u00a0rép.')
  })
  it('ignore les séances qui ne comptent pas', () => expect(gagnes([f(0, 'squat', 200, 8, 1)])).toEqual([]))
  it('dit ce que la séance vient de faire gagner', () => {
    const h = [f(0, 'squat', 50), f(2, 'squat', 60)]
    expect(nouveaux(h[1], h, []).map((t) => t.id)).toEqual(['squat-60'])
  })
})

describe('but précis', () => {
  const b = { quoi: 'tractions', valeur: 10 } as const
  const avant = [f(0, 'tractions', null, 9)], apres = [...avant, f(2, 'tractions', null, 11)]
  it('se gagne une fois, à la séance qui l’atteint', () => {
    const g = butGagne(b, avant, apres, [])!
    expect(g).toEqual({ ...b, le: T + 2 * J })
    expect(butGagne(b, avant, apres, [g])).toBeNull()
    expect(trophees(apres, [g])[0]).toMatchObject({ famille: 'but', le: T + 2 * J })
  })
  it('rien si le but était déjà dépassé, ou si la séance ne compte pas', () => {
    expect(butGagne({ ...b, valeur: 5 }, avant, apres, [])).toBeNull()
    expect(butGagne(b, avant, [...avant, f(2, 'tractions', null, 11, 1)], [])).toBeNull()
    expect(butGagne(null, avant, apres, [])).toBeNull()
  })
  it('se relit et se réunit', () => {
    const l = [{ ...b, le: 5 }]
    expect([lireButs(undefined), lireButs(l), lireButs([{ quoi: 'x', valeur: 1, le: 1 }])]).toEqual([[], l, null])
    expect(reunirButs(l, [{ ...b, le: 9 }, { quoi: 'squat', valeur: 80, le: 2 }])).toEqual([{ quoi: 'squat', valeur: 80, le: 2 }, { ...b, le: 5 }])
  })
})
