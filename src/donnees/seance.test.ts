import { describe, expect, it } from 'vitest'
import { bipsChrono, bipsRepetitions, bipsRepos } from '../sons'
import { conseiller } from './coach'
import { catalogue } from './exercices'
import { nouvelleLigne } from './programme'
import {
  aFaireIci, ajouterSerie, automatique, changerRepos, choisirPoids, commencer, corriger, derniereFois, dureeSeance, faireQuandMeme, faitesEnCours, finPrevue, horloge, interrompre, lancerChrono, lancerGuide, lirePreferences, lireSeanceFaite, mettreEnPause, MISE_EN_PLACE,
  pasFinie, passerExercice, passerRepos, poidsSuivant, repetitions, remplacer, reposFini, reprendre, revenirEnSeance, seriefinie, terminer, texteDuree, texteSeries, volume, type EnCours, type SeanceFaite,
} from './seance'

const cat = catalogue()
const ligne = (id: string, exercice: string, series: number, repos = 60) => ({ id, exercice, series, min: 8, max: 12, repos })
const s = { id: 's1', nom: 'Essai', exercices: [ligne('l1', 'developpe', 2), ligne('l2', 'pompes', 1), { ...ligne('l3', 'gainage', 1), min: 30, max: 45 }] }
const T = 1_000_000
const debut = (h: SeanceFaite[] = []) => commencer(s, cat, h, 'x1', T)
const normal = (x: string) => x.replaceAll('\u00a0', ' ')
const passee: SeanceFaite = {
  id: 'p', seance: 's1', nom: 'Essai', debut: 1000, fin: 2000, ressenti: null,
  exercices: [{ exercice: 'developpe', nom: 'Développé couché', unite: 'rep', series: [{ poids: 60, nombre: 10, le: 1100 }, { poids: 60, nombre: 8, le: 1200 }] }],
}

describe('déroulement', () => {
  it('enchaîne séries, repos et exercices jusqu’au bilan', () => {
    let e: EnCours = { ...debut(), poids: 50 }
    expect(e.nombre).toBe(12)
    e = seriefinie(e, [], T + 10_000)
    expect([e.phase, e.i, e.finRepos, e.poids]).toEqual(['repos', 0, T + 70_000, 50])
    e = seriefinie(reposFini(e, T + 70_000), [], T + 90_000)
    expect([e.phase, e.i, e.poids]).toEqual(['repos', 1, null])
    e = seriefinie(passerRepos(e, T + 95_000), [], T + 100_000)
    // gainage : la fin du repos lance le chronomètre
    e = reposFini(e, T + 160_050)
    expect([e.i, e.phase, e.chrono]).toEqual([2, 'serie', T + 160_000])
    e = seriefinie(e, [], T + 200_000)
    expect(e.phase).toBe('bilan')
    const f = terminer(e, T + 210_000)!
    expect(f.exercices.map((x) => x.series.map((y) => y.nombre))).toEqual([[12, 12], [12], [40]])
    expect(volume(f)).toBe(50 * 12 + 50 * 12)
    expect(dureeSeance(f)).toBe(210_000)
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
  })
  it('garde les répétitions choisies avant « Série finie », puis revient au programme', () => {
    const e = seriefinie({ ...debut(), poids: 50, nombre: 9 }, [], T)
    expect(e.lignes[0].faites).toMatchObject([{ poids: 50, nombre: 9 }])
    expect(e.nombre).toBe(12)
  })
  it('reprend la charge précédente et les répétitions programmées', () => {
    let e = debut([passee])
    expect([e.poids, e.nombre]).toEqual([60, 12])
    e = seriefinie({ ...e, poids: 62.5 }, [passee], T)
    // le poids du jour l'emporte, les répétitions restent celles du programme
    expect([e.poids, e.nombre]).toEqual([62.5, 12])
    expect(derniereFois('developpe', [passee, { ...passee, id: 'q', debut: 5000, exercices: [] }])?.series).toHaveLength(2)
    expect(derniereFois('squat', [passee])).toBeNull()
  })
  it('corrige la dernière série et reporte le poids', () => {
    const e = corriger(seriefinie({ ...debut(), poids: 50 }, [], T), { poids: 55, nombre: 11 })
    expect(e.lignes[0].faites[0]).toMatchObject({ poids: 55, nombre: 11 })
    expect(e.poids).toBe(55)
    const x = pasFinie(e)
    expect([x.phase, x.i, faitesEnCours(x), x.poids]).toEqual(['serie', 0, 0, 55])
  })
  it('passe, reprend, ajoute et remplace', () => {
    let e = passerExercice(debut(), [], T)
    expect(e.i).toBe(1)
    e = passerExercice(passerExercice(e, [], T), [], T)
    expect(e.phase).toBe('bilan')
    expect(terminer(e, T)).toBeNull()
    e = faireQuandMeme(e, 0, [])
    expect([e.phase, e.i]).toEqual(['serie', 0])
    e = seriefinie(e, [], T)
    const x = cat.get('developpe-halteres')!
    e = remplacer(e, nouvelleLigne(x, { objectif: 'muscle', niveau: 'moyen' }), x, [])
    expect(e.lignes.map((l) => [l.exercice, l.series, l.faites.length]).slice(0, 2)).toEqual([['developpe', 1, 1], ['developpe-halteres', 1, 0]])
    e = seriefinie(passerRepos(e, T), [], T + 1)
    expect(e.phase).toBe('bilan')
    e = ajouterSerie(e, [])
    expect([e.phase, e.lignes[e.i].exercice, e.lignes[e.i].series]).toEqual(['serie', 'developpe-halteres', 2])
  })
  it('gère le repos : plus, moins, pause', () => {
    const e = seriefinie(debut(), [], T)
    expect(changerRepos(e, 15, T).finRepos).toBe(T + 75_000)
    expect(changerRepos(e, -90, T).finRepos).toBe(T)
    const p = reprendre(mettreEnPause(e, T + 20_000), T + 80_000)
    expect([p.finRepos, p.pause]).toEqual([T + 120_000, null])
    const c = lancerChrono(debut(), T)
    expect(reprendre(mettreEnPause(c, T), T + 1000).chrono).toBe(T + MISE_EN_PLACE + 1000)
  })
  it('sans repos, passe directement à la série suivante', () => {
    const e = seriefinie(commencer({ ...s, exercices: [ligne('l1', 'developpe', 2, 0)] }, cat, [], 'x', T), [], T)
    expect([e.phase, e.i]).toEqual(['serie', 0])
  })
  it('ne compte pas les longues absences', () => {
    const e = seriefinie(debut(), [], T + 60_000)
    const f = terminer(e, T + 86_400_000)!
    expect(f.fin).toBe(T + 60_000)
    expect(dureeSeance(f)).toBe(60_000)
  })
})

describe('mode Guidé', () => {
  const guide = (x = s) => commencer(x, cat, [], 'g', T, { mode: 'guide', tempo: 3 })
  it('un arrêt à zéro garde le poids et permet de repartir sans série fantôme', () => {
    const e = { ...guide(), poids: 40 }
    const arret = seriefinie(lancerGuide(e, T, 0), [], T + 500)
    expect(arret).toEqual(e)
    expect(terminer(arret, T + 500)).toBeNull()
    const reprise = lancerGuide(arret, T + 1000)
    expect(repetitions(reprise, reprise.chrono!)).toBe(0)
    const suite = seriefinie(reprise, [], reprise.chrono! + 3100)
    expect(suite.lignes[0].faites).toMatchObject([{ poids: 40, nombre: 1 }])
  })
  it('prépare, compte au rythme des bips et finit au maximum', () => {
    const e = lancerGuide({ ...guide(), poids: 50 }, T)
    expect(e.chrono).toBe(T + 8000)
    expect(finPrevue(e)).toBe(T + 8000 + 36_000)
    expect(repetitions(e, T)).toBe(0)
    expect(repetitions(e, T + 8000 + 10_000)).toBe(3)
    const f = seriefinie(e, [], finPrevue(e)!)
    expect([f.lignes[0].faites[0].nombre, f.phase]).toEqual([12, 'repos'])
    // arrêt pendant la 4e répétition : 3 sont notées
    expect(seriefinie(e, [], T + 18_000).lignes[0].faites[0].nombre).toBe(3)
  })
  it('enchaîne après le repos, même passé, et laisse se placer si l’app dormait', () => {
    const e = seriefinie(lancerGuide(guide(), T), [], T + 44_000)
    expect(reposFini(e, e.finRepos + 150).chrono).toBe(e.finRepos)
    expect(reposFini(e, e.finRepos + 60_000).chrono).toBe(e.finRepos + 68_000)
    const p = passerRepos(e, T + 50_000)
    expect([p.phase, p.finRepos]).toEqual(['repos', T + 55_000])
  })
  it('garde les deux bornes programmées et leurs bips malgré les temps conseillés', () => {
    const l = { ...ligne('g', 'gainage', 2), min: 30, max: 45 }
    const h: SeanceFaite[] = [{ ...passee, exercices: [{ exercice: 'gainage', nom: 'Gainage', unite: 's', series: [35, 43].map((nombre) => ({ poids: null, nombre, le: 1100 })) }] }]
    const ouvrir = () => lancerGuide(commencer({ ...s, exercices: [l] }, cat, h, 'g', T, { mode: 'guide', tempo: 3 },
      (x) => conseiller(x, cat.get(x.exercice)!, h, T, cat)), T)
    let e = ouvrir()
    for (const n of [35, 43]) {
      const a = aFaireIci(e)
      expect(e.lignes[0].conseil?.nombres[a.k]).toBe(n)
      expect([a.min, a.max, e.nombre]).toEqual([30, 45, 45])
      expect(bipsChrono(0, a.min, a.max).slice(-2).map((b) => b.dans)).toEqual([30, 45])
      expect(finPrevue(e)).toBe(e.chrono! + 45_000)
      e = seriefinie(e, h, finPrevue(e)!)
      expect(e.lignes[0].faites.at(-1)!.nombre).toBe(45)
      e = reposFini(e, e.finRepos)
    }
    h[0].exercices[0].series[0].difficulte = 5
    expect(ouvrir().nombre).toBe(45)
    l.min = l.max = 25
    expect(ouvrir().nombre).toBe(25)
  })
  it('ne lance pas seul un mouvement à ménager, même sans charge', () => {
    const x = { ...s, exercices: [ligne('a', 'developpe', 1), ligne('b', 'pompes', 1)] }
    const e = commencer(x, cat, [], 'e', T, { mode: 'guide', tempo: 3 }, (l) =>
      l.id === 'b' ? { poids: null, nombres: [12], texte: 'À ménager', depart: true } : null)
    const repos = seriefinie(e, [], T + 1000), suite = reposFini(repos, repos.finRepos)
    expect([suite.i, suite.chrono, choisirPoids(suite)]).toEqual([1, null, true])
    expect(lancerGuide(suite, T).chrono).toBe(T + 8000)
  })
  it('attend aussi la confirmation d’une charge à revoir après un repos', () => {
    const x = { ...s, exercices: [ligne('a', 'pompes', 1), { ...ligne('b', 'developpe', 1), poids: { kg: 40, le: 1 } }] }
    const e = commencer(x, cat, [], 'e', T, { mode: 'guide', tempo: 3 }, (l) =>
      l.id === 'b' ? { poids: 20, nombres: [12], texte: 'Départ', depart: true } : null)
    const repos = seriefinie(e, [], T + 1000), suite = reposFini(repos, repos.finRepos)
    expect([suite.poids, suite.chrono, choisirPoids(suite)]).toEqual([40, null, true])
    expect(lancerGuide(suite, T).chrono).toBe(T + 8000)
  })
  it('attend le poids réel quand un écart donnerait une charge négative', () => {
    const l = { ...ligne('x', 'curl', 2), ecarts: [0, -10] }
    const repos = seriefinie({ ...guide({ ...s, exercices: [l] }), poids: 5 }, [], T + 1)
    const suite = reposFini(repos, repos.finRepos)
    expect([suite.poids, suite.chrono, choisirPoids(suite)]).toEqual([null, null, true])
    expect(poidsSuivant(suite, 4).lignes[0].faites[0].poids).toBe(5)
  })
  it('laisse les distances à la personne', () => {
    const e = guide({ ...s, exercices: [{ ...ligne('l1', 'course', 1), min: 500, max: 500 }] })
    expect(automatique(e)).toBe(false)
    expect(finPrevue({ ...e, chrono: T })).toBeNull()
    expect(seriefinie(e, [], T + 1).lignes[0].faites[0].nombre).toBe(500)
  })
  it('note le poids oublié sur la série faite', () => {
    const e = poidsSuivant(seriefinie(lancerGuide(guide(), T), [], T + 44_000), 40)
    expect([e.poids, e.lignes[0].faites[0].poids]).toEqual([40, 40])
    expect(poidsSuivant(e, 45).lignes[0].faites[0].poids).toBe(40)
  })
  it('s’interrompt sans compter ce qui n’a pas été fait', () => {
    const e = interrompre(lancerGuide(guide(), T), T + 90_000)
    expect([e.chrono, e.pause, faitesEnCours(e)]).toEqual([null, T + 90_000, 0])
  })
  it('revient d’un autre écran : le repos reprend, une série guidée coupée repart de sa préparation', () => {
    const repos = seriefinie(guide(), [], T)
    expect(revenirEnSeance(mettreEnPause(repos, T + 10_000), T + 60_000)).toEqual({ ...repos, finRepos: repos.finRepos + 50_000 })
    const serie = lancerGuide(guide(), T)
    expect(revenirEnSeance(mettreEnPause(serie, T + 20_000), T + 60_000)).toEqual({ ...serie, chrono: null })
    // sans pause, on ne touche à rien
    expect(revenirEnSeance(serie, T + 60_000)).toEqual(serie)
  })
  it('garde des préférences valables', () => {
    expect(lirePreferences(undefined)).toEqual({ mode: 'libre', tempo: 3, couleurs: true })
    expect(lirePreferences({ mode: 'guide', tempo: 99 })).toEqual({ mode: 'guide', tempo: 3, couleurs: true })
    expect(lirePreferences({ depart: 'derniere' }).depart).toBe('derniere')
    expect(lirePreferences({ depart: 'autre' })).not.toHaveProperty('depart')
    // les muscles sont en couleur tant que la personne ne les a pas cachés
    expect(lirePreferences({ mode: 'guide', tempo: 3, couleurs: false }).couleurs).toBe(false)
    expect([2, 7, 7.5].map((tempo) => lirePreferences({ mode: 'guide', tempo }).tempo)).toEqual([2, 7, 3])
  })
  it('place les bips au départ, à la poussée et à la fin', () => {
    expect(bipsRepetitions(0, 2, 3).map((b) => [Number(b.dans.toFixed(2)), b.note])).toEqual([[0, 1320], [1.65, 990], [3, 440], [4.65, 990], [6, 660]])
    // tirer : la note haute d'abord
    expect(bipsRepetitions(0, 2, 3, true).map((b) => b.note)).toEqual([1320, 440, 990, 440, 660])
  })
})

describe('textes et bips', () => {
  it('résume clairement', () => {
    expect(normal(texteSeries(passee.exercices[0].series, 'rep'))).toBe('60 kg × 10, 8')
    expect(normal(texteSeries([{ poids: 60, nombre: 10, le: 1 }, { poids: 62.5, nombre: 8, le: 2 }], 'rep'))).toBe('60 kg × 10 puis 62,5 kg × 8')
    expect(normal(texteSeries([{ poids: null, nombre: 40, le: 1 }], 's'))).toBe('40 s')
    expect(normal(texteDuree(75 * 60_000))).toBe('1 h 15')
    expect(horloge(95)).toBe('1:35')
  })
  it('sonne à 10 secondes, puis 3, 2, 1 et la fin', () => {
    expect(bipsRepos(60).map((b) => b.dans)).toEqual([50, 57, 58, 59, 60])
    expect(bipsRepos(2.5).map((b) => b.dans)).toEqual([0.5, 1.5, 2.5])
    expect(bipsChrono(5, 30, 45).map((b) => b.dans)).toEqual([2, 3, 4, 5, 35, 50])
    expect(bipsChrono(-32, 30, 45).map((b) => b.dans)).toEqual([13])
  })
})
