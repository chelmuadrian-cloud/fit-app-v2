/** Étape E : échauffement, poids par série, saut de poids, par jambe ou par bras, étoiles et progression. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gains } from './boutique'
import { conseiller, proposer } from './coach'
import { catalogue } from './exercices'
import { changerLigne, coteDe, duree, lireProgramme, reglable, remplacerLigne, texteLigne, type Ligne, type Programme } from './programme'
import { points, records, suivis } from './progres'
import { lireSauvegarde } from './sauvegarde'
import {
  aFaire, chauffes, commencer, corriger, derniereFaite, derniereNotee, dureeSeance, finPrevue, lancerGuide, lireSeanceFaite, nombreSeries, pasFinie, passerExercice, passerRepos, PREPARATION, remplacer, repetitions, reposFini, sauterEchauffement, seriefinie, terminer, totalRepetitions, volume,
  type EnCours, type SeanceFaite,
} from './seance'

const cat = catalogue(), T = 1_800_000_000_000, MIN = 60_000, J = 86_400_000
const net = (x: string) => x.replaceAll('\u00a0', ' ')
const ligne = (exercice: string, x: Partial<Ligne> = {}): Ligne => ({ id: exercice, exercice, series: 3, min: 8, max: 12, repos: 120, ...x })
const debut = (l: Ligne[], h: SeanceFaite[] = [], mode: 'libre' | 'guide' = 'libre') => commencer({ id: 's', nom: 'Essai', exercices: l }, cat, h, 'x', T, { mode, tempo: 3 }, (x) => conseiller(x, cat.get(x.exercice)!, h, T, cat))
const fois = (exercice: string, series: [number | null, number, number?][], il_y_a = 3, x: Partial<SeanceFaite> = {}): SeanceFaite => ({
  id: `f${il_y_a}`, seance: 's', nom: 'x', debut: T - il_y_a * J, fin: T - il_y_a * J + 40 * MIN, ressenti: null, prevu: { series: series.length, jours: 3 },
  exercices: [{ exercice, nom: 'x', unite: 'rep', series: series.map(([poids, nombre, d], k) => ({ poids, nombre, le: T - il_y_a * J + (k + 1) * 9 * MIN, ...(d && { difficulte: d as 5 }) })) }], ...x,
})
/** Fait la série affichée, puis passe le repos. */
const faire = (e: EnCours, t: number) => passerRepos(seriefinie(e, [], t), t + 1)

describe('l’échauffement', () => {
  it('propose la moitié, les trois quarts, puis presque tout, arrondis vers le bas et jamais sous la barre vide', () => {
    expect(chauffes(3, 100, cat.get('developpe')!)).toEqual([{ poids: 50, nombre: 8 }, { poids: 75, nombre: 4 }, { poids: 90, nombre: 2 }])
    expect(chauffes(2, 32.5, cat.get('developpe')!).map((x) => x.poids)).toEqual([20, 22.5])
    expect(chauffes(1, 20, cat.get('developpe')!)[0].poids).toBe(20)
    expect(chauffes(2, 7, cat.get('rowing-halteres')!).map((x) => x.poids)).toEqual([3, 5])
    expect(chauffes(1, 1, cat.get('rowing-halteres')!)[0].poids).toBe(1)
    expect(chauffes(2, null, cat.get('developpe')!).map((x) => x.poids)).toEqual([null, null])
  })
  it('se fait avant les vraies séries, avec un repos court, puis laisse la place au poids du jour', () => {
    const h = [fois('developpe', [[60, 10], [60, 9], [60, 8]])]
    let e = debut([ligne('developpe', { echauffement: 2 }), ligne('pompes')], h)
    expect([aFaire(e.lignes[0]), e.poids, e.nombre]).toEqual([{ chauffe: true, k: 0, n: 2, min: 8, max: 8 }, 30, 8])
    e = seriefinie(e, h, T + MIN)
    expect([e.phase, e.i, e.finRepos, e.poids, e.nombre]).toEqual(['repos', 0, T + 2 * MIN, 45, 4])
    expect([derniereFaite(e)?.chauffe, derniereNotee(e)]).toEqual([true, null])
    e = seriefinie(reposFini(e, T + 2 * MIN), h, T + 3 * MIN)
    expect([aFaire(e.lignes[0]), e.poids]).toEqual([{ chauffe: false, k: 0, n: 3, min: 12, max: 12 }, 60])
    e = seriefinie(reposFini(e, T + 4 * MIN), h, T + 5 * MIN)
    expect([e.finRepos, derniereFaite(e)?.chauffe]).toEqual([T + 7 * MIN, false])
  })
  it('ne compte nulle part : ni séries, ni volume, ni records, ni points, ni progression', () => {
    const faits = (echauffement?: number) => {
      let e = debut([ligne('developpe', { series: 2, ...(echauffement && { echauffement }) })])
      e = { ...e, poids: 20 }
      if (echauffement) for (let k = 0; k < echauffement; k++) e = faire({ ...e, poids: 200, nombre: 99 }, T + (k + 1) * MIN)
      for (let k = 0; k < 2; k++) e = faire({ ...e, poids: 50, nombre: 10 }, T + (k + 1) * 10 * MIN)
      return terminer(e, T + 30 * MIN, 3)!
    }
    const avec = faits(3), sans = faits()
    expect(avec.exercices[0].echauffement).toHaveLength(3)
    expect([nombreSeries(avec), volume(avec), avec.prevu]).toEqual([nombreSeries(sans), volume(sans), sans.prevu])
    expect(gains([avec])).toEqual(gains([sans]))
    expect(records(suivis([avec])[0])).toEqual(records(suivis([sans])[0]))
    const l = ligne('developpe', { series: 2 }), e = cat.get('developpe')!
    expect(conseiller(l, e, [avec], T + 3 * J, cat)).toEqual(conseiller(l, e, [sans], T + 3 * J, cat))
    expect(dureeSeance(avec)).toBe(dureeSeance(sans))
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(avec)))).toEqual(avec)
  })
  it('se passe, se refait, et disparaît avec l’exercice qu’on passe', () => {
    const h = [fois('developpe', [[60, 10], [60, 10], [60, 10]])]
    const e = debut([ligne('developpe', { echauffement: 2 }), ligne('pompes')], h)
    const s = sauterEchauffement(e, h)
    expect([aFaire(s.lignes[0]).chauffe, s.poids]).toEqual([false, 60])
    // Si l'historique disparaît, l'avis du coach ne suffit pas à fixer une charge.
    expect(sauterEchauffement(e, []).poids).toBeNull()
    const programme = debut([ligne('developpe', { echauffement: 2, poids: { kg: 40, le: 1 } })], h)
    expect(sauterEchauffement(programme, []).poids).toBe(40)
    const un = seriefinie(e, [], T + MIN), r = pasFinie(un)
    expect([aFaire(r.lignes[0]).k, r.phase, r.poids]).toEqual([0, 'serie', 30])
    expect(aFaire(sauterEchauffement(faire(e, T + MIN), []).lignes[0]).chauffe).toBe(false)
    expect(passerExercice(e, [], T).i).toBe(1)
    expect(terminer(un, T + 2 * MIN)).toBeNull()
  })
  it('suit l’exercice qu’on met à la place, seulement s’il se charge', () => {
    const e = debut([ligne('developpe', { echauffement: 2 })])
    expect(remplacer(e, ligne('developpe-halteres', { poids: { kg: 20, le: T } }), cat.get('developpe-halteres')!, []).lignes[0].chauffe?.prevues).toEqual([{ poids: 10, nombre: 8 }, { poids: 15, nombre: 4 }])
    expect(remplacer(e, ligne('pompes'), cat.get('pompes')!, []).lignes[0].chauffe).toBeUndefined()
    for (const x of ['pompes', 'gainage', 'sled-push']) expect(debut([ligne(x, { echauffement: 2, ...(x === 'sled-push' && { kg: 100 }) })]).lignes[0].chauffe, x).toBeUndefined()
  })
  it('en Guidé : le nombre prévu de bips, et on attend si le vrai poids est encore inconnu', () => {
    const e = lancerGuide(debut([ligne('developpe', { echauffement: 1 })], [fois('developpe', [[60, 10], [60, 10], [60, 10]])], 'guide'), T)
    expect(finPrevue(e)).toBe(T + PREPARATION + 8 * 3000)
    const inconnu = seriefinie({ ...lancerGuide(debut([ligne('developpe', { echauffement: 1 })], [], 'guide'), T), poids: 20 }, [], T + 40_000)
    expect(inconnu.poids).toBeNull()
    expect(reposFini(inconnu, inconnu.finRepos).chrono).toBeNull()
  })
})

describe('un poids par série', () => {
  const l = ligne('developpe', { ecarts: [0, 2, 4] }), e = cat.get('developpe')!
  it('donne à chaque série son poids, même si le résultat précédent diffère', () => {
    let x = debut([{ ...l, series: 4, poids: { kg: 20, le: T } }])
    const vus: (number | null)[] = []
    for (let k = 0; k < 4; k++) { vus.push(x.poids); x = faire(x, T + (k + 1) * MIN) }
    expect(vus).toEqual([20, 22, 24, 24])
    x = seriefinie({ ...debut([{ ...l, poids: { kg: 20, le: T } }]), poids: 25 }, [], T + MIN)
    expect(x.poids).toBe(22)
    expect(corriger(x, { poids: 30 }).poids).toBe(22)
    expect(corriger(x, { nombre: 9 }).poids).toBe(22)
    expect(corriger({ ...x, poids: 26 }, { poids: 30 }).poids).toBe(26)
    // Un écart impossible attend le véritable poids au lieu de noter zéro.
    expect(seriefinie({ ...debut([ligne('developpe', { ecarts: [0, -30] })]), poids: 20 }, [], T).poids).toBeNull()
  })
  it('garde la première charge comme référence si des écarts sont prévus', () => {
    const h = [fois('developpe', [[20, 12], [22, 12], [24, 12]])]
    expect(conseiller(l, e, h, T, cat)?.poids).toBe(20)
    expect(conseiller(ligne('developpe'), e, h, T, cat)?.poids).toBe(24)
    expect(net(texteLigne({ ...l, poids: { kg: 22.5, le: T } }, e))).toBe('3 × 12, 22,5 à 26,5 kg, repos 2 min')
    const d = { historique: h, pesees: [], profil: null, genes: [{ zone: 'epaule' as const, cote: 'g' as const, evite: false, le: T - J }] }
    expect(proposer(l, e, d, T, cat)?.poids).toBe(20)
  })
})

describe('la progression', () => {
  const e = cat.get('developpe')!
  it('propose le saut choisi sans l’appliquer', () => {
    const h = [3, 6, 9].map((j) => fois('developpe', [[100, 12], [100, 12], [100, 12, 2]], j))
    for (const saut of [undefined, 1, 2, 2.5, 5]) {
      expect(conseiller(ligne('developpe', { saut }), e, h, T, cat)).toMatchObject({ poids: 100, proposition: { poids: 100 + (saut ?? 2.5) } })
    }
  })
  it('attend une séance complète avec des charges comparables avant de proposer une hausse ou une baisse', () => {
    const poids = (notes: [number | null, number][], x: Partial<Ligne> = {}) =>
      conseiller(ligne('developpe', x), e, [fois('developpe', notes), fois('developpe', notes, 6)], T, cat)?.poids
    expect(poids([[40, 12], [null, 12], [40, 12]])).toBe(40)
    expect(poids([[40, 12], [50, 12], [40, 12]])).toBe(40)
    expect(poids([[40, 12], [40, 12], [40, 12]], { ecarts: [0, 2, 4] })).toBe(40)
    expect(poids([[40, 12], [40, 12], [40, 12]], { deux: true })).toBeUndefined()
    expect(poids([[40, 7]])).toBe(40)
  })
  it('respecte une série très dure ou des séries souvent difficiles', () => {
    const f = (...d: number[]) => conseiller(ligne('developpe'), e, [fois('developpe', d.map((x) => [40, 12, x]))], T, cat)!
    expect(f(5, 5, 5)).toMatchObject({ poids: 40, texte: expect.stringMatching(/difficile/) })
    expect([f(3, 3, 5).poids, f(4, 4, 3).poids, f(4, 4, 4).poids]).toEqual([40, 40, 40])
    expect([f(3, 4, 3).poids, f(2, 1, 1).poids]).toEqual([40, 40])
    const p = conseiller(ligne('pompes'), cat.get('pompes')!, [fois('pompes', [[null, 12, 5], [null, 12, 5], [null, 12, 5]])], T, cat)
    expect(p).toBeNull()
  })
  it('ne fait pas monter une charge après une série très dure même si les autres sont sans note', () => {
    const suivant = (note?: number) => conseiller(ligne('developpe'), e, [fois('developpe', [[40, 12], [40, 12, note], [40, 12]])], T, cat)
    expect(suivant(5)?.poids).toBe(40)
    expect(suivant(4)?.poids).toBe(40)
    expect(suivant()?.poids).toBe(40)
  })
  it('ne généralise pas une pointe de poids et respecte les répétitions du programme', () => {
    const d = { historique: [fois('developpe', [[40, 10], [42.5, 9], [40, 8]])], pesees: [], profil: null }
    expect(proposer(ligne('developpe'), e, d, T, cat)).toMatchObject({ poids: 40, nombres: [12, 12, 12] })
  })
})

describe('par jambe ou par bras', () => {
  it('trouve le mot juste, compte les deux côtés dans le volume, et garde ce qui est noté', () => {
    expect(['fentes', 'curl', 'rowing-halteres', 'developpe-halteres', 'releve-jambes', 'presse'].map((x) => coteDe(cat.get(x)!))).toEqual(['jambe', 'bras', 'bras', 'bras', 'cote', 'jambe'])
    let e = debut([ligne('fentes', { series: 2, cote: 'jambe' })])
    for (let k = 0; k < 2; k++) e = faire({ ...e, poids: 10, nombre: 8 }, T + (k + 1) * MIN)
    const f = terminer(e, T + 5 * MIN)!
    expect([f.exercices[0].cote, volume(f), f.exercices[0].series[0].nombre]).toEqual(['jambe', 320, 8])
    const s = suivis([f])[0]
    expect([points(s, 'volume')[0].valeur, points(s, 'total')[0].valeur, points(s, 'nombre')[0].valeur, points(s, 'poids')[0].valeur]).toEqual([320, 32, 8, 10])
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    expect(net(texteLigne(ligne('fentes', { cote: 'jambe', poids: { kg: 9, le: T } }), cat.get('fentes')!))).toBe('3 × 12 par jambe, 9 kg, repos 2 min')
  })
  it('en Guidé, une série fait les deux côtés et note par côté', () => {
    const e = { ...debut([ligne('fentes', { cote: 'jambe' })], [], 'guide'), poids: 10, chrono: T }
    expect([totalRepetitions(e), finPrevue(e)]).toEqual([24, T + 24 * 3000])
    expect(repetitions(e, T + 17 * 3000)).toBe(17)
    const note = (t: number) => seriefinie(e, [], t).lignes[0].faites[0].nombre
    expect([note(finPrevue(e)!), note(T + 16 * 3000), note(T + 6000)]).toEqual([12, 8, 1])
    for (const n of [1, 17]) expect(seriefinie(e, [], T + n * 3000)).toEqual({ ...e, pause: T + n * 3000 })
    expect(seriefinie(e, [], T + 1000).lignes[0].faites).toEqual([])
  })
  it('allonge la durée estimée, comme l’échauffement', () => {
    const s = (x: Partial<Ligne>) => duree({ id: 's', nom: 's', exercices: [ligne('fentes', x)] }, cat)
    expect(s({ cote: 'jambe' }) - s({})).toBe(3 * 12 * 3.5)
    expect(s({ echauffement: 2 }) - s({})).toBe(160)
  })
})

describe('le programme', () => {
  const p = (l: Ligne): Programme => ({ id: 'a', nom: 'P', base: '', plan: [], seances: [{ id: 's', nom: 'S', exercices: [l] }] })
  const relu = (l: unknown) => lireProgramme(JSON.parse(JSON.stringify(p(l as Ligne))), cat)?.seances[0].exercices[0]
  it('garde les réglages, et laisse de côté ce qui est abîmé sans perdre l’exercice', () => {
    const l = ligne('developpe', { ecarts: [0, 2, -4.5], echauffement: 3, saut: 2.5, cote: 'bras' })
    expect(relu(l)).toEqual(l)
    for (const x of [{ ecarts: [] }, { ecarts: ['2'] }, { ecarts: 5 }, { ecarts: Array(11).fill(0) }, { echauffement: 4 }, { echauffement: 0 }, { echauffement: 1.5 }, { saut: 3 }, { saut: '1' }, { cote: 'pied' }]) expect(relu({ ...ligne('developpe'), ...x }), JSON.stringify(x)).toEqual(ligne('developpe'))
  })
  it('un autre exercice à la place ne garde pas les réglages de l’ancien ; les voisins ne bougent pas', () => {
    const l = ligne('developpe', { ecarts: [0, 2, 4], echauffement: 2, saut: 1, cote: 'bras', poids: { kg: 40, le: T } }), v = { ...l, id: 'voisin' }
    const x = remplacerLigne({ ...p(l), seances: [{ id: 's', nom: 'S', exercices: [l, v] }] }, 's', 'developpe', { exercice: 'pompes' }).seances[0].exercices
    expect(x).toEqual([{ ...ligne('pompes'), id: 'developpe' }, v])
    expect(lireProgramme(changerLigne(p(l), 's', 'developpe', { ecarts: undefined, cote: undefined }), cat)!.seances[0].exercices[0]).not.toHaveProperty('ecarts')
  })
  it('ne propose ces réglages que là où ils ont un sens', () => {
    expect([reglable(ligne('developpe'), cat.get('developpe')!), reglable(ligne('pompes'), cat.get('pompes')!), reglable(ligne('gainage'), cat.get('gainage')!), reglable(ligne('sled-push', { kg: 100 }), cat.get('sled-push')!)]).toEqual([{ charge: true }, { charge: false }, null, null])
  })
  it('la sauvegarde du format 13 garde tout, et celles d’avant n’ont rien de nouveau', () => {
    const lue = (n: number) => { const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8')); if ('erreur' in s) throw new Error(s.erreur); return s.sauvegarde }
    const s = lue(13), l = s.programme!.seances[0].exercices[0], f = s.historique.flatMap((x) => x.exercices)
    expect(l).toMatchObject({ echauffement: 2, saut: 1, ecarts: [0, 2, 4] })
    expect(s.programme!.seances[1].exercices[0]).toMatchObject({ cote: 'bras', saut: 5 })
    expect([f.filter((x) => x.echauffement).length, f.filter((x) => x.cote).length]).toEqual([1, 1])
    for (let n = 1; n <= 12; n++) expect(JSON.stringify(lue(n)), String(n)).not.toMatch(/"(ecarts|echauffement|saut)"/)
  })
})
