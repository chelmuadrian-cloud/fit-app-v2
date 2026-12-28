import { describe, expect, it } from 'vitest'
import { catalogue } from './exercices'
import { actuel, avisCible, lirePesees, noterPesee, refusCible, resteAViser, reunirPesees, suiviCible } from './objectifs'
import { BUTS, lireProfil, type But } from './profil'
import { creerProgramme, debuter, dupliquer, lireProgramme, NOM_PROGRAMME } from './programme'
import { exerciceDuBut } from './progres'
import { lireDonnees } from './base'
import type { SeanceFaite } from './seance'
import { journee } from './semaine'
import { butGagne } from './trophees'

const cat = catalogue()
const T = new Date(2027, 0, 6, 10).getTime(), J = 86_400_000
const profil = lireProfil({ objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] })!
const fait = (exercice: string, series: { poids: number | null; nombre: number; distance?: number }[], seance = 's', debut = T): SeanceFaite =>
  ({ id: `f${debut}${exercice}`, seance, nom: 'x', debut, fin: debut + 3_600_000, ressenti: null, prevu: { series: series.length, jours: 3 }, exercices: [{ exercice, nom: 'x', unite: 'rep', series: series.map((s, k) => ({ ...s, le: debut + (k + 1) * 9 * 60_000 })) }] })

describe('objectifs', () => {
  it('chaque objectif suit un exercice du catalogue, sauf le poids du corps', () => {
    for (const q of Object.keys(BUTS) as But['quoi'][]) {
      const id = exerciceDuBut(q)
      expect(id === null ? q === 'poids' : cat.has(id), q).toBe(true)
    }
  })
  it('lit l’ancien but unique, sans rien perdre', () => {
    const { cibles: _, ...ancien } = profil
    expect(lireProfil({ ...ancien, but: { quoi: 'squat', valeur: 80 } })?.cibles).toEqual([{ quoi: 'squat', valeur: 80, depart: 0 }])
    expect(lireProfil({ ...ancien, but: null })?.cibles).toEqual([])
    const c = { quoi: 'squat', valeur: 80, depart: 0 }
    expect(lireProfil({ ...profil, cibles: [c, c] })).toBeNull()
  })
  it('accepte autant d’objectifs qu’on veut, un par exercice', () => {
    const cibles = (Object.keys(BUTS) as But['quoi'][]).map((quoi) => ({ quoi, valeur: 50, depart: 0 }))
    expect(cibles.length).toBeGreaterThan(20)
    expect(lireProfil({ ...profil, cibles })?.cibles).toEqual(cibles)
    expect([resteAViser(cibles.slice(1)), resteAViser(cibles)]).toEqual([true, false])
  })
  it('mesure la part faite depuis le départ, à la hausse comme à la baisse', () => {
    const h = [fait('developpe', [{ poids: 70, nombre: 5 }])]
    expect(suiviCible({ quoi: 'developpe', valeur: 80, depart: 60 }, h, [])).toEqual({ actuel: 70, part: 0.5, atteint: false })
    const pese = [{ le: T, kg: 82 }]
    expect(suiviCible({ quoi: 'poids', valeur: 80, depart: 84 }, [], pese)).toEqual({ actuel: 82, part: 0.5, atteint: false })
    expect(suiviCible({ quoi: 'poids', valeur: 80, depart: 84 }, [], [{ le: T, kg: 79.5 }])).toMatchObject({ part: 1, atteint: true })
    expect(suiviCible({ quoi: 'poids', valeur: 80, depart: 76 }, [], [{ le: T, kg: 75 }])).toMatchObject({ part: 0, atteint: false })
    expect(suiviCible({ quoi: 'poids', valeur: 80, depart: 84 }, [], [])).toEqual({ actuel: 0, part: 0, atteint: false })
  })
  it('suit un cardio en minutes et en kilomètres', () => {
    const h = [fait('velo', [{ poids: null, nombre: 1230, distance: 8500 }], 'cardio')]
    expect([actuel('velo-min', h, []), actuel('velo-km', h, []), actuel('rameur-duree-min', h, [])]).toEqual([20.5, 8.5, 0])
    expect(butGagne({ quoi: 'velo-min', valeur: 20 }, [], h, [])).toEqual({ quoi: 'velo-min', valeur: 20, le: T })
    expect(butGagne({ quoi: 'poids', valeur: 20 }, [], h, [])).toBeNull()
  })
  it('refuse un objectif incohérent et conseille sans bloquer', () => {
    expect(refusCible('squat', 9999, 0)).toMatch(/entre 1 et 500/)
    expect(refusCible('squat', 60, 80)).toMatch(/Tu es déjà à 80/)
    expect(refusCible('squat', 100, 80)).toBeNull()
    expect(refusCible('poids', 60, 84)).toMatch(/entre 76 et 92/)
    expect(refusCible('poids', 84, 84)).not.toBeNull()
    expect(refusCible('poids', 80, 84)).toBeNull()
    const p = creerProgramme(profil, cat, T)
    expect(avisCible({ quoi: 'velo-min', valeur: 30 }, 0, p)).toHaveLength(1)
    expect(avisCible({ quoi: 'developpe', valeur: 150 }, 60, p)).toEqual([expect.stringMatching(/étape à 65/)])
    expect(avisCible({ quoi: 'developpe', valeur: 65 }, 60, p)).toEqual([])
  })
  it('garde une pesée par jour et relit la liste', () => {
    const l = noterPesee(noterPesee([], 82, T), 81.5, T + 3_600_000)
    expect(l).toEqual([{ le: T + 3_600_000, kg: 81.5 }])
    expect(reunirPesees(l, [{ le: T, kg: 90 }, { le: T - J, kg: 83 }]).map((p) => p.kg)).toEqual([83, 81.5])
    expect([lirePesees(undefined), lirePesees([{ le: T, kg: 5 }]), lirePesees('x')]).toEqual([[], null, null])
  })
})

describe('plusieurs programmes', () => {
  const p = creerProgramme(profil, cat, T - 7 * J)
  it('lit le programme unique d’avant et lui donne un nom', () => {
    const { id: _, nom: __, ...ancien } = p
    const d = lireDonnees({ profil, programme: ancien })!
    expect(d.programme).toEqual({ ...ancien, id: 'principal', nom: NOM_PROGRAMME })
    expect([d.autres, d.pesees]).toEqual([[], []])
  })
  it('copie sans partager aucun identifiant', () => {
    const q = dupliquer(p, 'Copie', T)
    const ids = (x: typeof p) => [x.id, ...x.seances.flatMap((s) => [s.id, ...s.exercices.map((l) => l.id)]), ...x.plan.map((c) => c.id)]
    expect(ids(q).filter((i) => ids(p).includes(i))).toEqual([])
    expect(new Set(ids(q)).size).toBe(ids(q).length)
    expect(lireProgramme(structuredClone(q), cat)).toEqual(q)
    expect(q.plan.map((c) => c.jour)).toEqual(p.plan.map((c) => c.jour))
    expect(lireDonnees({ profil, programme: p, autres: [q] })?.autres).toEqual([q])
    expect(lireDonnees({ profil, programme: p, autres: [p] })).toBeNull()
  })
  it('ne reproche pas les jours passés quand on change de programme', () => {
    expect(journee(p, [], [], T).manquee).not.toBeNull()
    expect(journee(debuter(p, T), [], [], T).manquee).toBeNull()
  })
})
