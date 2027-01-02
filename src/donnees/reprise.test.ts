import { describe, expect, it } from 'vitest'
import { VIDE, appliquer, type Donnees } from './base'
import { proposer } from './coach'
import { catalogue } from './exercices'
import { ajouterExemple, enleverExemple, exempleLa, seancesTest } from './exemple-essai'
import { lireProgramme, type Ligne } from './programme'
import {
  aFaire, ajouterSerie, commencer, corriger, derniereFois, lireSeanceFaite, passerRepos, remplacer, repsProposees, seriefinie, terminer,
  type EnCours, type ExerciceFait, type Preferences, type SeanceFaite,
} from './seance'

const cat = catalogue(), J = 86_400_000, T = 100 * J
const ligne = (exercice: string, x: Partial<Ligne> = {}): Ligne => ({ id: `l${exercice.replace(/\W/g, '')}`, exercice, series: 3, min: 12, max: 12, repos: 60, ...x })
const fait = (exercice: string, series: [number | null, number][], x: Partial<ExerciceFait> = {}): ExerciceFait =>
  ({ exercice, nom: exercice, unite: 'rep', series: series.map(([poids, nombre], k) => ({ poids, nombre, le: k + 1 })), ...x })
const seance = (jours: number, ...exercices: ExerciceFait[]): SeanceFaite => ({ id: `f${jours}`, seance: 's', nom: 'S', debut: T - jours * J, fin: T - jours * J + 1, ressenti: null, exercices })
const h = [seance(7, fait('developpe', [[30, 12], [32, 10], [34, 8]]))]
const ouvrir = (l: Ligne | Ligne[], faites = h, depart?: Preferences['depart'], mode: Preferences['mode'] = 'libre') =>
  commencer({ id: 's', nom: 'S', exercices: [l].flat() }, cat, faites, 'x', T, { mode, tempo: 3, ...(depart && { depart }) })
/** Ce que l'app propose à chaque série, si on ne touche à rien. */
function propose(e: EnCours, faites = h, n = 3) {
  const r: [number | null, number][] = []
  for (let k = 0; k < n; k++) {
    r.push([e.poids, e.nombre])
    e = passerRepos(seriefinie(e, faites, T + k * 1000), T + k * 1000 + 1)
  }
  return r
}
const fiche = (kg: number, jours: number) => ({ poids: { kg, le: T - jours * J } })

describe('« Dernière séance »', () => {
  it('propose la même série de la dernière fois, poids et répétitions, sans changer le programme', () => {
    const l = ligne('developpe', fiche(40, 30)), avant = JSON.stringify(l)
    expect(propose(ouvrir(l, h, 'derniere'))).toEqual([[30, 12], [32, 10], [34, 8]])
    expect(JSON.stringify(l)).toBe(avant)
    // l'objectif reste celui du programme
    expect(aFaire(ouvrir(l, h, 'derniere').lignes[0])).toMatchObject({ min: 12, max: 12 })
  })
  it('« Programme » suit la fiche, comme avant', () => {
    expect(propose(ouvrir(ligne('developpe', fiche(40, 30))))).toEqual([[40, 12], [40, 12], [40, 12]])
    expect(propose(ouvrir(ligne('developpe', { ...fiche(40, 30), ecarts: [0, 2, 4], repetitions: [12, 10, 8] })))).toEqual([[40, 12], [42, 10], [44, 8]])
  })
  it('un poids changé dans la fiche depuis la dernière séance gagne, avec ses répétitions', () => {
    expect(propose(ouvrir(ligne('developpe', fiche(45, 2)), h, 'derniere'))).toEqual([[45, 12], [45, 12], [45, 12]])
  })
  it('une série de plus reprend la dernière faite', () => {
    const e = ouvrir(ligne('developpe', { ...fiche(40, 30), series: 4 }), h, 'derniere')
    expect(propose(e, h, 4).at(-1)).toEqual([34, 8])
    expect(propose(ajouterSerie(ouvrir(ligne('developpe', fiche(40, 30)), h, 'derniere'), h), h, 4).at(-1)).toEqual([34, 8])
  })
  it('jamais fait, ou pas comparable : le programme', () => {
    expect(propose(ouvrir(ligne('squat', fiche(60, 30)), h, 'derniere'))[0]).toEqual([60, 12])
    expect(propose(ouvrir(ligne('developpe', { ...fiche(20, 30), deux: true }), h, 'derniere'))[0]).toEqual([20, 12])
    expect(propose(ouvrir(ligne('developpe', { ...fiche(20, 30), cote: 'bras' }), h, 'derniere'))[0]).toEqual([20, 12])
  })
  it('chaque place a sa mémoire, et une course ne sert pas de modèle', () => {
    const deux = [seance(7, fait('squat', [[80, 5]]), fait('squat', [[40, 15]], { place: 'fin' }))]
    expect(propose(ouvrir(ligne('squat', { ...fiche(60, 30), place: 'fin' }), deux, 'derniere'), deux, 1)).toEqual([[40, 15]])
    const course = [{ ...seance(1, fait('squat', [[20, 100]])), course: { qui: 'femmes' as const, division: 'open' as const, maison: false } }, ...deux]
    expect(propose(ouvrir(ligne('squat', fiche(60, 30)), course, 'derniere'), course, 1)).toEqual([[80, 5]])
  })
  it('la charge officielle d’un atelier Hyrox ne bouge pas', () => {
    const hy = [seance(7, fait('sled-push', [[80, 25]], { unite: 'm' }))]
    expect(ouvrir(ligne('sled-push', { kg: 102, min: 25, max: 25 }), hy, 'derniere').poids).toBe(102)
  })
  it('en Guidé, seuls les poids sont repris', () => {
    const e = ouvrir(ligne('developpe', fiche(40, 30)), h, 'derniere', 'guide')
    expect([e.poids, e.nombre, repsProposees(e, e.lignes[0])]).toEqual([30, 12, 12])
  })
  it('sans poids : les répétitions ; les secondes restent au programme', () => {
    const sans = [seance(7, fait('pompes', [[null, 20], [null, 15], [null, 0]]), fait('gainage', [[null, 50]], { unite: 's' }))]
    // une série notée à zéro ne se propose pas
    expect(propose(ouvrir(ligne('pompes'), sans, 'derniere'), sans)).toEqual([[null, 20], [null, 15], [null, 12]])
    expect(ouvrir(ligne('gainage', { min: 30, max: 45 }), sans, 'derniere').nombre).toBe(30)
  })
  it('l’échauffement se calcule sur le poids proposé', () => {
    const e = ouvrir(ligne('developpe', { ...fiche(80, 30), echauffement: 1 }), [seance(7, fait('developpe', [[60, 10]]))], 'derniere')
    expect([e.poids, e.nombre]).toEqual([30, 8])
  })
  it('corriger une série ne change pas la suivante ; un exercice remplacé a son propre historique', () => {
    const l = ligne('developpe', fiche(40, 30)), h2 = [...h, seance(8, fait('developpe-incline', [[22, 11]]))]
    const e = seriefinie(ouvrir(l, h2, 'derniere'), h2, T)
    expect(corriger(e, { poids: 50 }).poids).toBe(32)
    const r = remplacer(ouvrir(l, h2, 'derniere'), ligne('developpe-incline'), cat.get('developpe-incline')!, h2)
    expect([r.poids, r.nombre]).toEqual([22, 11])
  })
  it('dans un superset, chaque exercice reprend la sienne', () => {
    const s = [seance(7, fait('developpe', [[30, 12], [32, 10]]), fait('curl', [[10, 9], [12, 7]]))]
    const e = ouvrir([ligne('developpe', { groupe: 'g', series: 2 }), ligne('curl', { groupe: 'g', series: 2 })], s, 'derniere')
    expect(repsProposees(e, e.lignes[1])).toBe(9)
    expect(propose(e, s, 4)).toEqual([[30, 12], [10, 9], [32, 10], [12, 7]])
  })
  it('ne demande pas de vérifier ses propres poids, mais garde le conseil après une pause', () => {
    const l = ligne('developpe', fiche(40, 90)), avis = (faites: SeanceFaite[], depart?: 'derniere') =>
      commencer({ id: 's', nom: 'S', exercices: [l] }, cat, faites, 'x', T, { mode: 'guide', tempo: 3, ...(depart && { depart }) }, (x) => proposer(x, cat.get(x.exercice)!, { ...VIDE, historique: faites }, T, cat)).lignes[0].conseil
    expect(avis(h)?.autres).toBe(true)
    expect(avis(h, 'derniere')).toBeNull()
    expect(avis([seance(60, fait('developpe', [[30, 12], [32, 10]]))], 'derniere')?.texte).toMatch(/pause/)
  })
  it('rien de la reprise n’entre dans la séance gardée', () => {
    const f = terminer(seriefinie(ouvrir(ligne('developpe', fiche(40, 30)), h, 'derniere'), h, T), T + 1)!
    expect(Object.keys(f.exercices[0]).sort()).toEqual(['exercice', 'nom', 'series', 'unite'])
  })
})

describe('sans poids dans la fiche, en « Programme »', () => {
  it('chaque série part de la sienne, avec les répétitions du programme', () => {
    expect(propose(ouvrir(ligne('developpe')))).toEqual([[30, 12], [32, 12], [34, 12]])
  })
  it('commencer plus lourd garde les écarts', () => {
    expect(propose({ ...ouvrir(ligne('developpe')), poids: 35 }).map(([kg]) => kg)).toEqual([35, 37, 39])
    // un écart impossible : on garde le poids du jour
    const grand = [seance(7, fait('developpe', [[60, 5], [20, 12]]))]
    expect(propose({ ...ouvrir(ligne('developpe'), grand), poids: 30 }, grand, 2).map(([kg]) => kg)).toEqual([30, 30])
  })
})

describe('les six séances test de l’essai', () => {
  const d: Donnees = { ...VIDE, programme: { id: 'amoi', nom: 'À moi', base: 'x', plan: [], seances: [] } }
  const avec = appliquer(d, ajouterExemple(d, T))
  it('sont lisibles, réparties sur cinq semaines, et suivent leur programme', () => {
    const l = seancesTest(T)
    expect(l).toHaveLength(6)
    for (const f of l) expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    const jours = l.map((f) => (T - f.debut) / J).sort((a, b) => a - b)
    expect(jours[5] - jours[0]).toBeGreaterThan(28)
    expect(lireProgramme(JSON.parse(JSON.stringify(avec.programme)), cat)).toEqual(avec.programme)
    for (const s of avec.programme!.seances) for (const x of s.exercices) expect(derniereFois(x.exercice, avec.historique, x.place)).not.toBeNull()
  })
  it('montrent la reprise, la fiche changée depuis et la série de plus', () => {
    const [haut, jambes] = avec.programme!.seances
    const e = commencer(haut, cat, avec.historique, 'x', T, { mode: 'libre', tempo: 3, depart: 'derniere' })
    expect([e.poids, e.nombre]).toEqual([30, 12])
    expect(e.lignes.find((l) => l.exercice === 'elevations')!.suivre).toBeUndefined()
    expect(commencer(jambes, cat, avec.historique, 'y', T, { mode: 'libre', tempo: 3, depart: 'derniere' }).nombre).toBe(10)
  })
  it('s’enlèvent sans rien laisser, et rendent le programme d’avant', () => {
    expect(exempleLa(avec)).toBe(true)
    const sans = appliquer(avec, enleverExemple(avec))
    expect([exempleLa(sans), sans.programme?.id, sans.autres, sans.historique]).toEqual([false, 'amoi', [], []])
    expect(appliquer({ ...VIDE }, enleverExemple(VIDE)).programme).toBeNull()
  })
})
