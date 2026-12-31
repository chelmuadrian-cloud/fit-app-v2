import { describe, expect, it } from 'vitest'
import { gains } from './boutique'
import { conseiller } from './coach'
import { catalogue } from './exercices'
import { corrigerSerie, enleverPalier, enleverSerie, FORMULES, records, suivis } from './progres'
import { duree, lireProgramme, texteLigne, type Drop, type Ligne, type Programme, type Seance } from './programme'
import {
  aFaireIci, ajouterSerie, apresSerie, commencer, corriger, derniereFaite, dureeSeance, enleverBaisse, finPrevue, lireSeanceFaite, nombreSeries, passerBaisse, passerExercice, passerRepos, pasFinie, plusLeger, poidsDesBaisses, PREPARATION, reposFini, seriefinie, seriesDuTour, terminer,
  texteSeries, volume, type EnCours, type Preferences, type SeanceFaite,
} from './seance'
import { trophees } from './trophees'

const cat = catalogue(), T = new Date(2027, 0, 4, 18).getTime()
const ligne = (exercice: string, x: Partial<Ligne> = {}): Ligne => ({ id: exercice.replace(/-/g, ''), exercice, series: 2, min: 8, max: 12, repos: 90, poids: { kg: 20, le: 1 }, ...x })
const seance = (...l: Ligne[]): Seance => ({ id: 's', nom: 'Bras', exercices: l })
const ouvrir = (s: Seance, h: SeanceFaite[] = [], p?: Pick<Preferences, 'mode' | 'tempo'>) => commencer(s, cat, h, 'x', T, p)
/** Finit ce qui est à l'écran, passe le repos s'il y en a un, et dit où l'on en est. */
const jouer = (e: EnCours, h: SeanceFaite[] = []) => {
  const r: string[] = []
  let t = T
  for (let n = 0; e.phase !== 'bilan' && n < 60; n++) {
    r.push(`${e.lignes[e.i].exercice}${e.baisse ? ` -${e.baisse}` : ''} ${e.poids}`)
    e = seriefinie(e, h, t += 40_000)
    if (e.phase === 'repos') { r.push('repos'); e = passerRepos(e, t) }
  }
  return { r, e }
}
const D = (baisses: 1 | 2, chaque?: true): Drop => ({ baisses, ...(chaque && { chaque }) })
const normal = (x: string) => x.replace(/\u00a0/g, ' ')

describe('le poids d’une baisse', () => {
  it('20 % de moins, au demi-kilo, toujours plus léger', () => {
    expect([20, 22.5, 30, 102.5, 12.5, 7.5, 2, 1, 0.5].map(plusLeger)).toEqual([16, 18, 24, 82, 10, 6, 1.5, 0.5, 0.5])
    expect(poidsDesBaisses(20, 2)).toEqual([16, 13])
    expect(poidsDesBaisses(20, 0)).toEqual([])
  })
})

describe('pendant la séance', () => {
  it('après la dernière série seulement, ou après chacune', () => {
    expect(jouer(ouvrir(seance(ligne('curl', { drop: D(1) })))).r).toEqual(['curl 20', 'repos', 'curl 20', 'curl -1 16'])
    expect(jouer(ouvrir(seance(ligne('curl', { drop: D(2, true) })))).r).toEqual(['curl 20', 'curl -1 16', 'curl -2 13', 'repos', 'curl 20', 'curl -1 16', 'curl -2 13'])
    expect(jouer(ouvrir(seance(ligne('curl')))).r).toEqual(['curl 20', 'repos', 'curl 20'])
  })
  it('« Série finie » montre tout de suite la baisse, sans repos, et la série est déjà notée', () => {
    let e = ouvrir(seance(ligne('curl', { series: 1, drop: D(1) }), ligne('squat')))
    expect(apresSerie(e)).toEqual({ i: 0, repos: 0 })
    e = seriefinie({ ...e, nombre: 10 }, [], T + 1)
    expect([e.phase, e.baisse, e.poids, e.nombre, e.chrono]).toEqual(['serie', 1, 16, 12, null])
    expect(aFaireIci(e)).toEqual({ chauffe: false, k: 0, n: 1, min: 12, max: 12 })
    expect(e.lignes[0].faites).toEqual([{ poids: 20, nombre: 10, le: T + 1 }])
    expect(apresSerie(e)).toEqual({ i: 1, repos: 90 })
    // le poids reste modifiable ; la suite repart du poids vraiment pris
    e = seriefinie({ ...e, poids: 14 }, [], T + 2)
    expect([e.phase, e.baisse, e.i]).toEqual(['repos', undefined, 1])
    expect(e.lignes[0].faites).toEqual([{ poids: 20, nombre: 10, le: T + 1, baisses: [{ poids: 14, nombre: 12, le: T + 2 }] }])
  })
  it('« Passer » saute les baisses qui restent, et le repos vient', () => {
    let e = seriefinie(ouvrir(seance(ligne('curl', { drop: D(2, true) }))), [], T + 1)
    e = passerBaisse(e, [], T + 2)
    expect([e.phase, e.baisse, e.poids, e.lignes[0].faites.length, e.lignes[0].faites[0].baisses]).toEqual(['repos', undefined, 20, 1, undefined])
    e = seriefinie(seriefinie(passerRepos(e, T + 3), [], T + 4), [], T + 5)
    expect(e.baisse).toBe(2)
    e = passerBaisse(e, [], T + 6)
    expect([e.phase, e.lignes[0].faites[1].baisses?.length]).toEqual(['bilan', 1])
    expect('baisse' in e).toBe(false)
    // passer l'exercice pendant une baisse ne la laisse pas traîner
    expect(passerExercice(seriefinie(ouvrir(seance(ligne('curl', { series: 1, drop: D(1) }), ligne('squat'))), [], T + 1), [], T + 2)).toMatchObject({ i: 1, phase: 'serie' })
  })
  it('« Refaire » ne remet que la dernière baisse', () => {
    let e = seriefinie(seriefinie(ouvrir(seance(ligne('curl', { drop: D(1, true) }))), [], T + 1), [], T + 2)
    expect([e.phase, derniereFaite(e)!.k]).toEqual(['repos', 0])
    e = pasFinie(e)
    expect([e.phase, e.baisse, e.poids, e.lignes[0].faites]).toEqual(['serie', 1, 16, [{ poids: 20, nombre: 12, le: T + 1 }]])
    // la baisse passée : c'est la série elle-même qu'on refait, et sa baisse revient
    e = pasFinie(passerBaisse(e, [], T + 3))
    expect([e.baisse, e.poids, e.lignes[0].faites]).toEqual([undefined, 20, []])
    expect(seriefinie(e, [], T + 4).baisse).toBe(1)
  })
  it('chaque palier se corrige ou s’enlève, sans toucher à la série suivante', () => {
    let e = seriefinie(seriefinie(seriefinie(ouvrir(seance(ligne('curl', { drop: D(2, true) }))), [], T + 1), [], T + 2), [], T + 3)
    const d = seriesDuTour(e)[0]
    e = corriger(e, { nombre: 6 }, d, 2)
    e = corriger(e, { poids: 15 }, d, 1)
    expect([e.poids, e.lignes[0].faites[0].baisses]).toEqual([20, [{ poids: 15, nombre: 12, le: T + 2 }, { poids: 13, nombre: 6, le: T + 3 }]])
    const corrige = corriger(e, { poids: 22 }, d)
    expect([corrige.lignes[0].faites[0].poids, corrige.poids]).toEqual([22, 20])
    expect(enleverBaisse(e, d, 1).lignes[0].faites[0].baisses).toEqual([{ poids: 13, nombre: 6, le: T + 3 }])
    expect(enleverBaisse(enleverBaisse(e, d, 1), d, 1).lignes[0].faites[0]).toEqual({ poids: 20, nombre: 12, le: T + 1 })
  })
  it('en Guidé : le temps de changer de poids, puis les bips repartent', () => {
    let e = ouvrir(seance(ligne('curl', { series: 1, drop: D(1) })), [], { mode: 'guide', tempo: 3 })
    e = { ...e, chrono: T }
    e = seriefinie(e, [], finPrevue(e)!)
    const fin = T + 12 * 3000
    expect([e.phase, e.baisse, e.chrono, finPrevue(e)]).toEqual(['serie', 1, fin + PREPARATION, fin + PREPARATION + 12 * 3000])
    e = seriefinie(e, [], e.chrono! + 7 * 3000 + 100)
    expect([e.phase, e.lignes[0].faites[0].baisses![0].nombre]).toEqual(['bilan', 7])
  })
  it('dans un superset : les baisses, puis l’exercice suivant, puis le repos', () => {
    const s = seance(ligne('curl', { groupe: 'g', drop: D(1, true) }), ligne('triceps-poulie', { groupe: 'g', poids: { kg: 25, le: 1 } }))
    expect(jouer(ouvrir(s)).r).toEqual(['curl 20', 'curl -1 16', 'triceps-poulie 25', 'repos', 'curl 20', 'curl -1 16', 'triceps-poulie 25'])
    const fin = seance(ligne('curl', { groupe: 'g' }), ligne('triceps-poulie', { groupe: 'g', poids: { kg: 25, le: 1 }, drop: D(2) }))
    expect(jouer(ouvrir(fin)).r).toEqual(['curl 20', 'triceps-poulie 25', 'repos', 'curl 20', 'triceps-poulie 25', 'triceps-poulie -1 20', 'triceps-poulie -2 16'])
  })
  it('part du poids de sa série, après l’échauffement', () => {
    const { r, e } = jouer(ouvrir(seance(ligne('developpe', { series: 3, poids: { kg: 60, le: 1 }, ecarts: [0, 5, 10], echauffement: 1, drop: D(1, true) }))))
    expect(r).toEqual(['developpe 30', 'repos', 'developpe 60', 'developpe -1 48', 'repos', 'developpe 65', 'developpe -1 52', 'repos', 'developpe 70', 'developpe -1 56'])
    expect(e.lignes[0].chauffe!.faites.every((s) => !s.baisses)).toBe(true)
  })
  it('une série de plus devient la dernière', () => {
    let e = jouer(ouvrir(seance(ligne('curl', { series: 1, drop: D(1) })))).e
    e = seriefinie(ajouterSerie(e, []), [], T + 1e6)
    expect([e.phase, e.baisse]).toEqual(['serie', 1])
  })
  it('jamais sans poids, en secondes ni pour un atelier Hyrox', () => {
    expect(jouer(ouvrir(seance(ligne('pompes', { drop: D(2, true) })))).r).toEqual(['pompes null', 'repos', 'pompes null'])
    const e = ouvrir(seance(ligne('gainage', { series: 1, min: 30, max: 30, drop: D(1) })))
    expect(seriefinie(e, [], T + 1).phase).toBe('bilan')
    expect(seriefinie(ouvrir(seance(ligne('wall-balls', { series: 1, kg: 6, min: 25, max: 25, drop: D(1) }))), [], T + 1).phase).toBe('bilan')
  })
  it('sans poids noté, on baisse quand même : à la personne d’écrire le sien', () => {
    const e = seriefinie(ouvrir(seance(ligne('curl', { series: 1, poids: undefined, drop: D(1) }))), [], T + 1)
    expect([e.baisse, e.poids]).toEqual([1, null])
  })
  it('garde la cible de la série pour la baisse malgré le résultat précédent', () => {
    const h = [{ ...terminer(corriger(jouer(ouvrir(seance(ligne('curl', { drop: D(1) })))).e, { nombre: 11 }, { i: 0, k: 1 }, 1), T + 1e6)!, debut: T - 1e9 }]
    let e = ouvrir(seance(ligne('curl', { drop: D(1) })), h)
    for (let k = 0; k < 2; k++) e = passerRepos(seriefinie(e, h, T + k), T + k)
    expect([e.baisse, e.nombre]).toEqual([1, 12])
  })
})

describe('les calculs', () => {
  const faite = (x: Partial<Ligne> = {}, id = 'a', debut = T): SeanceFaite => ({ ...terminer(jouer({ ...ouvrir(seance(ligne('curl', { drop: D(2), ...x }))), id, debut }).e, T + 1e6, 1)!, fin: debut + 40 * 60_000 })
  const avec = faite(), sans = faite({ drop: undefined }), kg = (f: SeanceFaite) => suivis([f])[0]
  it('tout compte dans le volume, avec les deux haltères et les deux côtés', () => {
    expect(volume(sans)).toBe(2 * 20 * 12)
    expect(volume(avec)).toBe(2 * 20 * 12 + 16 * 12 + 13 * 12)
    expect(volume(faite({ deux: true }))).toBe(2 * volume(avec))
    expect(volume(faite({ cote: 'jambe', deux: true }))).toBe(4 * volume(avec))
    expect(FORMULES.volume(kg(avec))).toContain('drop sets compris')
    expect(FORMULES.volume(kg(sans))).not.toContain('drop')
  })
  it('les records et la force utilisent la série, jamais ses baisses', () => {
    const plus = corrigerSerie(avec, 0, 1, { nombre: 30 }, 1), sansVolume = (f: SeanceFaite) => records(kg(f)).filter((r) => r.nom !== 'Meilleur volume')
    expect(sansVolume(plus)).toEqual(sansVolume(sans))
  })
  it('une série de plus dans les points : une seule, baisses comprises', () => {
    expect([nombreSeries(avec), nombreSeries(sans)]).toEqual([2, 2])
    const g = (f: SeanceFaite) => gains([f]).get(f.id)
    expect(g(avec)).toEqual(g(sans))
    expect(avec.prevu).toEqual(sans.prevu)
  })
  it('la progression regarde la série', () => {
    const l = ligne('curl'), e = cat.get('curl')!
    expect(conseiller(l, e, [corrigerSerie(avec, 0, 1, { nombre: 1 }, 1)], T + 3 * 86_400_000)).toEqual(conseiller(l, e, [sans], T + 3 * 86_400_000))
    expect(trophees([avec], []).map((x) => x.le)).toEqual(trophees([sans], []).map((x) => x.le))
  })
  it('compte dans la durée, faite et estimée', () => {
    // sans la baisse, le trou de 24 minutes n'en compterait que 15
    const f: SeanceFaite = { ...avec, fin: T + 25 * 60_000, exercices: [{ ...avec.exercices[0], series: [{ poids: 20, nombre: 8, le: T + 60_000, baisses: [{ poids: 16, nombre: 12, le: T + 13 * 60_000 }] }] }] }
    expect(dureeSeance(f)).toBe(25 * 60_000)
    expect(duree(seance(ligne('curl', { drop: D(2, true) })), cat) - duree(seance(ligne('curl')), cat)).toBe(2 * 2 * (12 * 3.5 + 10))
  })
})

describe('l’historique', () => {
  const s = (poids: number | null, nombre: number, ...b: [number | null, number][]) => ({ poids, nombre, le: 1, ...(b.length && { baisses: b.map(([poids, nombre]) => ({ poids, nombre, le: 2 })) }) })
  it('« 20 kg × 10, puis 16 kg × 8 »', () => {
    const dit = (l: ReturnType<typeof s>[], deux?: boolean) => normal(texteSeries(l, 'rep', deux))
    expect(dit([s(20, 10, [16, 8])])).toBe('20 kg × 10, puis 16 kg × 8')
    expect(dit([s(20, 10), s(20, 10), s(20, 9, [16, 8], [13, 7])])).toBe('20 kg × 10, 10, 9, puis 16 kg × 8, puis 13 kg × 7')
    expect(dit([s(15, 10, [12, 8]), s(15, 9, [12, 6])], true)).toBe('2 × 15 kg × 10, puis 2 × 12 kg × 8 ; 2 × 15 kg × 9, puis 2 × 12 kg × 6')
    expect(dit([s(null, 10, [null, 8])])).toBe('10, puis 8')
    // sans drop set, rien ne change
    expect(dit([s(60, 10), s(60, 8), s(62.5, 6)])).toBe('60 kg × 10, 8 puis 62,5 kg × 6')
  })
  it('corrige et enlève un palier, puis la série entière', () => {
    const f = terminer(jouer(ouvrir(seance(ligne('curl', { drop: D(2) })))).e, T + 1e6)!
    const g = corrigerSerie(f, 0, 1, { poids: 17, nombre: 6 }, 1)
    expect(g.exercices[0].series[1]).toMatchObject({ poids: 20, baisses: [{ poids: 17, nombre: 6 }, { poids: 13 }] })
    expect(enleverPalier(g, 0, 1, 1).exercices[0].series[1].baisses).toMatchObject([{ poids: 13 }])
    expect(enleverSerie(g, 0, 1)!.exercices[0].series).toHaveLength(1)
    expect(lireSeanceFaite(structuredClone(g))).toEqual(g)
  })
  it('une baisse illisible est laissée de côté, jamais la séance', () => {
    const f = terminer(jouer(ouvrir(seance(ligne('curl', { series: 1, drop: D(1) })))).e, T + 1e6)!, abime = structuredClone(f) as SeanceFaite
    abime.exercices[0].series[0].baisses = [{ poids: -5, nombre: 8, le: 1 }, { poids: 16, nombre: 8, le: 5 }, 'x' as never]
    expect(lireSeanceFaite(abime)!.exercices[0].series[0].baisses).toEqual([{ poids: 16, nombre: 8, le: 5 }])
    abime.exercices[0].series[0].baisses = 'x' as never
    expect(lireSeanceFaite(abime)!.exercices[0].series[0].baisses).toBeUndefined()
  })
})

describe('le programme', () => {
  const p = (l: Ligne): Programme => ({ id: 'p', nom: 'P', base: '', plan: [], seances: [seance(l)] })
  it('garde le réglage, et laisse de côté un réglage abîmé', () => {
    for (const drop of [D(1), D(2, true)]) expect(lireProgramme(structuredClone(p(ligne('curl', { drop }))), cat)).toEqual(p(ligne('curl', { drop })))
    for (const drop of [{ baisses: 3 }, 'x', { chaque: true }, null]) expect(lireProgramme(p(ligne('curl', { drop: drop as never })), cat)!.seances[0].exercices[0].drop).toBeUndefined()
  })
  it('se lit dans la liste', () => {
    expect(normal(texteLigne(ligne('curl', { drop: D(1) }), cat.get('curl')!))).toBe('2 × 12, 20 kg, drop set, repos 1 min 30')
    expect(texteLigne(ligne('pompes', { drop: D(1) }), cat.get('pompes')!)).not.toContain('drop')
  })
})
it('un repos en Guidé suit la dernière baisse, pas la série', () => {
  let e = ouvrir(seance(ligne('curl', { drop: D(1, true) })), [], { mode: 'guide', tempo: 3 })
  e = seriefinie(seriefinie({ ...e, chrono: T }, [], T + 30_000), [], T + 80_000)
  expect([e.phase, e.finRepos]).toEqual(['repos', T + 80_000 + 90_000])
  expect(reposFini(e, e.finRepos).chrono).toBe(e.finRepos)
})
