import { describe, expect, it } from 'vitest'
import { analyseIA, MAX_SEANCES_IA } from './analyse-ia'
import { VIDE, type Donnees } from './base'
import { type Ligne } from './programme'
import type { ExerciceFait, SeanceFaite } from './seance'

const t = new Date(2026, 10, 22, 12).getTime()
const cible: Ligne = { id: 'ligneprivee', exercice: 'developpe', series: 3, min: 12, max: 12, repos: 75, poids: { kg: 40, le: t }, saut: 2.5 }
const serie = { poids: 35, nombre: 10, le: t, difficulte: 4 as const }
const fait: ExerciceFait = { exercice: 'developpe', nom: 'Nom privé', unite: 'rep', series: [serie, serie], echauffement: [{ ...serie, poids: 19 }], note: 'Note privée' }
const seance = (jours: number, exercices = [fait]): SeanceFaite => ({
  id: 'prive' + jours, seance: 'seanceprivee', nom: 'Séance privée', debut: t - jours * 86400000, fin: t - jours * 86400000 + 600_000, ressenti: 'dur', exercices,
})
const donnees = (historique: SeanceFaite[], exercices = [cible]): Donnees => ({
  ...VIDE, historique,
  profil: { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', jours: 3, duree: 45, materiel: [], personnage: 'femme', taille: 183, age: { ans: 36, le: t }, cibles: [{ quoi: 'poids', valeur: 79, depart: 81 }] },
  programme: { id: 'progprive', nom: 'Programme privé', base: '', plan: [], seances: [{ id: 'seanceprivee', nom: 'Jour privé', exercices }] },
  perso: [{ id: 'developpe', nom: 'Autre nom privé' }], pesees: [{ le: t, kg: 83 }],
})

describe('analyse de progression par copier-coller', () => {
  it('est disponible sans historique ou sans sélection, sans mélanger les programmes', () => {
    const d = donnees([])
    expect(analyseIA(d, t)).toMatchObject({ nombre: 0, exercices: 1, revus: 0 })
    expect(analyseIA(d, t).texte).toContain('Recul insuffisant')
    const vide = analyseIA({ ...donnees([seance(1)]), programme: null }, t)
    expect(vide.nombre).toBe(0)
    expect(vide.texte).not.toContain('35 kg')
  })

  it('sépare les cibles des résultats et ne communique ni noms libres ni données corporelles', () => {
    const d = donnees([seance(2), seance(6), seance(1), seance(4)])
    const avant = structuredClone(d)
    const { texte, nombre, revus } = analyseIA(d, t)
    expect(nombre).toBe(4)
    expect(revus).toBe(1)
    expect(texte).toContain('au maximum deux ajustements')
    expect(texte).toContain('Développé couché · 3 × 12, 40 kg')
    expect(texte).toContain('palier 2,5 kg')
    expect(texte).toContain('35 kg × 10, 10, difficulté 4/4')
    expect(texte).toContain('ressenti dur')
    expect(texte.indexOf('J-6')).toBeLessThan(texte.indexOf('J-1'))
    expect(texte).not.toMatch(/priv|femme|note|183|36 ans|79|81|83|19 kg|2026/i)
    expect(d).toEqual(avant)
  })

  it('ne compte que les séances pertinentes, au plus douze, indépendamment de l’ordre de stockage', () => {
    const historiques = [
      { ...seance(0), seance: 'autre' }, seance(0, []), seance(0, [{ ...fait, series: [] }]),
      seance(0, [{ ...fait, place: 'ailleurs' }]), seance(0, [{ ...fait, deux: true }]),
      seance(0, [{ ...fait, cote: 'bras' }]), seance(0, [{ ...fait, unite: 's' }]),
      seance(0, [{ ...fait, exercice: 'pompes' }]),
    ]
    expect(analyseIA(donnees(historiques), t).nombre).toBe(0)
    const r = analyseIA(donnees([...historiques, ...Array.from({ length: 20 }, (_, i) => seance(20 - i))]), t)
    expect(r.nombre).toBe(MAX_SEANCES_IA)
    expect(r.texte).toContain('J-12, ressenti')
    expect(r.texte).not.toMatch(/J-13|J-0, ressenti/)
  })

  it('distingue deux occurrences dans la même séance et les variations par série', () => {
    const autre: Ligne = { ...cible, place: 'autre', repetitions: [12, 10, 8], ecarts: [0, 2, 4] }
    const d = donnees([seance(0, [{ ...fait, place: 'autre', series: [{ ...serie, poids: 30 }] }, fait])], [cible, autre])
    const a = analyseIA(d, t)
    expect(a.texte).toContain('S1.1 · 35 kg')
    expect(a.texte).toContain('S1.2 · 30 kg')
    expect(a.texte).toContain('12 · 10 · 8 rép.')
    expect(a.texte).toContain('40 / 42 / 44')
    expect(a.revus).toBe(0)
    expect(a.texte).toContain('Recul insuffisant')
  })

  it('ne propose pas de changement chiffré après trois séances ou quatre séances différentes sans répétition', () => {
    const d = donnees([seance(1), seance(2), seance(3)])
    expect(analyseIA(d, t).texte).toContain('aucun changement chiffré')
    d.programme!.seances = [1, 2, 3, 4].map((i) => ({ id: 's' + i, nom: 'Nom', exercices: [cible] }))
    d.historique = [1, 2, 3, 4].map((i) => ({ ...seance(i), seance: 's' + i }))
    expect(analyseIA(d, t)).toMatchObject({ nombre: 4, revus: 0 })
    expect(analyseIA(d, t).texte).toContain('aucun changement chiffré')
  })

  it('respecte les gênes et masque les noms personnels sans tenir compte des anciennes exclusions', () => {
    const d = donnees([seance(1)], [cible, { ...cible, exercice: 'prive' }])
    d.perso.push({ id: 'prive', nom: 'Machine privée', muscle: 'dos', materiel: 'corps', unite: 'rep' })
    d.genes = [{ zone: 'epaule', cote: 'd', le: t, evite: true }]
    const r = analyseIA(d, t)
    expect(r.texte).not.toMatch(/priv|épaule|développé|35 kg/i)
    expect(r.texte).toContain('Exercice personnalisé (Dos)')
    expect(r.nombre).toBe(0)
    d.genes = []
    d.perso[0].preference = 'ecarte'
    const bilan = analyseIA(d, t).texte
    expect(bilan).toContain('Développé')
    expect(bilan).not.toMatch(/priv/i)
  })
})
