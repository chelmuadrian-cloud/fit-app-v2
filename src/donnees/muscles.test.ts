import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { catalogue, depuisPerso, estCree, EXERCICES, lirePerso, MUSCLES, nomMuscle, PRECISIONS, precisionsDe, SANS_AVIS, travaille, trouve, type Muscle, type Cree } from './exercices'
import { geneDe, type Gene } from './genes'
import { creerProgramme, musclesOublies, type Programme } from './programme'
import type { Profil } from './profil'
import { lireSauvegarde } from './sauvegarde'
import { recuperation } from './semaine'

const cat = catalogue(), e = (id: string) => cat.get(id)!
const perso = (x: Partial<Cree>): Cree => ({ id: 'perso-a', nom: 'À moi', muscle: 'epaules', materiel: 'salle', unite: 'rep', ...x })

describe('familles et parties', () => {
  it('les clés d’avant ne changent pas', () => {
    expect(Object.keys(MUSCLES).filter((m) => m !== 'avantbras')).toEqual(['pectoraux', 'dos', 'epaules', 'biceps', 'triceps', 'abdos', 'fessiers', 'cuisses', 'ischios', 'mollets'])
    expect(precisionsDe('dos').map((p) => PRECISIONS[p].nom)).toEqual(['Dorsaux', 'Trapèzes', 'Lombaires'])
    expect(precisionsDe('epaules').map((p) => PRECISIONS[p].nom)).toEqual(['Avant', 'Côté', 'Arrière'])
    expect(precisionsDe('biceps')).toEqual([])
  })
  it('chaque exercice du catalogue précise le dos et les épaules, et rien d’autre', () => {
    for (const x of EXERCICES) for (const [l, precis] of [[x.muscles, x.precis], [x.aide, x.precisAide]] as const) {
      for (const m of l) if (precisionsDe(m).length) expect(precis.some((p) => PRECISIONS[p].de === m), `${x.id} : ${m}`).toBe(true)
      expect(x.aide.some((m) => x.muscles.includes(m)), x.id).toBe(false)
    }
    expect([travaille(e('militaire'), 'epaules', 'epaule-avant'), travaille(e('elevations'), 'epaules', 'epaule-cote'), travaille(e('elevations'), 'epaules', 'epaule-avant')]).toEqual(['vise', 'vise', null])
    expect([travaille(e('developpe'), 'pectoraux'), travaille(e('developpe'), 'epaules'), travaille(e('developpe'), 'epaules', 'epaule-avant'), travaille(e('developpe'), 'dos')]).toEqual(['vise', 'aide', 'aide', null])
    expect([travaille(e('souleve'), 'dos', 'lombaires'), travaille(e('souleve'), 'dos', 'trapezes')]).toEqual(['vise', 'aide'])
    expect(nomMuscle('dos', e('rowing-barre').precis)).toBe('Dos (dorsaux, trapèzes)')
    expect(nomMuscle('biceps', e('curl').precis)).toBe('Biceps')
  })
})

describe('un exercice créé', () => {
  it('reste sur sa famille, ou dit sa partie', () => {
    expect(lirePerso(perso({}))).toEqual(perso({}))
    expect(lirePerso(perso({ precis: 'epaule-cote' }))).toEqual(perso({ precis: 'epaule-cote' }))
    // une partie d'un autre muscle, ou inconnue, est laissée de côté : l'exercice reste
    expect(lirePerso(perso({ precis: 'dorsaux' }))).toEqual(perso({}))
    expect(lirePerso({ ...perso({}), precis: 'nimporte' })).toEqual(perso({}))
    expect(lirePerso(perso({ muscle: 'avantbras' }))).toMatchObject({ muscle: 'avantbras' })
    expect(travaille(depuisPerso(perso({ precis: 'epaule-cote' })), 'epaules', 'epaule-cote')).toBe('vise')
    expect(travaille(depuisPerso(perso({})), 'epaules', 'epaule-cote')).toBe(null)
  })
  it('suit les gênes de sa partie', () => {
    const g = (zone: Gene['zone'], cote?: 'g'): Gene[] => [{ zone, ...(cote && { cote }), evite: false, le: 1 }], x = (y: Partial<Cree>) => depuisPerso(perso(y))
    expect(geneDe(x({ muscle: 'dos' }), g('haut-dos'))).not.toBeNull()
    expect(geneDe(x({ muscle: 'dos' }), g('bas-dos'))).toBeNull()
    expect([geneDe(x({ muscle: 'dos', precis: 'lombaires' }), g('bas-dos')), geneDe(x({ muscle: 'dos', precis: 'lombaires' }), g('haut-dos'))].map(Boolean)).toEqual([true, false])
    expect([geneDe(x({ muscle: 'avantbras' }), g('poignet', 'g')), geneDe(x({ muscle: 'avantbras' }), g('coude', 'g'))].map(Boolean)).toEqual([true, true])
    expect(geneDe(x({ precis: 'epaule-arriere' }), g('epaule', 'g'))).not.toBeNull()
  })
})

describe('la recherche', () => {
  const noms = (mots: string) => EXERCICES.filter((x) => trouve(x, mots)).map((x) => x.id)
  it('sans accents ni majuscules, dans le nom', () => {
    expect(trouve(e('developpe-incline'), 'DEVELOPPE incline')).toBe(2)
    expect(trouve(e('souleve'), 'souleve de terre')).toBe(2)
    expect(trouve(e('curl'), 'xyz')).toBe(0)
  })
  it('comprend les noms savants, sans mélanger deux muscles', () => {
    expect(noms('deltoïde latéral')).toEqual(['elevations', 'elevations-poulie', 'elevations-machine'])
    expect(noms('Deltoïde antérieur')).toContain('militaire')
    expect(noms('quadriceps')).toContain('squat')
    expect(noms('grand dorsal')).toContain('tractions')
    expect(noms('triceps')).not.toContain('mollets')
    expect(trouve(e('militaire'), 'deltoïde postérieur')).toBe(0)
  })
})

describe('les avis de la semaine', () => {
  const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 45, personnage: 'homme', cibles: [] }
  it('restent par famille, sans les avant-bras', () => {
    const c = catalogue([perso({ muscle: 'avantbras' }), perso({ id: 'perso-b', precis: 'epaule-cote' })])
    const l = (exercice: string) => ({ id: exercice.replace('-', ''), exercice, series: 3, min: 8, max: 12, repos: 60 })
    const p: Programme = { id: 'p', nom: 'P', base: '', seances: [{ id: 's1', nom: 'A', exercices: [l('perso-a'), l('perso-b')] }, { id: 's2', nom: 'B', exercices: [l('perso-a'), l('militaire')] }], plan: [{ id: 'a', jour: 0, le: 1, seance: 's1' }, { id: 'b', jour: 1, le: 1, seance: 's2' }] }
    expect(recuperation(p, c, 8e11).muscles).toEqual(['epaules'])
    expect(musclesOublies({ ...p, seances: [p.seances[1]] }, cat, profil)).not.toContain('avantbras')
    for (const m of SANS_AVIS) expect(recuperation(p, c, 8e11).muscles).not.toContain(m)
  })
  it('le programme proposé n’a pas changé', () => {
    const noms = (jours: Profil['jours']) => creerProgramme({ ...profil, jours }, cat).seances.map((s) => s.exercices.map((x) => x.exercice).join(' '))
    expect(noms(3)).toEqual(['developpe militaire triceps-poulie elevations developpe-halteres', 'tirage-vertical rowing-barre curl tirage-horizontal gainage', 'squat souleve mollets fentes souleve-roumain'])
  })
})

it('les anciennes sauvegardes gardent leurs exercices créés', () => {
  for (const nom of ['fit-app-0.18', ...Array.from({ length: 18 }, (_, i) => `format-${i + 1}`)]) {
    const texte = readFileSync(`src/donnees/anciennes/${nom}.json`, 'utf8'), s = lireSauvegarde(texte)
    if ('erreur' in s) throw new Error(`${nom} : ${s.erreur}`)
    expect(s.sauvegarde.perso, nom).toEqual(JSON.parse(texte).perso ?? [])
  }
  const s = lireSauvegarde(readFileSync('src/donnees/anciennes/format-18.json', 'utf8'))
  if ('erreur' in s) throw new Error(s.erreur)
  expect(s.sauvegarde.perso.filter(estCree).map((p) => [p.muscle, p.precis] as [Muscle, unknown])).toContainEqual(['epaules', 'epaule-arriere'])
})
