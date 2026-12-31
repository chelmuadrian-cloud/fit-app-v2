import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appliquer, lireDonnees, renommerExercice, VIDE, type Donnees } from './base'
import { proposer } from './coach'
import { maVitrine } from '../amis/ma-vitrine'
import { catalogue, lirePerso, trouve, unOuDeux, type Cree } from './exercices'
import { profilRapide } from './profil'
import { bouger, changerLigne, dupliquer, duree, enchainer, enleverLigne, lireProgramme, regrouper, remplacerLigne, texteLigne, toutRegler, REGLAGES, type Ligne, type Programme } from './programme'
import { points, suivis } from './progres'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import {
  aFaire, ajouterSerie, annoter, apresSerie, commencer, corriger, ENTRE, justeAvant, laisserLeTemps, lancerGuide, lireSeanceFaite, passerRepos, PREPARATION, preparation, pasFinie, passerExercice, poidsSuivant, remplacer, reposFini, sauterEchauffement, seriefinie, seriesDuTour, terminer, texteSeries, volume, volumeDe, type EnCours, type SeanceFaite,
} from './seance'

const perso: Cree = { id: 'perso-a', nom: 'Curl pupitre', muscle: 'biceps', materiel: 'salle', unite: 'rep' }
const cat = catalogue([perso])
const ligne = (id: string, exercice: string, x: Partial<Ligne> = {}): Ligne => ({ id, exercice, series: 3, min: 8, max: 12, repos: 60, ...x })
const prog = (l: Ligne[]): Programme => ({ id: 'p1', nom: 'Essai', base: '', seances: [{ id: 's1', nom: 'A', exercices: l }], plan: [] })
const quatre = () => prog([ligne('a', 'developpe'), ligne('b', 'curl', { series: 4, repos: 90 }), ligne('c', 'perso-a'), ligne('d', 'pompes')])
const ex = (p: Programme) => p.seances[0].exercices
const noms = (p: Programme) => ex(p).map((l) => l.id).join('')
const normal = (x: string) => x.replaceAll('\u00a0', ' ')
const T = 1_000_000

describe('superset dans le programme', () => {
  it('rapproche les exercices et leur donne les mêmes séries et le même repos', () => {
    const p = enchainer(quatre(), 's1', 'b', ['d'])
    expect(noms(p)).toBe('abdc')
    const [a, b, d, c] = ex(p)
    expect(b.groupe).toBeTruthy()
    expect(d.groupe).toBe(b.groupe)
    expect([a.groupe, c.groupe]).toEqual([undefined, undefined])
    expect([d.series, d.repos]).toEqual([4, 90])
    expect([a.series, a.repos]).toEqual([3, 60])
  })
  it('trois au plus, et un seul ne reste pas un superset', () => {
    const p = enchainer(quatre(), 's1', 'a', ['b', 'c', 'd'])
    expect(ex(p).filter((l) => l.groupe)).toHaveLength(3)
    const seul = enchainer(p, 's1', 'a', [])
    expect(ex(seul).some((l) => l.groupe)).toBe(false)
    expect(noms(seul)).toBe('abcd')
    // enlever un des deux défait le superset
    const deux = enchainer(quatre(), 's1', 'a', ['b'])
    expect(ex(enleverLigne(deux, 's1', 'a')).some((l) => l.groupe)).toBe(false)
  })
  it('séries et repos se changent pour tout le superset, le reste non', () => {
    const p = changerLigne(enchainer(quatre(), 's1', 'a', ['b']), 's1', 'b', { series: 5, repos: 120, max: 15 })
    expect(ex(p).slice(0, 2).map((l) => [l.series, l.repos, l.max])).toEqual([[5, 120, 12], [5, 120, 15]])
    expect(ex(p)[2].series).toBe(3)
    const r = ex(toutRegler(p, cat, REGLAGES.force))
    expect([r[1].series, r[1].repos]).toEqual([r[0].series, r[0].repos])
  })
  it('déplacer ne casse jamais un superset', () => {
    const p = ex(enchainer(quatre(), 's1', 'b', ['c']))
    const ids = (l: Ligne[]) => l.map((x) => x.id).join('')
    expect(ids(bouger(p, 0, 1))).toBe('bcad')
    expect(ids(bouger(p, 3, -1))).toBe('adbc')
    expect(ids(bouger(p, 1, 1))).toBe('acbd')
    expect(ids(bouger(p, 1, -1))).toBe('bcad')
    expect(ids(bouger(p, 2, 1))).toBe('adbc')
    expect(bouger(p, 0, -1)).toBe(p)
    expect(regrouper(bouger(p, 0, 1)).filter((l) => l.groupe)).toHaveLength(2)
  })
  it('remplacer garde le superset, mais pas le poids ni les deux haltères', () => {
    const p = changerLigne(enchainer(quatre(), 's1', 'a', ['b']), 's1', 'b', { deux: true, poids: { kg: 15, le: 1 } })
    const l = ex(remplacerLigne(p, 's1', 'b', { exercice: 'elevations', series: 9, repos: 0 }))[1]
    expect(l).toMatchObject({ exercice: 'elevations', series: 3, repos: 60 })
    expect(l.groupe).toBeTruthy()
    expect([l.deux, l.poids]).toEqual([undefined, undefined])
  })
  it('se relit et se copie ; un programme d’avant ne change pas', () => {
    const p = enchainer(quatre(), 's1', 'a', ['b'])
    expect(lireProgramme(JSON.parse(JSON.stringify(p)), cat)).toEqual(p)
    expect(ex(dupliquer(p, 'Copie', T)).filter((l) => l.groupe)).toHaveLength(2)
    expect(lireProgramme(JSON.parse(JSON.stringify(quatre())), cat)).toEqual(quatre())
    // un groupe abîmé redevient normal au lieu de tout refuser
    expect(ex(lireProgramme(prog([ligne('a', 'curl', { groupe: 'x' }), ligne('b', 'pompes'), ligne('c', 'squat', { groupe: 'x' })]), cat)!).some((l) => l.groupe)).toBe(false)
  })
  it('dure moins longtemps : un seul repos par tour', () => {
    const s = quatre().seances[0], lie = enchainer(quatre(), 's1', 'a', ['c']).seances[0]
    expect(duree(s, cat) - duree(lie, cat)).toBe(2 * 60)
  })
})

describe('superset pendant la séance', () => {
  const debut = (p = enchainer(quatre(), 's1', 'a', ['b', 'c'])): EnCours => commencer(p.seances[0], cat, [], 'x1', T)
  const finir = (e: EnCours, t: number) => seriefinie(e.phase === 'repos' ? reposFini(e, t - 1) : e, [], t)
  it.each([2, 3])('au bilan, ajoute et corrige un tour entier de %i exercices', (n) => {
    const lignes = ex(quatre()).slice(0, n).map((l) => ({ ...l, series: 2, groupe: 'g' }))
    let e = debut(prog(lignes)), t = T
    for (let i = 0; i < 2 * n; i++) e = finir(e, ++t)
    expect(e.phase).toBe('bilan')
    const avant = e
    e = ajouterSerie(e, [])
    for (let i = 0; i < n; i++) {
      expect([e.phase, e.i]).toEqual(['serie', i])
      e = finir(e, ++t)
    }
    expect(e.phase).toBe('bilan')
    const tour = seriesDuTour(e)
    expect(tour.map((x) => x.k)).toEqual(Array(n).fill(2))
    e = corriger(e, { nombre: 7 }, tour[0])
    expect(e.lignes[0].faites[2].nombre).toBe(7)
    expect(e.lignes.map((l) => l.faites.slice(0, 2))).toEqual(avant.lignes.map((l) => l.faites))
    expect(terminer(e, t)!.exercices.flatMap((x) => x.series)).toHaveLength(n * 3)
  })
  it('enchaîne les trois, puis se repose, tour après tour, puis passe à la suite', () => {
    let e = debut()
    const vu: string[] = []
    for (let k = 0; k < 9; k++) {
      const prevu = apresSerie(e.phase === 'repos' ? reposFini(e, T) : e)!
      e = finir(e, T + k * 1000 + 1000)
      expect([prevu.i, prevu.repos > 0]).toEqual([e.i, e.phase === 'repos'])
      vu.push(`${e.lignes[e.i].id}${e.phase === 'repos' ? '-repos' : ''}`)
    }
    expect(vu).toEqual(['b', 'c', 'a-repos', 'b', 'c', 'a-repos', 'b', 'c', 'd-repos'])
  })
  it('un tour ajouté au bilan ne réactive pas un membre passé', () => {
    const lignes = ex(quatre()).slice(0, 3).map((l) => ({ ...l, series: 1, groupe: 'g' }))
    const e = finir(passerExercice(finir(debut(prog(lignes)), T + 1), [], T + 2), T + 3)
    expect(e.phase).toBe('bilan')
    const encore = ajouterSerie(e, [])
    expect(encore.i).toBe(0)
    expect(encore.lignes.map((l) => l.series)).toEqual([2, 1, 2])
    const bilan = finir(finir(encore, T + 4), T + 5)
    expect(bilan.phase).toBe('bilan')
    expect(seriesDuTour(bilan).map((x) => x.i)).toEqual([0, 2])
  })
  it('un exercice passé ne bloque pas le tour', () => {
    let e = finir(debut(), T + 1000)
    e = passerExercice(e, [], T + 2000)
    expect(e.lignes[e.i].id).toBe('c')
    e = finir(e, T + 3000)
    expect([e.lignes[e.i].id, e.phase]).toEqual(['a', 'repos'])
  })
  it('pendant le repos, on corrige chaque série du tour', () => {
    let e = debut()
    for (let k = 1; k <= 3; k++) e = finir({ ...e, poids: 20 }, T + k * 1000)
    const tour = seriesDuTour(e)
    expect(tour.map((x) => e.lignes[x.i].id)).toEqual(['a', 'b', 'c'])
    const c = corriger(e, { nombre: 7, poids: 22.5 }, tour[0])
    expect(c.lignes[0].faites[0]).toMatchObject({ nombre: 7, poids: 22.5 })
    expect(c.lignes[2].faites[0]).toEqual(e.lignes[2].faites[0])
    // la prochaine série est celle de cet exercice : elle reprend le poids corrigé
    expect(c.poids).toBe(22.5)
    expect(pasFinie(e).lignes[2].faites).toHaveLength(0)
  })
  it('« 1 série » ajoute un tour entier, et remplacer reste dans le superset', () => {
    const e = finir(debut(), T + 1000)
    expect(ajouterSerie(e, []).lignes.map((l) => l.series)).toEqual([4, 4, 4, 3])
    const r = remplacer(e, ligne('n', 'elevations'), cat.get('elevations')!, [])
    expect([r.lignes[1].exercice, r.lignes[1].groupe]).toEqual(['elevations', e.lignes[0].groupe])
    const s = finir(finir(r, T + 2000), T + 3000)
    expect([s.lignes[s.i].id, s.phase]).toEqual(['a', 'repos'])
    // remplacé au deuxième tour : l'ancien garde ses séries, le nouveau finit avec les autres
    let z = finir(finir(finir(debut(), T + 1), T + 2), T + 3)
    z = finir(z, T + 4)
    z = remplacer(z, ligne('n', 'elevations'), cat.get('elevations')!, [])
    const suite: string[] = []
    for (let k = 0; k < 5; k++) { z = finir(z, T + 10 + k); suite.push(z.lignes[z.i].exercice) }
    expect(suite).toEqual(['perso-a', 'developpe', 'elevations', 'perso-a', 'pompes'])
  })
})

describe('deux haltères', () => {
  const faite = (deux?: true): SeanceFaite => ({ id: 'f1', seance: 's1', nom: 'A', debut: T, fin: T + 1000, ressenti: null, exercices: [{ exercice: 'curl', nom: 'Curl', unite: 'rep', series: [{ poids: 15, nombre: 10, le: T + 500 }], ...(deux && { deux }) }] })
  it('les deux comptent dans le volume, pas dans le poids le plus lourd', () => {
    expect([volume(faite()), volume(faite(true))]).toEqual([150, 300])
    const s = suivis([faite(true)])[0]
    expect([points(s, 'volume')[0].valeur, points(s, 'poids')[0].valeur]).toEqual([300, 15])
  })
  it('se voit partout, et passe du programme à la séance gardée', () => {
    const l = ligne('b', 'curl', { deux: true, poids: { kg: 15, le: 1 } })
    expect(normal(texteLigne(l, cat.get('curl')!))).toContain('2 × 15 kg')
    expect(normal(texteSeries(faite().exercices[0].series, 'rep', true))).toBe('2 × 15 kg × 10')
    expect(normal(proposer(l, cat.get('curl')!, { historique: [], pesees: [], profil: null }, T)!.texte)).toBe('Tu as choisi 2 × 15 kg.')
    const f = terminer(seriefinie(commencer(prog([l]).seances[0], cat, [], 'x', T), [], T + 1), T + 2)!
    expect(f.exercices[0].deux).toBe(true)
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    expect(lireSeanceFaite(faite())).toEqual(faite())
  })
  it('proposé pour des haltères et pour ses propres exercices, jamais pour une barre', () => {
    expect(['curl', 'fentes', 'perso-a'].map((x) => unOuDeux(cat.get(x)!))).toEqual([true, true, true])
    expect(['squat', 'presse', 'pompes'].map((x) => unOuDeux(cat.get(x)!))).toEqual([false, false, false])
    expect(unOuDeux(catalogue([{ ...perso, materiel: 'barre' }]).get('perso-a')!)).toBe(false)
  })
})

describe('changer le nom de son exercice', () => {
  const f: SeanceFaite = { id: 'f1', seance: 's1', nom: 'A', debut: T, fin: T + 1000, ressenti: 'dur', exercices: [{ exercice: 'perso-a', nom: 'Curl pupitre', unite: 'rep', series: [{ poids: 20, nombre: 10, le: T + 500 }] }, { exercice: 'curl', nom: 'Curl', unite: 'rep', series: [{ poids: 12, nombre: 8, le: T + 600 }] }] }
  const d: Donnees = { ...VIDE, perso: [perso], historique: [f], encours: commencer(prog([ligne('c', 'perso-a')]).seances[0], cat, [], 'x', T) }
  it('le change partout, et rien d’autre', () => {
    const n = appliquer(d, renommerExercice(d, 'perso-a', '  Preacher curl '))
    expect(n.perso).toEqual([{ ...perso, nom: 'Preacher curl' }])
    expect(n.historique).toEqual([{ ...f, exercices: [{ ...f.exercices[0], nom: 'Preacher curl' }, f.exercices[1]] }])
    expect(n.encours!.lignes[0].nom).toBe('Preacher curl')
  })
  it('refuse un nom vide pour un exercice créé, et un exercice inconnu', () => {
    expect(renommerExercice(d, 'perso-a', '  ')).toEqual({})
    expect(renommerExercice(d, 'inconnu', 'Autre')).toEqual({})
  })
  it('un exercice de l’app aussi : partout, et la recherche trouve les deux noms', () => {
    const n = appliquer(d, renommerExercice(d, 'curl', ' Biceps haltères ')), c = catalogue(n.perso), e = c.get('curl')!
    expect(n.perso).toEqual([perso, { id: 'curl', nom: 'Biceps haltères' }])
    expect(n.historique[0].exercices.map((x) => x.nom)).toEqual(['Curl pupitre', 'Biceps haltères'])
    // les séries, les poids et les dates n'ont pas bougé
    expect(n.historique[0].exercices[1].series).toEqual(f.exercices[1].series)
    expect([e.nom, e.origine]).toEqual(['Biceps haltères', 'Curl biceps'])
    expect({ ...e, nom: 'Curl biceps', origine: undefined }).toEqual({ ...catalogue().get('curl')!, origine: undefined })
    expect(['biceps halt', 'curl', 'dumbbell'].map((x) => trouve(e, x))).toEqual([2, 2, trouve(catalogue().get('curl')!, 'dumbbell')])
    expect([...c.keys()]).toEqual([...catalogue([perso]).keys()])
    // une séance commencée ensuite porte le nouveau nom
    expect(commencer(prog([ligne('c', 'curl')]).seances[0], c, [], 'y', T).lignes[0].nom).toBe('Biceps haltères')
    // changé encore, puis vidé : le nom de l'app revient partout
    const deux = appliquer(n, renommerExercice(n, 'curl', 'Curl à moi'))
    expect(deux.perso.filter((x) => x.id === 'curl')).toEqual([{ id: 'curl', nom: 'Curl à moi' }])
    const vide = appliquer(deux, renommerExercice(deux, 'curl', ''))
    expect([catalogue(vide.perso).get('curl'), vide.historique[0].exercices[1].nom]).toEqual([catalogue().get('curl'), 'Curl biceps'])
    expect(renommerExercice(vide, 'curl', '')).toEqual({})
  })
  it('le nom donné se relit, et ne part pas chez les amis', () => {
    const n = appliquer(d, renommerExercice(d, 'curl', 'Secret du mardi'))
    const { encours: _, preferences: _p, bilan: _b, photo: _f, ...x } = n
    expect(lireDonnees(JSON.parse(JSON.stringify(x)))!.perso).toEqual(n.perso)
    expect(lirePerso({ id: 'curl', nom: '  ' })).toBeNull()
    // un exercice de l'app ne se laisse pas remplacer : seul le nom est gardé
    expect(lirePerso({ id: 'curl', nom: 'X', muscle: 'dos', materiel: 'corps', unite: 's' })).toEqual({ id: 'curl', nom: 'X' })
    expect(JSON.stringify(maVitrine({ ...n, profil: profilRapide('homme') }))).not.toContain('Secret')
  })
})

describe('avec ce que la version 2 a déjà', () => {
  const finir = (e: EnCours, t: number) => seriefinie(e.phase === 'repos' ? reposFini(e, t - 1) : e, [], t)
  const uneSeance = (l: Ligne[]) => commencer(enchainer(prog(l), 's1', l[0].id, [l[1].id]).seances[0], cat, [], 'x1', T)
  it('les échauffements de tous les exercices passent avant le premier tour, avec un repos court', () => {
    let e = uneSeance([ligne('a', 'developpe', { echauffement: 2, repos: 120, poids: { kg: 60, le: 1 } }), ligne('b', 'curl', { echauffement: 1 }), ligne('c', 'pompes')])
    const vu: string[] = []
    for (let k = 0; k < 9; k++) {
      const avant = e.lignes[e.i], chaud = !!avant.chauffe && avant.chauffe.faites.length < avant.chauffe.prevues.length
      e = finir(e, T + (k + 1) * 1000)
      vu.push(`${avant.id}${chaud ? '*' : ''}${e.phase === 'repos' ? Math.round((e.finRepos - (T + (k + 1) * 1000)) / 1000) : ''}`)
    }
    expect(vu).toEqual(['a*60', 'a*60', 'b*60', 'a', 'b120', 'a', 'b120', 'a', 'b120'])
    expect(e.lignes[e.i].id).toBe('c')
    // l'échauffement passé, la suite est la même
    let z = uneSeance([ligne('a', 'developpe', { echauffement: 1 }), ligne('b', 'curl', { echauffement: 1 })])
    z = sauterEchauffement(z, [])
    z = finir(z, T + 5000)
    expect([z.lignes[0].faites.length, z.lignes[z.i].id, aFaire(z.lignes[z.i]).chauffe]).toEqual([1, 'b', true])
  })
  it('un poids par série : le poids de la série 2 sert au tour 2', () => {
    let e = uneSeance([ligne('a', 'developpe', { ecarts: [0, 5, 10], poids: { kg: 60, le: 1 } }), ligne('b', 'curl', { poids: { kg: 12, le: 1 } })])
    const vu: (number | null)[] = []
    for (let k = 0; k < 6; k++) { if (e.phase === 'repos') e = reposFini(e, T); vu.push(e.poids); e = finir(e, T + k * 1000 + 1) }
    expect(vu).toEqual([60, 12, 65, 12, 70, 12])
  })
  it('« 2 × » par jambe compte les deux jambes et les deux haltères ; par bras, on ne double qu’une fois', () => {
    const v = (x: Partial<Parameters<typeof volumeDe>[0]>) => volumeDe({ unite: 'rep', series: [{ poids: 10, nombre: 8, le: 1 }], ...x })
    expect([v({}), v({ deux: true }), v({ cote: 'jambe' }), v({ cote: 'jambe', deux: true }), v({ cote: 'bras', deux: true })]).toEqual([80, 160, 160, 320, 160])
  })
  it('le poids noté pendant le repos va au bon exercice, même s’il manquait', () => {
    let e = uneSeance([ligne('a', 'developpe'), ligne('b', 'curl')])
    e = finir(finir({ ...e, poids: null }, T + 1000), T + 2000)
    expect(e.lignes[e.i].id).toBe('a')
    e = poidsSuivant(e, 50)
    expect([e.poids, e.lignes[0].faites[0].poids, e.lignes[1].faites[0].poids]).toEqual([50, 50, null])
    expect(annoter(e, 'Coudes serrés', 0).lignes.map((l) => l.note)).toEqual(['Coudes serrés', undefined])
  })
})

describe('sauvegardes', () => {
  const lue = (nom: string) => { const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/${nom}.json`, 'utf8')); if ('erreur' in s) throw new Error(s.erreur); return s.sauvegarde }
  it('garde supersets et haltères', () => {
    const programme = changerLigne(enchainer(quatre(), 's1', 'a', ['b']), 's1', 'b', { deux: true })
    const profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
    const d = lireDonnees({ profil, programme, perso: [perso] })!
    expect(d).not.toBeNull()
    const r = lireSauvegarde(JSON.stringify(creerSauvegarde(d)))
    expect('sauvegarde' in r && r.sauvegarde.programme).toEqual(programme)
  })
  it.each(['fit-app-0.18', 'format-17'])('%s : rien ne manque', (nom) => {
    const brut = JSON.parse(readFileSync(`src/donnees/anciennes/${nom}.json`, 'utf8')) as { programme: Programme; historique: SeanceFaite[] }, d = lue(nom)
    expect(d.programme!.seances).toEqual(brut.programme.seances)
    expect(d.programme!.seances.flatMap((s) => s.exercices).filter((l) => l.groupe).length).toBeGreaterThan(3)
    const deux = (l: SeanceFaite[]) => l.flatMap((f) => f.exercices.filter((e) => e.deux)).length
    expect(deux(d.historique)).toBe(deux(brut.historique))
    expect(deux(d.historique)).toBeGreaterThan(0)
  })
  it('un format d’avant n’a ni superset ni « 2 × », et rien n’y change', () => {
    for (let n = 2; n <= 16; n++) {
      const brut = JSON.parse(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8')), d = lue(`format-${n}`)
      expect(JSON.stringify([d.programme, d.historique]), `format ${n}`).not.toMatch(/"(?:groupe|deux)"/)
      expect(d.historique.reduce((v, f) => v + volume(f), 0)).toBe(((brut.historique ?? []) as SeanceFaite[]).reduce((v, f) => v + volume(f), 0))
    }
  })
})

describe('noter chaque exercice du tour, juste après l’avoir fait', () => {
  const s = (n: number, x: Partial<Ligne> = {}) => prog([ligne('a', 'curl', { series: 2, groupe: 'g', ...x }), ligne('b', 'triceps-poulie', { series: 2, groupe: 'g' }), ...(n > 2 ? [ligne('c', 'elevations', { series: 2, groupe: 'g' })] : []), ligne('d', 'squat')])
  const ouvrir = (n = 2, x: Partial<Ligne> = {}, mode: 'libre' | 'guide' = 'libre') => commencer(s(n, x).seances[0], cat, [], 'e', T, { mode, tempo: 3 })
  const finir = (e: EnCours, t: number) => seriefinie(e, [], t)

  it('le premier dès qu’on passe au deuxième, puis le deuxième dès le troisième', () => {
    let e = ouvrir(3)
    expect(justeAvant(e)).toBeNull()
    e = finir({ ...e, nombre: 10 }, T + 1)
    expect(justeAvant(e)).toMatchObject({ i: 0, k: 0, serie: { nombre: 10 } })
    e = corriger(e, { nombre: 7 }, justeAvant(e))
    // seule la série d'avant change : ni l'exercice en cours, ni son poids
    expect([e.i, e.phase, e.lignes[0].faites[0].nombre, e.lignes[1].faites]).toEqual([1, 'serie', 7, []])
    e = finir(e, T + 2)
    expect(justeAvant(e)).toMatchObject({ i: 1, k: 0 })
    e = finir(e, T + 3)
    // le tour est fini : le repos sert à tout corriger
    expect([e.phase, justeAvant(e), seriesDuTour(e).length]).toEqual(['repos', null, 3])
    // au tour suivant, le premier n'a rien avant lui
    e = passerRepos(e, T + 4)
    expect([e.i, justeAvant(e)]).toEqual([0, null])
    e = finir(e, T + 5)
    expect(justeAvant(e)).toMatchObject({ i: 0, k: 1 })
  })
  it('avec ses baisses, et jamais hors d’un superset, pendant une baisse ou l’échauffement', () => {
    let e = finir({ ...ouvrir(2, { poids: { kg: 20, le: 1 }, drop: { baisses: 1, chaque: true } }) }, T + 1)
    expect([e.baisse, justeAvant(e)]).toEqual([1, null])
    e = finir(e, T + 2)
    expect(justeAvant(e)?.serie.baisses).toHaveLength(1)
    e = corriger(e, { nombre: 5 }, justeAvant(e), 1)
    expect(e.lignes[0].faites[0].baisses![0].nombre).toBe(5)
    const seul = commencer(prog([ligne('a', 'curl', { series: 1, repos: 0 }), ligne('b', 'squat')]).seances[0], cat, [], 'e', T)
    expect(justeAvant(finir(seul, T + 1))).toBeNull()
    const chaud = finir(ouvrir(2, { poids: { kg: 20, le: 1 }, echauffement: 1 }), T + 1)
    expect([chaud.lignes[0].chauffe!.faites.length, justeAvant(passerRepos(chaud, T + 2))]).toEqual([1, null])
  })
  it('un exercice passé ou remplacé ne laisse rien traîner', () => {
    const e = finir(ouvrir(3), T + 1)
    expect(justeAvant(passerExercice(e, [], T + 2))).toMatchObject({ i: 0 })
    const r = remplacer(e, ligne('z', 'dips'), cat.get('dips')!, [])
    expect(justeAvant(r)).toMatchObject({ i: 0, k: 0 })
  })

  it('en Guidé : le temps choisi pour changer d’exercice, 15 secondes au départ', () => {
    let e = finir({ ...ouvrir(2, {}, 'guide'), poids: 20, chrono: T }, T + 36_000)
    expect([e.i, e.phase, e.chrono, preparation(e)]).toEqual([1, 'serie', null, ENTRE.depart * 1000])
    expect(lancerGuide(e, T).chrono).toBe(T + 15_000)
    e = finir({ ...ouvrir(2, { entre: 40 }, 'guide'), poids: 20, chrono: T }, T + 36_000)
    expect(preparation({ ...e, lignes: e.lignes.map((l) => ({ ...l, entre: 40 })) })).toBe(40_000)
    // ailleurs, rien ne change
    expect(preparation(ouvrir(2, { entre: 40 }, 'guide'))).toBe(PREPARATION)
  })
  it('noter pendant l’attente la prolonge, sans jamais la raccourcir', () => {
    const e = { ...finir({ ...ouvrir(2, {}, 'guide'), chrono: T }, T + 36_000), chrono: T + 40_000 }
    expect(laisserLeTemps(e, T + 38_000).chrono).toBe(T + 38_000 + PREPARATION)
    expect(laisserLeTemps(e, T + 20_000).chrono).toBe(T + 40_000)
    expect(laisserLeTemps({ ...e, chrono: null }, T).chrono).toBeNull()
    expect(laisserLeTemps({ ...e, mode: 'libre' }, T + 38_000).chrono).toBe(T + 40_000)
  })
  it('le réglage est commun au superset, se relit, et s’en va avec lui', () => {
    const p = changerLigne(enchainer(quatre(), 's1', 'a', ['b']), 's1', 'b', { entre: 45 })
    expect(ex(p).map((l) => l.entre)).toEqual([45, 45, undefined, undefined])
    expect(lireProgramme(structuredClone(p), cat)).toEqual(p)
    // un troisième le prend ; séparés, il n'en reste rien
    expect(ex(enchainer(p, 's1', 'a', ['b', 'c'])).map((l) => l.entre)).toEqual([45, 45, 45, undefined])
    expect(ex(enchainer(p, 's1', 'a', [])).some((l) => 'entre' in l)).toBe(false)
    expect(ex(enleverLigne(p, 's1', 'a')).some((l) => 'entre' in l)).toBe(false)
    for (const entre of [3, 500, 'x', 12.5]) expect(lireProgramme({ ...p, seances: [{ ...p.seances[0], exercices: ex(p).map((l) => ({ ...l, entre: entre as number })) }] }, cat)!.seances[0].exercices.some((l) => 'entre' in l)).toBe(false)
    // remplacé pendant la séance, le nouvel exercice garde le temps du superset
    const e = seriefinie(commencer(p.seances[0], cat, [], 'e', T), [], T + 1)
    expect(remplacer(e, ligne('z', 'dips'), cat.get('dips')!, []).lignes[1].entre).toBe(45)
  })
})
it('un exercice remplacé dans le programme ne garde pas le drop set de l’ancien', () => {
  const p = changerLigne(quatre(), 's1', 'b', { drop: { baisses: 2 } })
  expect(ex(remplacerLigne(p, 's1', 'b', { exercice: 'curl-marteau' }))[1].drop).toBeUndefined()
})

it('compte les six changements d’exercice du superset guidé, sans modifier le mode libre', () => {
  const seance = (entre?: number) => prog(['curl', 'developpe', 'pompes'].map((id) => ligne(id, id, { groupe: 'g', entre }))).seances[0]
  expect(duree(seance(120), cat, 'guide') - duree(seance(5), cat, 'guide')).toBe(690)
  expect(duree(seance(), cat, 'guide') - duree(seance(), cat)).toBe(6 * ENTRE.depart)
  expect(duree(seance(120), cat)).toBe(duree(seance(5), cat))
})

it('demande le poids réel en cas de dépassement, puis conserve les séries après relecture', () => {
  const s = prog([ligne('a', 'curl', { series: 2, ecarts: [0, 10], poids: { kg: 995, le: T } })]).seances[0]
  for (const mode of ['libre', 'guide'] as const) {
    let e = commencer(s, cat, [], 'a', T, { mode, tempo: 3 })
    e = seriefinie(e, [], T + 1000)
    expect(e.poids).toBeNull()
    e = reposFini(e, e.finRepos)
    expect(e.chrono).toBeNull()
    e = seriefinie(poidsSuivant(e, 990), [], T + 90_000)
    expect(lireSeanceFaite(terminer(e, T + 91_000))?.exercices[0].series.map((s) => s.poids)).toEqual([995, 990])
  }
})
