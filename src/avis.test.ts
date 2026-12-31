import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { abonner, combien, signaler } from './coche'
import { catalogue } from './donnees/exercices'
import { annoterSeance, corrigerSerie, enleverSerie } from './donnees/progres'
import { lireSauvegarde } from './donnees/sauvegarde'
import { annoter, commencer, corriger, NOTE_MAX, lireSeanceFaite, remplacer, seriefinie, terminer, volume, type EnCours, type SeanceFaite } from './donnees/seance'

const cat = catalogue(), T = 1_000_000
const ligne = (id: string, exercice: string) => ({ id, exercice, series: 2, min: 8, max: 12, repos: 60 })
const debut = () => commencer({ id: 's', nom: 'Essai', exercices: [ligne('a', 'developpe'), ligne('b', 'pompes')] }, cat, [], 'x', T)
const relu = (f: SeanceFaite) => lireSeanceFaite(JSON.parse(JSON.stringify(f)))

describe('un avis après la série', () => {
  it('garde la difficulté de chaque série et la note de l’exercice, du repos jusqu’à l’historique', () => {
    let e: EnCours = seriefinie({ ...debut(), poids: 40 }, [], T + 1000)
    e = annoter(corriger(e, { difficulte: 4 }), 'Banc au cran 4')
    e = seriefinie({ ...e, phase: 'serie' }, [], T + 2000)
    // la deuxième série n'a pas d'avis ; la note, elle, reste celle de l'exercice
    expect(e.lignes[0].faites.map((s) => s.difficulte)).toEqual([4, undefined])
    e = annoter(e, `${e.lignes[0].note}, coudes serrés`)
    e = seriefinie({ ...e, phase: 'serie' }, [], T + 3000)
    const f = terminer(e, T + 4000)!
    expect(f.exercices.map((x) => x.note)).toEqual(['Banc au cran 4, coudes serrés', undefined])
    expect(relu(f)).toEqual(f)
    expect(volume(f)).toBe(40 * 12 * 2)
  })
  it('ne change ni le poids proposé, ni la suite', () => {
    const e = seriefinie({ ...debut(), poids: 40 }, [], T + 1000), x = annoter(corriger(e, { difficulte: 5 }), 'Dur')
    expect([x.poids, x.nombre, x.phase, x.i, x.finRepos]).toEqual([e.poids, e.nombre, e.phase, e.i, e.finRepos])
  })
  it('s’enlève : même étoile, ou texte vide', () => {
    const e = annoter(corriger(seriefinie(debut(), [], T + 1000), { difficulte: 2 }), 'x')
    const f = relu(terminer(annoter(corriger(e, { difficulte: undefined }), '  '), T + 2000)!)!
    expect(f.exercices[0]).not.toHaveProperty('note')
    expect(f.exercices[0].series[0]).not.toHaveProperty('difficulte')
  })
  it('la note reste sur l’exercice fait quand on le remplace ensuite', () => {
    const e = annoter(seriefinie(debut(), [], T + 1000), 'Épaule tendue')
    const x = remplacer(e, ligne('c', 'developpe-halteres'), cat.get('developpe-halteres')!, [])
    expect(x.lignes.map((l) => l.note)).toEqual(['Épaule tendue', undefined, undefined])
  })
  it('un avis abîmé ou trop long ne fait jamais perdre la séance', () => {
    const f = terminer(seriefinie(debut(), [], T + 1000), T + 2000)!
    for (const difficulte of [0, 6, 2.5, '3', null, 'toString']) expect(relu(corrigerSerie(f, 0, 0, { difficulte: difficulte as never })), String(difficulte)).toEqual(f)
    for (const note of [5, null, {}, '']) expect(relu({ ...f, exercices: [{ ...f.exercices[0], note: note as never }] })).toEqual(f)
    expect(relu(annoterSeance(f, 0, 'a'.repeat(NOTE_MAX + 50)))!.exercices[0].note).toHaveLength(NOTE_MAX)
  })
  it('se corrige dans l’historique sans toucher au reste', () => {
    const s = lireSauvegarde(readFileSync('src/donnees/anciennes/format-12.json', 'utf8'))
    if ('erreur' in s) throw new Error(s.erreur)
    const f = s.sauvegarde.historique.find((x) => x.exercices[0].note)!
    const x = annoterSeance(corrigerSerie(f, 0, 0, { difficulte: 1 }), 1, 'Neuf')
    expect(x.exercices[0]).toEqual({ ...f.exercices[0], series: [{ ...f.exercices[0].series[0], difficulte: 1 }, ...f.exercices[0].series.slice(1)] })
    expect([x.exercices[0].note, x.exercices[1].note, volume(x)]).toEqual([f.exercices[0].note, 'Neuf', volume(f)])
    expect(annoterSeance(x, 1, '').exercices[1]).not.toHaveProperty('note')
    expect(enleverSerie(f, 0, 0)!.exercices[0].note).toBe(f.exercices[0].note)
  })
})

it('la coche prévient chaque écran ouvert, une fois par geste', () => {
  let vu = 0
  const avant = combien(), partir = abonner(() => vu++)
  signaler(); signaler()
  partir(); signaler()
  expect([vu, combien() - avant]).toEqual([2, 3])
})
