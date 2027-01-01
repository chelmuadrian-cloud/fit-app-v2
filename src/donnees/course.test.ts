import { describe, expect, it } from 'vitest'
import { VIDE } from './base'
import { gains } from './boutique'
import { conseiller } from './coach'
import {
  alertesCourse, commencerCourse, comparables, complete, DEPART, ETAPES, etapeAvant, etapeFinie, etapesCourse, meilleure, poidsEtape, tempsDe, terminerCourse, texteEcart, texteTemps, totalAteliers, totalCourse, totalDe,
} from './course'
import { catalogue, possible } from './exercices'
import { geneDe } from './genes'
import { creerHyrox } from './hyrox'
import { MATERIEL, type Profil } from './profil'
import { resumeSeance } from './progres'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { commencer, dureeSeance, lireSeanceFaite, type EnCours, type SeanceFaite } from './seance'
import { etatSemaine } from './semaine'

const cat = catalogue()
// un samedi matin
const T = new Date(2027, 0, 9, 9).getTime()
const salle = { lieu: 'salle' as const, materiel: [] }
const h = { qui: 'hommes' as const, division: 'open' as const }
const MIN = 60_000

/** Une course dont chaque étape dure n minutes. */
function courir(t: number, n: number, etapes = ETAPES, id = `c${t}`, qui: 'hommes' | 'femmes' = 'hommes', p: Pick<Profil, 'lieu' | 'materiel'> = salle): SeanceFaite {
  let e = commencerCourse({ ...h, qui }, p, cat, id, t - DEPART)
  for (let i = 1; i <= etapes; i++) e = etapeFinie(e, [], t + i * n * MIN)
  return terminerCourse(e, 3)!
}

describe('étapes', () => {
  it('SPORT-03 — avertit sur les mouvements réels des 16 étapes, dans chaque catégorie', () => {
    const genes = [{ zone: 'genou', cote: 'd', evite: true, le: T } as const]
    for (const lieu of ['maison', 'salle'] as const) for (const qui of ['femmes', 'hommes'] as const) for (const division of ['open', 'pro'] as const) {
      const p = { lieu, materiel: [] }, course = { qui, division }
      const parcours = etapesCourse(course, p, cat)
      const indices = parcours.flatMap((l, i) => geneDe(cat.get(l.exercice)!, genes)?.evite ? [i + 1] : [])
      const alertes = alertesCourse(course, p, cat, genes)
      expect(indices.length).toBe(lieu === 'maison' ? 10 : 13)
      expect(alertes.flatMap((x) => x.etapes).sort((a, b) => a - b)).toEqual(indices)
      expect(alertes.some((x) => x.remplace)).toBe(lieu === 'maison')
      expect(alertesCourse(course, p, cat, [])).toEqual([])
      expect(alertesCourse(course, p, cat, [{ ...genes[0], evite: false }]).every((x) => !x.touche.evite)).toBe(true)
    }
  })
  it('un kilomètre puis un atelier, huit fois, aux distances et charges officielles', () => {
    const l = etapesCourse(h, salle, cat)
    expect(l).toHaveLength(ETAPES)
    expect(l.filter((_, i) => i % 2 === 0).every((x) => x.exercice === 'course' && x.min === 1000)).toBe(true)
    expect(l.filter((_, i) => i % 2).map((x) => [x.exercice, x.min, x.kg])).toEqual([
      ['skierg', 1000, undefined], ['sled-push', 50, 152], ['sled-pull', 50, 103], ['burpee-saut', 80, undefined], ['rameur', 1000, undefined], ['farmers', 200, 24], ['fentes-sac', 100, 20], ['wall-balls', 100, 6]])
    expect(l.every((x) => x.series === 1 && x.min === x.max && x.repos === 0)).toBe(true)
    expect(new Set(l.map((x) => x.id)).size).toBe(ETAPES)
  })
  it('garde ses 16 étapes à la maison, quel que soit le matériel, et le dit', () => {
    for (const materiel of [[], ['halteres'], ['rameur', 'elastiques'], Object.keys(MATERIEL)] as Profil['materiel'][]) {
      const p = { lieu: 'maison' as const, materiel }
      const l = etapesCourse(h, p, cat)
      expect(l).toHaveLength(ETAPES)
      for (const x of l) expect(possible(cat.get(x.exercice)!, p)).toBe(true)
      expect(commencerCourse(h, p, cat, 'a', T)).toMatchObject({ nom: 'Course Hyrox, maison', course: { maison: true } })
    }
  })
})

describe('déroulement', () => {
  it('le chrono part après le décompte, et chaque étape garde son temps', () => {
    let e = commencerCourse(h, salle, cat, 'a', T)
    expect(e.debut).toBe(T + DEPART)
    // pendant le décompte, un toucher ne compte pas
    expect(etapeFinie(e, [], T + 5000)).toBe(e)
    e = etapeFinie(e, [], e.debut + 5 * MIN)
    e = etapeFinie(e, [], e.debut + 9 * MIN)
    expect(e.i).toBe(2)
    const f = terminerCourse(e)!
    expect(tempsDe(f)).toEqual([5 * MIN, 4 * MIN])
    expect([complete(f), totalDe(f), dureeSeance(f)]).toEqual([false, 9 * MIN, 9 * MIN])
    expect(resumeSeance(f)).toBe('arrêtée après 2 étapes, 9:00')
  })
  it('un toucher de trop se corrige, sans perdre de temps', () => {
    let e = commencerCourse(h, salle, cat, 'a', T)
    e = etapeFinie(e, [], e.debut + 5 * MIN)
    e = etapeAvant(etapeFinie(e, [], e.debut + 5 * MIN + 2000))
    expect([e.i, e.lignes[1].faites.length]).toEqual([1, 0])
    e = etapeFinie(e, [], e.debut + 9 * MIN)
    expect(tempsDe(terminerCourse(e)!)).toEqual([5 * MIN, 4 * MIN])
    const neuve = commencerCourse(h, salle, cat, 'a', T)
    expect(etapeAvant(neuve)).toBe(neuve)
    expect(terminerCourse(neuve)).toBeNull()
  })
  it('après la seizième étape, il n’y a plus rien à toucher', () => {
    const f = courir(T, 5)
    expect([complete(f), totalDe(f)]).toEqual([true, 80 * MIN])
    expect([totalCourse(tempsDe(f)), totalAteliers(tempsDe(f))]).toEqual([40 * MIN, 40 * MIN])
    let e: EnCours = commencerCourse(h, salle, cat, 'a', T)
    for (let i = 1; i <= 18; i++) e = etapeFinie(e, [], e.debut + i * MIN)
    expect([e.i, terminerCourse(e)!.exercices.length]).toEqual([16, 16])
    expect(resumeSeance(f)).toBe('1:20:00')
  })
  it('note la charge officielle, ou le dernier poids du remplaçant', () => {
    const l = commencerCourse(h, salle, cat, 'a', T).lignes
    expect([poidsEtape(l[0], []), poidsEtape(l[1], []), poidsEtape(l[3], [])]).toEqual([null, null, 152])
    const m = commencerCourse(h, { lieu: 'maison', materiel: ['halteres'] }, cat, 'a', T).lignes.find((x) => x.exercice === 'goblet')!
    const avant: SeanceFaite = { id: 'x', seance: 's', nom: 'S', debut: T - 1, fin: T, ressenti: null, exercices: [{ exercice: 'goblet', nom: 'Goblet', unite: 'rep', series: [{ poids: 14, nombre: 10, le: T }] }] }
    expect([poidsEtape(m, []), poidsEtape(m, [avant])]).toEqual([null, 14])
  })
})

describe('comparaison', () => {
  it('seulement les courses finies, de la même catégorie et de la même version', () => {
    const a = courir(T, 6), b = courir(T + 1e9, 5), c = courir(T + 2e9, 5.5)
    const autres = [courir(T + 3, 4, 15), courir(T + 4, 4, 16, 'f', 'femmes'), courir(T + 5, 4, 16, 'm', 'hommes', { lieu: 'maison', materiel: [] })]
    const l = comparables(c.course!, [a, b, c, ...autres], c.debut)
    expect(l).toEqual([b, a])
    expect(meilleure(l)).toBe(b)
    expect(meilleure([])).toBeNull()
  })
  it('écrit les temps et les écarts', () => {
    expect([texteTemps(302_900), texteTemps(3_599_999), texteTemps(3_600_000), texteTemps(5_076_000), texteTemps(-5)]).toEqual(['5:02', '59:59', '1:00:00', '1:24:36', '0:00'])
    expect([texteEcart(-12_400), texteEcart(72_000), texteEcart(0)]).toEqual(['−0:12', '+1:12', '+0:00'])
  })
})

describe('dans le reste de l’app', () => {
  it('SPORT-06 — une course sans points ne consomme pas le record suivant', () => {
    const jour = 86_400_000
    const a = courir(T, 6), courte = courir(T + jour, 0.5), b = courir(T + 2 * jour, 5)
    const g = gains([b, courte, a])
    expect(g.get(courte.id)!.refus).toBe('courte')
    expect(g.get(b.id)!.records).toBe(10)
  })
  it('compte pour les points, avec un seul record : le temps', () => {
    const jour = 86_400_000
    const lente = courir(T, 6), rapide = courir(T + 8 * jour, 5), courte = courir(T + 16 * jour, 5, 5)
    const g = gains([lente, rapide, courte])
    expect(g.get(lente.id)).toMatchObject({ seance: 10, series: 16, records: 0, refus: '' })
    expect(g.get(rapide.id)).toMatchObject({ records: 10, refus: '' })
    expect(g.get(courte.id)!.refus).toBe('incomplete')
  })
  it('tient lieu de « Course et ateliers » dans la semaine, et ne trompe pas le coach', () => {
    const profil: Profil = { objectif: 'hyrox', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
    const p = creerHyrox({ ...h, nom: 'Hyrox', jours: 3, date: null }, profil, cat, T - 7 * 86_400_000)
    const f = courir(T, 5)
    expect(etatSemaine(p, [f], T + 1e7).map((x) => x.etat)).toEqual(['manque', 'manque', 'fait'])
    const maison = courir(T, 5, 16, 'm', 'hommes', { lieu: 'maison', materiel: ['halteres'] })
    expect(conseiller({ series: 3, min: 8, max: 12 }, cat.get('goblet')!, [maison], T + 1e8)).toBeNull()
    // les 100 wall balls de la course ne deviennent pas la consigne de l'entraînement
    const wb = p.seances.find((s) => s.id === p.hyrox!.ateliers)!.exercices.at(-1)!
    expect(commencer({ id: 'x', nom: 'X', exercices: [wb] }, cat, [f], 'y', T + 1e8).nombre).toBe(25)
  })
  it('se garde et se relit, sauvegarde comprise', () => {
    const f = courir(T, 5)
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    expect(lireSeanceFaite({ ...f, course: { ...f.course, division: 'x' } })).toBeNull()
    const profil: Profil = { objectif: 'hyrox', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
    const lue = lireSauvegarde(JSON.stringify(creerSauvegarde({ ...VIDE, profil, historique: [f] })))
    expect('sauvegarde' in lue && lue.sauvegarde.historique).toEqual([f])
  })
})
