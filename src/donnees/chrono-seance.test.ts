import { describe, expect, it } from 'vitest'
import { avancerChrono, raccourciActif, validerSerie } from './chrono-seance'
import { catalogue } from './exercices'
import { commencer, confirmerCotes, cotesAConfirmer, faitesEnCours, finPrevue, lancerGuide, lirePreferences, lireSeanceFaite, mettreEnPause, PREPARATION, reprendre, terminer, volume } from './seance'
import { seanceCardio } from './semaine'

const T = 1_000_000, cat = catalogue()
const serie = (exercice = 'pompes', mode: 'guide' | 'libre' = 'guide', repos = 60) =>
  commencer({ id: 's', nom: 'Essai', exercices: [{ id: 'l', exercice, series: 3, min: 12, max: 12, repos }] },
    cat, [], 'x', T, { mode, tempo: 3 })
const guide = lancerGuide(serie(), T)
const depart = guide.chrono!, fin = finPrevue(guide)!
const cardio = lancerGuide(commencer(seanceCardio('velo', 20, cat), cat, [], 'c', T, { mode: 'guide', tempo: 3 }), T)

describe('SPORT-01 et ARCH-02 — reprise avant toute fin automatique', () => {
  it('relance la préparation si elle était encore en cours à la réouverture', () => {
    const t = depart - 1000
    const x = avancerChrono(guide, [], t, null)!.suite
    expect([x.chrono, x.pause, faitesEnCours(x)]).toEqual([t + PREPARATION, null, 0])
    expect(avancerChrono(x, [], t + 200, t)).toBeNull()
  })

  it.each([depart, depart + 15_000, fin, T + 91_000])('à %i, une réouverture sans preuve d’effort attend la personne', (t) => {
    const x = avancerChrono(guide, [], t, null)!
    expect(x.signal).toBeUndefined()
    expect(x.suite).toEqual({ ...guide, pause: t, chrono: null })
    expect(avancerChrono(x.suite, [], t + 5000, null)).toBeNull()
    const reprise = reprendre(x.suite, t + 60_000)
    expect(avancerChrono(reprise, [], t + 60_000, t + 60_000)!.suite.chrono).toBe(t + 60_000 + PREPARATION)
  })

  it('un trou pendant la préparation la relance, un trou pendant la série la suspend', () => {
    const t = fin + 5000
    expect(avancerChrono(guide, [], t, T + 1000)!.suite).toEqual(lancerGuide(guide, t))
    expect(avancerChrono(guide, [], t, depart + 1000)!.suite).toEqual({ ...guide, chrono: null, pause: t })
    expect(validerSerie(guide, [], t, depart + 1000, 0).pause).toBe(t)
  })

  it('en continu, valide une fois à l’échéance et conserve les séries faites après un long repos', () => {
    expect(avancerChrono(guide, [], fin - 1, fin - 200)).toBeNull()
    const finie = avancerChrono(guide, [], fin + 150, fin - 50)!
    expect(finie.signal).toBe('finSerie')
    const repos = finie.suite
    expect(repos.lignes[0].faites).toEqual([{ nombre: 12, poids: null, le: fin }])
    expect(avancerChrono(repos, [], repos.finRepos - 500, null)).toBeNull()
    const t = repos.finRepos + 91_000
    const reprise = avancerChrono(repos, [], t, null)!
    expect(reprise.signal).toBe('finRepos')
    expect([reprise.suite.chrono, faitesEnCours(reprise.suite)]).toEqual([t + PREPARATION, 1])
    const interrompue = avancerChrono(reprise.suite, [], t + 91_000, null)!.suite
    expect(interrompue.lignes).toEqual(repos.lignes)
  })

  it('une pause volontaire décale le chrono de toute la durée de la pause', () => {
    const t = depart + 3000
    const x = reprendre(mettreEnPause(guide, t), t + 90_000)
    expect(x.chrono).toBe(depart + 90_000)
    expect(avancerChrono(x, [], t + 90_000, t + 90_000)).toBeNull()
  })

  it('attend le dessin ou le poids et ne fait pas avancer une distance automatiquement', () => {
    expect(avancerChrono(serie(), [], T, null, true)).toBeNull()
    expect(avancerChrono(serie('developpe'), [], T, null)).toBeNull()
    expect(avancerChrono(serie('course'), [], T, null)).toBeNull()
    expect(avancerChrono(serie(), [], T, null)!.suite).toEqual(guide)
  })

  it('préserve la durée du cardio même à la réouverture après la fin', () => {
    const t = finPrevue(cardio)!
    expect(avancerChrono(cardio, [], t - 1000, null)).toBeNull()
    const x = avancerChrono(cardio, [], t + 91_000, null)!.suite
    expect(x.phase).toBe('bilan')
    expect(x.lignes[0].faites).toEqual([{ nombre: 1200, poids: null, le: t }])
    expect(avancerChrono(x, [], t + 91_200, t + 91_000)).toBeNull()
  })
})

describe('UX-01 — validation d’une série', () => {
  it('le raccourci exige un choix explicite dans les deux modes et ne coupe jamais un cardio', () => {
    const oui = lirePreferences({ toucherEcran: true })
    for (const e of [serie('pompes', 'libre'), guide]) {
      for (const p of [undefined, {}, { toucherEcran: 'oui' }, { toucherEcran: false }]) {
        expect(raccourciActif(e, lirePreferences(p))).toBe(false)
      }
      expect(raccourciActif(e, oui)).toBe(true)
    }
    expect(raccourciActif(cardio, oui)).toBe(false)
  })

  it('un double toucher ne valide pas deux séries même sans repos', () => {
    const e = serie('pompes', 'libre', 0)
    const une = validerSerie(e, [], T, T - 100, 0)
    expect([une.phase, faitesEnCours(une)]).toEqual(['serie', 1])
    expect(validerSerie(une, [], T + 250, T + 200, T)).toBe(une)
    expect(faitesEnCours(validerSerie(une, [], T + 1500, T + 1400, T))).toBe(2)
  })

  it('un arrêt volontaire en guidé respecte la préparation puis note les répétitions terminées', () => {
    expect(validerSerie(guide, [], depart - 1000, depart - 1200, 0)).toBe(guide)
    const x = validerSerie(guide, [], depart + 9500, depart + 9400, 0)
    expect(x.lignes[0].faites[0].nombre).toBe(3)
    expect(validerSerie(x, [], depart + 9600, depart + 9500, 0)).toBe(x)
    expect(validerSerie(guide, [], fin + 100, fin - 100, 0).lignes[0].faites[0].le).toBe(fin)
  })

  it('en libre, un geste démarre le chronomètre et un autre l’arrête', () => {
    const x = validerSerie(serie('gainage', 'libre'), [], T, T, 0)
    expect(x.chrono).not.toBeNull()
    expect(validerSerie(x, [], T + 1300, T + 1200, T)).toBe(x)
    const t = x.chrono! + 9000
    expect(validerSerie(x, [], t, t - 100, T).lignes[0].faites[0].nombre).toBe(9)
  })
})

describe('SPORT-07 — arrêt guidé par bras', () => {
  const base = serie('curl')
  const e = { ...base, lignes: base.lignes.map((x) => ({ ...x, cote: 'bras' as const })), poids: 10, chrono: T }
  const arret = (n: number) => validerSerie(e, [], T + n * 3000, T + n * 3000 - 150, 0)
  const relue = (x: typeof base) => lireSeanceFaite(JSON.parse(JSON.stringify(terminer(x, T + 95_000))))!
  it('avant la première paire, aucune série ou charge fictive', () => {
    expect(faitesEnCours(arret(0))).toBe(0)
    const x = arret(1)
    expect(cotesAConfirmer(x)).toEqual({ cote: 'bras', total: 1, paires: 0 })
    expect(terminer(x, T + 4000)).toBeNull()
    expect(faitesEnCours(confirmerCotes(x, [], T + 5000, 0))).toBe(0)
    expect(confirmerCotes(x, [], T + 5000, 0.5)).toBe(x)
  })
  it('deux répétitions et la série complète donnent le volume réel après relecture', () => {
    expect(volume(relue(arret(2)))).toBe(20)
    expect(volume(relue(arret(24)))).toBe(240)
  })
  it('après trois répétitions, conserve la pause jusqu’à la confirmation du nombre par bras', () => {
    const x = JSON.parse(JSON.stringify(arret(3)))
    expect(cotesAConfirmer(x)).toEqual({ cote: 'bras', total: 3, paires: 1 })
    expect(avancerChrono(x, [], T + 91_000, null)).toBeNull()
    expect(faitesEnCours(x)).toBe(0)
    expect(volume(relue(confirmerCotes(x, [], T + 92_000, 1)))).toBe(20)
    expect(volume(relue(confirmerCotes(x, [], T + 92_000, 2)))).toBe(40)
  })
})
