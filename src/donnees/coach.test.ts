import { describe, expect, it } from 'vitest'
import { bilan, bilanDu, conseiller, proposer, repereDebutant } from './coach'
import { catalogue, VARIANTES } from './exercices'
import { equivalents } from './programme'
import type { Profil } from './profil'
import type { Difficulte, Ressenti, SeanceFaite } from './seance'

const J = 86_400_000, T = 200 * J
const cat = catalogue()
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'maison', materiel: [], jours: 3, duree: 45, personnage: 'homme', cibles: [] }
const l = { series: 3, min: 8, max: 12 }
const f = (jours: number, exercice: string, poids: number | null, nombres: number[], ressenti: Ressenti | null = null): SeanceFaite => ({
  id: `${exercice}${jours}`, seance: 's', nom: 'S', debut: T - jours * J, fin: T - jours * J + 1, ressenti,
  exercices: [{ exercice, nom: exercice, unite: cat.get(exercice)!.unite, series: nombres.map((nombre, i) => ({ poids, nombre, le: i + 1 })) }],
})
const c = (id: string, ...h: SeanceFaite[]) => conseiller(l, cat.get(id)!, h, T, cat, profil)

const note = (jours: number, id = 'squat', kg: number | null = 60, etoiles: Difficulte = 2, reps = [12, 12, 12]) => {
  const seance = f(jours, id, kg, reps)
  seance.exercices[0].series.at(-1)!.difficulte = etoiles
  return seance
}

describe('progression à confirmer', () => {
  it('garde la charge après une séance et attend une familiarisation plus longue en débutant', () => {
    const avec = (niveau: Profil['niveau'], ...h: SeanceFaite[]) => conseiller(l, cat.get('squat')!, h, T, cat, { ...profil, niveau })
    expect(c('squat')).toBeNull()
    expect(c('squat', note(3))?.proposition).toBeUndefined()
    expect(avec('debutant', note(3), note(6))?.proposition).toBeUndefined()
    expect(avec('debutant', note(3), note(6), note(9))).toMatchObject({ poids: 60, proposition: { poids: 62.5 } })
    expect(avec('avance', note(6), note(3))).toMatchObject({ poids: 60, proposition: { poids: 62.5 } })
    expect(avec('moyen', note(3), note(6), note(9))).toMatchObject({ poids: 60, proposition: { poids: 62.5 } })
    expect(avec('debutant', note(3), note(6), note(36))?.proposition).toBeUndefined()
  })
  it('sans note, avec 3 étoiles à la fin ou un seul signal difficile, ne propose aucune hausse', () => {
    const dur = note(3), premiere = note(3)
    dur.ressenti = 'dur'
    premiere.exercices[0].series[0].difficulte = 4
    for (const x of [f(3, 'squat', 60, [12, 12, 12]), note(3, 'squat', 60, 3), note(3, 'squat', 60, 5), dur, premiere]) {
      expect(c('squat', x, note(6))?.proposition).toBeUndefined()
      expect(c('squat', note(2), x)?.proposition).toBeUndefined()
    }
    expect(c('squat', note(3), note(6, 'squat', 60, 3))?.proposition).toBeUndefined()
  })
  it('écarte les séries manquantes, les changements de charge, de côté ou de matériel', () => {
    const cote = note(3), deux = note(3), doute = note(3)
    cote.exercices[0].cote = 'jambe'
    deux.exercices[0].deux = true
    doute.exercices[0].series[1].poids = null
    for (const x of [cote, deux, doute, note(3, 'squat', 65), note(3, 'squat', 60, 1, [12, 12]), note(3, 'squat', 60, 1, [12, 11, 12])]) {
      expect(c('squat', x, note(6))?.proposition).toBeUndefined()
    }
    expect(c('squat', note(3, 'squat', null))).toBeNull()
  })
  it('respecte les cibles personnalisées et le plafond de 5 % pour chaque série', () => {
    const exercices = [note(2, 'curl', 20, 1, [12, 10, 8]), note(6, 'curl', 20, 2, [12, 10, 8])]
    const avis = (ecart: number) => {
      for (const x of exercices) x.exercices[0].series[2].poids = 20 + ecart
      return conseiller({ ...l, repetitions: [12, 10, 8], ecarts: [0, 0, ecart] }, cat.get('curl')!, exercices, T, cat, profil)
    }
    expect(avis(0)).toMatchObject({ poids: 20, nombres: [12, 10, 8], proposition: { poids: 21 } })
    expect(avis(-1)).toMatchObject({ poids: 20, nombres: [12, 10, 8], proposition: { repetitions: [12, 10, 9] } })
    exercices[1].exercices[0].series[1].nombre = 9
    expect(avis(0)?.proposition).toBeUndefined()
  })
  it('attend deux passages espacés, sans confondre séances et jours de repos', () => {
    for (const jours of [[1, 6], [3, 3], [3, 4], [3, 19], [14, 17]]) {
      const avis = c('squat', ...jours.map((j) => note(j)))
      expect(avis?.poids).toBe(60)
      expect(avis?.proposition).not.toEqual({ poids: 62.5 })
    }
    const x = note(3)
    x.exercices.push({ ...x.exercices[0], place: 'bis' })
    expect(c('squat', x)?.proposition).toBeUndefined()
  })
  it('deux échecs nets à la même charge permettent de proposer un allègement sans le forcer', () => {
    const rate = (jour: number, kg = 60) => f(jour, 'squat', kg, [7, 7, 10], 'dur')
    expect(c('squat', rate(3))?.proposition).toBeUndefined()
    expect(c('squat', rate(3), rate(6))).toMatchObject({ poids: 60, depart: true, proposition: { poids: 55 } })
    expect(c('squat', rate(3, 55), rate(6))?.proposition).toBeUndefined()
    expect(c('squat', rate(3, 2), rate(6, 2))?.proposition).toBeUndefined()
    const durs = c('squat', note(3, 'squat', 60, 5), note(6, 'squat', 60, 5))
    expect(durs).toMatchObject({ poids: 60, depart: true })
    expect(durs?.proposition).toBeUndefined()
  })
  it('respecte la charge officielle et les limites, même après des séances faciles', () => {
    const e = cat.get('squat')!, h = [note(3), note(6)]
    expect(conseiller({ ...l, kg: 60 }, e, h, T, cat, profil)).toBeNull()
    const haut = [note(3, 'squat', 1000), note(6, 'squat', 1000)]
    expect(conseiller(l, e, haut, T, cat, profil)?.proposition).toBeUndefined()
    const petit = [3, 6].map((j) => note(j, 'curl', 5, 2, [100, 100, 100]))
    expect(conseiller({ ...l, max: 100 }, cat.get('curl')!, petit, T, cat, profil)?.proposition).toBeUndefined()
  })
  it('deux séances faciles à un autre poids ne déclenchent ni changement ni confirmation', () => {
    const historique = [note(3, 'squat', 60), note(6, 'squat', 60)]
    const avis = (kg: number) => proposer({ ...l, poids: { kg, le: T - 10 * J } }, cat.get('squat')!, { historique, profil }, T)
    expect(avis(65)).toBeNull()
    expect(avis(55)).toBeNull()
    expect(avis(60)?.proposition).toEqual({ poids: 62.5 })
  })
  it('mesure la pause de cet exercice, et respecte la reprise réglée à la main', () => {
    const historique = [note(15), note(3, 'curl'), note(8, 'curl')]
    expect(c('squat', ...historique)).toMatchObject({ poids: 60, proposition: { poids: 55 }, depart: true })
    expect(c('squat', note(28))).toMatchObject({ poids: 60, proposition: { poids: 50 } })
    const choisi = proposer({ ...l, poids: { kg: 45, le: T - J } }, cat.get('squat')!, { historique, profil }, T)
    expect(choisi?.poids).toBe(45)
    expect(choisi?.proposition).toBeUndefined()
  })
})

describe('sans poids', () => {
  it('conserve les temps réalisés dans la plage prévue', () => {
    expect(c('pompes', f(3, 'pompes', null, [10, 9, 12]))).toBeNull()
    expect(conseiller({ series: 2, min: 30, max: 45 }, cat.get('gainage')!, [f(3, 'gainage', null, [35, 43])], T)?.nombres).toEqual([35, 43])
  })
  it('attend aussi deux séances maîtrisées avant une variante', () => {
    const h = [note(3, 'pompes', null), note(7, 'pompes', null)]
    expect(c('pompes', h[0])).toBeNull()
    expect(c('pompes', ...h)).toMatchObject({ variante: 'pompes-pike' })
    expect(conseiller(l, cat.get('pompes')!, h, T, cat, { ...profil, materiel: ['halteres', 'banc'] })?.variante).toBe('developpe-halteres')
    expect(c('dips-banc', note(3, 'dips-banc', null), note(7, 'dips-banc', null))?.variante).toBeUndefined()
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
  it('compare la difficulté de la dernière série uniquement à travail égal', () => {
    const avant = note(60, 'squat', 40, 4), apres = note(3, 'squat', 40, 2)
    expect(bilan([avant, apres], null, T).avancees).toMatchObject([{ mesure: 'effort', de: 4, a: 2 }])
    expect(bilan([avant, f(3, 'squat', 40, [12, 12, 12])], null, T).avancees).toEqual([])
    apres.exercices[0].series[1].nombre = 11
    expect(bilan([avant, apres], null, T).avancees).toEqual([])
  })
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

describe('Suggestions et premiers repères', () => {
  const ligne = { ...l, id: 'a', exercice: 'pompes', repos: 60, repetitions: [12, 10, 8] }
  const s = { id: 's', nom: 'S', exercices: [ligne] }
  const debutant = { ...profil, niveau: 'debutant' as const }
  it('ignore les anciennes exclusions mais respecte toujours les gênes', () => {
    const p = { ...profil, lieu: 'salle' as const }
    const h = [note(3, 'pompes', null), note(7, 'pompes', null)]
    const c = catalogue([{ id: 'developpe-halteres', nom: cat.get('developpe-halteres')!.nom, preference: 'ecarte' }])
    expect(conseiller(l, cat.get('pompes')!, h, T, c, p)?.variante).toBe('developpe-halteres')
    expect(conseiller(l, cat.get('pompes')!, h, T, c, profil)?.variante).toBe('pompes-pike')
    expect(conseiller(l, cat.get('pompes')!, h, T, c, profil, [{ zone: 'coude', cote: 'g', le: T, evite: true }])?.variante).toBeUndefined()
  })
  it('limite l’aide aux trois premières séances de musculation du débutant', () => {
    const h = [{ ...f(7, 'velo', null, [900]), seance: 'cardio' }, note(-1)]
    const aide = (...faites: SeanceFaite[]) => repereDebutant(s, cat, { profil: debutant, historique: [...h, ...faites] }, T)
    expect(aide()).toContain('12, puis 10, puis 8')
    expect(aide(note(1))).toContain('corriger')
    expect(aide(note(1), note(3))).toContain('étoiles')
    expect(aide(note(1), note(3), note(5))).toBeNull()
    expect(repereDebutant(s, cat, { profil, historique: [] }, T)).toBeNull()
    expect(repereDebutant({ ...s, exercices: [] }, cat, { profil: debutant, historique: [] }, T)).toBeNull()
  })
  it('explique le tour si le premier exercice est en superset', () => {
    const exercices = [ligne, { ...ligne, id: 'b', exercice: 'squat' }].map((x) => ({ ...x, groupe: 'g' }))
    expect(repereDebutant({ ...s, exercices }, cat, { profil: debutant, historique: [] }, T)).toContain('superset')
  })
})
