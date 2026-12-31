import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { conseiller } from './coach'
import { catalogue } from './exercices'
import { changerLigne, duree, lireProgramme, reglagesRemplacement, remplacerLigne, texteLigne, toutRegler, REGLAGES, type Ligne, type Programme } from './programme'
import { objectifsRep, reglerReps } from './repetitions'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { aFaireIci, commencer, corriger, finPrevue, lancerGuide, passerRepos, reposFini, seriefinie, terminer, totalRepetitions } from './seance'
import { tableaux } from './tableaux'

const cat = catalogue(), T = 1_800_000_000_000
const ancien: Ligne = { id: 'p', exercice: 'pompes', series: 3, min: 8, max: 12, repos: 60 }
const plan: Ligne = { ...ancien, ...reglerReps([12, 10, 8]) }
const seance = (...exercices: Ligne[]) => ({ id: 's', nom: 'S', exercices })
const programme = (...l: Ligne[]): Programme => ({ id: 'a', nom: 'P', base: '', plan: [], seances: [seance(...l)] })
const debut = (...l: Ligne[]) => commencer(seance(...l), cat, [], 'f', T)

describe('un objectif de répétitions', () => {
  it('reprend le haut des anciennes plages et range les valeurs identiques en un seul nombre', () => {
    expect(debut(ancien).nombre).toBe(12)
    expect(texteLigne(ancien, cat.get('pompes')!).replaceAll('\u00a0', ' ')).toBe('3 × 12, repos 1 min')
    expect(reglerReps([9, 9, 9])).toEqual({ min: 9, max: 9 })
    expect(texteLigne(plan, cat.get('pompes')!)).toContain('12 · 10 · 8 rép.')
  })
  it('conserve les objectifs dans la sauvegarde et dans le tableau du programme', () => {
    const fichier = readFileSync('src/donnees/anciennes/format-26.json', 'utf8')
    const lire = (s: string) => {
      const d = lireSauvegarde(s)
      if ('erreur' in d) throw Error(d.erreur)
      return d.sauvegarde
    }
    const d = lire(JSON.stringify(creerSauvegarde(lire(fichier))))
    expect(d.programme!.seances[0].exercices[0].repetitions).toEqual([12, 10, 8])
    const lignes = tableaux(d).find((t) => t.nom === 'Programmes')!.lignes
    expect(lignes.map((l) => l.slice(7, 9))).toEqual([['12 / 10 / 8', null], [10, null]])
  })
  it('écarte une option invalide sans perdre la séance ni changer les durées', () => {
    const lire = (l: Ligne) => lireProgramme(programme(l), cat)!.seances[0].exercices[0]
    for (const repetitions of [[9], [1, 0, 2], [8, 9.5, 10], [9, 101, 8]]) {
      expect(objectifsRep(lire({ ...ancien, repetitions }))).toEqual([12, 12, 12])
    }
    expect(lire({ ...plan, exercice: 'gainage', min: 30, max: 45 })).toMatchObject({ min: 30, max: 45 })
    expect(lire({ ...plan, exercice: 'gainage' }).repetitions).toBeUndefined()
    expect(remplacerLigne(programme(plan), 's', 'p', { exercice: 'gainage', min: 30, max: 45 }).seances[0].exercices[0].repetitions).toBeUndefined()
  })
  it('garde 12 puis 10 de la presse au goblet squat, sans la charge ni les écarts', () => {
    const l = { ...plan, exercice: 'presse', series: 2, poids: { kg: 40, le: T }, ecarts: [0, 5], ...reglerReps([12, 10]) }
    const changer = (id: string) => {
      const defaut = { ...ancien, exercice: id, min: 30, max: 30 }
      const x = reglagesRemplacement(l, cat.get('presse')!, cat.get(id)!, defaut)
      return remplacerLigne(programme(l), 's', 'p', x).seances[0].exercices[0]
    }
    const x = changer('goblet')
    expect([x.poids, x.ecarts]).toEqual([undefined, undefined])
    expect(objectifsRep(x)).toEqual([12, 10])
    expect(seriefinie(debut(x), [], T + 1).nombre).toBe(10)
    const suite = reglagesRemplacement(l, cat.get('presse')!, cat.get('goblet')!, { ...ancien, exercice: 'goblet' }, 1)
    expect(objectifsRep(suite)).toEqual([10])
    expect(changer('gainage')).toMatchObject({ min: 30, max: 30 })
    expect(changer('gainage').repetitions).toBeUndefined()
  })
  it('redimensionne chaque exercice du superset sans écraser les autres réglages', () => {
    const a = { ...plan, groupe: 'g' }, b = { ...a, id: 'b', exercice: 'squat', ...reglerReps([6, 7, 9]) }
    const ajouter = changerLigne(programme(a, b), 's', 'p', { series: 4 })
    expect(ajouter.seances[0].exercices.map(objectifsRep)).toEqual([[12, 10, 8, 8], [6, 7, 9, 9]])
    const reduire = changerLigne(ajouter, 's', 'b', { series: 1 })
    expect(reduire.seances[0].exercices.map((l) => [l.max, l.repetitions])).toEqual([[12, undefined], [6, undefined]])
    expect(toutRegler(ajouter, cat, REGLAGES.muscle).seances[0].exercices.every((l) => !l.repetitions)).toBe(true)
  })
})

describe('en séance', () => {
  it('corrige le résultat pendant le repos sans changer les objectifs suivants', () => {
    let e = corriger(seriefinie(debut(plan), [], T + 1), { nombre: 11 })
    expect([e.phase, e.nombre]).toEqual(['repos', 10])
    e = seriefinie(passerRepos(e, T + 2), [], T + 3)
    expect(e.nombre).toBe(8)
    e = seriefinie(passerRepos(e, T + 4), [], T + 5)
    const f = terminer(e, T + 6)!
    expect(f.exercices[0].series.map((s) => s.nombre)).toEqual([11, 10, 8])
    expect(commencer(seance(plan), cat, [f], 'f2', T + 7).nombre).toBe(12)
  })
  it('suit le tempo et les deux côtés pour chacune des séries guidées', () => {
    const s = seance({ ...plan, cote: 'bras' })
    let e = lancerGuide(commencer(s, cat, [], 'f', T, { mode: 'guide', tempo: 3 }), T)
    for (const n of [12, 10, 8]) {
      expect(totalRepetitions(e)).toBe(2 * n)
      expect(finPrevue(e)).toBe(e.chrono! + 2 * n * 3000)
      e = seriefinie(e, [], finPrevue(e)!)
      expect(e.lignes[0].faites.at(-1)!.nombre).toBe(n)
      e = reposFini(e, e.finRepos)
    }
    expect(duree(s, cat, 'guide', 3) - duree(s, cat, 'guide', 2)).toBe(2 * (12 + 10 + 8))
  })
  it('alterne les objectifs de deux exercices à chaque tour', () => {
    const a = { ...plan, groupe: 'g' }
    let e = debut(a, { ...a, id: 'b', exercice: 'squat', ...reglerReps([6, 7, 9]) })
    for (const [k, n] of [12, 6, 10, 7, 8, 9].entries()) {
      expect([e.i, e.nombre, aFaireIci(e).max]).toEqual([k % 2, n, n])
      e = passerRepos(seriefinie(e, [], T + k), T + k)
    }
    expect(e.phase).toBe('bilan')
  })
  it('garde la cible de la série pour ses baisses, y compris la dernière', () => {
    const l = { ...plan, exercice: 'curl' }
    let e = debut({ ...l, drop: { baisses: 1, chaque: true } })
    for (const [k, n] of [12, 12, 10, 10, 8, 8].entries()) {
      expect([aFaireIci(e).k, e.nombre, totalRepetitions(e)]).toEqual([Math.floor(k / 2), n, n])
      e = passerRepos(seriefinie(e, [], T + k), T + k)
    }
    expect(duree(seance({ ...l, drop: { baisses: 1 } }), cat) - duree(seance(l), cat)).toBe(8 * 3.5 + 10)
  })
  it('compare les résultats à la cible de chaque série pour la progression de charge', () => {
    const l = { ...plan, exercice: 'squat' }
    let e = debut(l)
    for (let k = 0; k < 3; k++) e = passerRepos(seriefinie({ ...e, poids: 40 }, [], T + k), T + k)
    const suivant = (n: number) => {
      const fin = terminer(corriger(e, { nombre: n }, { i: 0, k: 1 }), T + 5)!
      fin.exercices[0].series[2].difficulte = 2
      const h = [0, 3, 6].map((j) => ({ ...fin, id: String(j), debut: T + j * 86_400_000 }))
      return conseiller({ ...l, saut: 2 }, cat.get('squat')!, h, T + 9 * 86_400_000)
    }
    expect(suivant(10)).toMatchObject({ poids: 40, nombres: [12, 10, 8], proposition: { poids: 42 } })
    expect(suivant(9)?.proposition).toBeUndefined()
  })
})
