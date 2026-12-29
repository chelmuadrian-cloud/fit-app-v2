import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { maVitrine } from '../amis/ma-vitrine'
import { appliquer, renommerExercice, VIDE, type Donnees } from './base'
import { conseiller, poidsPropose, proposer, revenant } from './coach'
import { catalogue } from './exercices'
import { profilRapide } from './profil'
import { ajouterLignes, bouger, changerLigne, dupliquer, enleverLigne, joindre, lireProgramme, remplacerLigne, SUPERSET, type Ligne, type Programme } from './programme'
import { points, records, suivis } from './progres'
import { lireSauvegarde } from './sauvegarde'
import { commencer, derniereFois, lireSeanceFaite, seriefinie, terminer, type EnCours, type ExerciceFait, type SeanceFaite } from './seance'

const cat = catalogue()
const JOUR = 86_400_000, T = 1_798_000_000_000
const ligne = (id: string, exercice: string, x: Partial<Ligne> = {}): Ligne => ({ id, exercice, series: 3, min: 8, max: 12, repos: 120, ...x })
const prog = (l: Ligne[]): Programme => ({ id: 'p1', nom: 'Essai', base: '', seances: [{ id: 's1', nom: 'A', exercices: l }], plan: [] })
const ex = (p: Programme) => p.seances[0].exercices
const noms = (p: Programme) => ex(p).map((l) => l.id).join(' ')
/** Son exemple : développé couché, squat, presse, puis squat et développé couché en superset, plus léger. */
const base = () => prog([ligne('d', 'developpe'), ligne('s', 'squat'), ligne('p', 'presse')])
const avecFin = () => ajouterLignes(base(), 's1', [ligne('s2', 'squat', { place: 'm1' }), ligne('d2', 'developpe', { place: 'm2' })], true)
const fait = (exercice: string, kg: number, n: number, le: number, place?: string): ExerciceFait => ({ exercice, nom: exercice, unite: 'rep', series: [1, 2, 3].map((k) => ({ poids: kg, nombre: n, le: le + k })), ...(place && { place }) })
const seance = (id: string, debut: number, exercices: ExerciceFait[]): SeanceFaite => ({ id, seance: 's1', nom: 'A', debut, fin: debut + 1000, ressenti: 'juste', exercices })
const donnees = (historique: SeanceFaite[]): Donnees => ({ ...VIDE, profil: profilRapide('homme'), historique })

describe('un exercice qui revient dans la même séance', () => {
  it('s’ajoute à la fin en superset, sans toucher aux autres', () => {
    const p = avecFin(), [a, b, c, s2, d2] = ex(p)
    expect(noms(p)).toBe('d s p s2 d2')
    expect([a, b, c]).toEqual(ex(base()))
    expect(s2.groupe).toBeTruthy()
    expect([d2.groupe, s2.series, d2.repos]).toEqual([s2.groupe, SUPERSET.series, SUPERSET.repos])
    // à la suite, chacun garde ses réglages ; plus de trois ne font pas un superset
    expect(ex(ajouterLignes(base(), 's1', [ligne('x', 'curl'), ligne('y', 'squat')])).slice(3)).toEqual([ligne('x', 'curl'), ligne('y', 'squat')])
    expect(ex(ajouterLignes(base(), 's1', ['a1', 'a2', 'a3', 'a4'].map((i) => ligne(i, 'curl')), true)).some((l) => l.groupe)).toBe(false)
  })
  it('chaque place garde son poids : le léger de la fin ne fait pas baisser le lourd du début, ni l’inverse', () => {
    const [, lourd, , leger] = ex(avecFin()), e = cat.get('squat')!
    const h = [seance('f1', T, [fait('squat', 80, 12, T), fait('squat', 40, 9, T + 100, 'm1')])], t = T + 3 * JOUR
    expect([poidsPropose(lourd, e, donnees(h), t, cat), poidsPropose(leger, e, donnees(h), t, cat)]).toEqual([82.5, 40])
    expect(derniereFois('squat', h)!.series.map((s) => s.poids)).toEqual([80, 80, 80])
    expect(derniereFois('squat', h, 'm1')!.series.map((s) => s.poids)).toEqual([40, 40, 40])
    // une autre séance, avec le squat une seule fois, suit le lourd et ne dit rien au léger
    const g = [...h, { ...seance('f2', T + 2 * JOUR, [fait('squat', 90, 8, T + 2 * JOUR)]), seance: 's9' }]
    expect([poidsPropose(lourd, e, donnees(g), t, cat), poidsPropose(leger, e, donnees(g), t, cat)]).toEqual([90, 40])
    // pareil avec une gêne : chacun s'allège depuis son propre poids
    const gene = { ...donnees(g), genes: [{ zone: 'genou' as const, evite: false, le: t - 1 }] }
    expect(poidsPropose(leger, e, gene, t, cat)!).toBeLessThan(40)
    expect(poidsPropose(lourd, e, gene, t, cat)!).toBeGreaterThan(60)
  })
  it('des séances faites avant : rien ne change', () => {
    const h = [seance('f1', T, [fait('squat', 80, 12, T)])], l = ligne('s', 'squat'), e = cat.get('squat')!
    expect(conseiller(l, e, h, T + JOUR, cat)?.poids).toBe(82.5)
    // une course Hyrox revient huit fois sans place : tout reste ensemble, comme avant
    const huit = [seance('h', T, [fait('course', 0, 1000, T), fait('course', 0, 1000, T + 9)])]
    expect(derniereFois('course', huit)!.series).toHaveLength(6)
  })
  it('part du poids de l’autre, puis suit son chemin', () => {
    const e = cat.get('curl')!, d = donnees([seance('f1', T, [fait('curl', 14, 9, T)])]), t = T + JOUR
    const x = revenant(e, [ligne('c', 'curl', { deux: true, cote: 'bras' })], d, t, cat)
    expect(x).toMatchObject({ deux: true, cote: 'bras', poids: { kg: 14, le: t } })
    expect(x.place).toMatch(/^[a-z0-9]+$/)
    const l = ligne('c2', 'curl', x)
    expect(proposer(l, e, d, t + 1, cat)?.poids).toBe(14)
    // absent de la séance : un exercice normal, avec la mémoire commune
    expect(revenant(e, [ligne('s', 'squat')], d, t, cat)).toEqual({})
    // il ne reste que celui qui a sa mémoire : le nouveau reprend la commune
    expect(revenant(e, [l], d, t, cat)).toEqual({})
    // sans poids connu, on ne l'invente pas
    expect(revenant(e, [ligne('c', 'curl')], donnees([]), t, cat).poids).toBeUndefined()
  })
  it('la séance note chaque place, et la suivante les retrouve', () => {
    const p = changerLigne(changerLigne(avecFin(), 's1', 's', { poids: { kg: 80, le: T } }), 's1', 's2', { poids: { kg: 40, le: T } }), d = donnees([])
    const ouvrir = (h: SeanceFaite[], t: number) => commencer(p.seances[0], cat, h, 'e', t, undefined, (l) => proposer(l, cat.get(l.exercice)!, { ...d, historique: h }, t, cat))
    let e: EnCours = ouvrir([], T + 1)
    for (let k = 0; k < 13; k++) e = seriefinie({ ...e, phase: 'serie', nombre: 12, poids: e.poids ?? 50 }, [], T + 10 + k)
    const f = terminer(e, T + 100)!
    expect(f.exercices.map((x) => [x.exercice, x.place, x.series[0].poids, x.series.length])).toEqual([['developpe', undefined, 50, 3], ['squat', undefined, 80, 3], ['presse', undefined, 50, 3], ['squat', 'm1', 40, 2], ['developpe', 'm2', 50, 2]])
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    expect(ouvrir([f], T + JOUR).lignes.map((l) => l.conseil?.poids)).toEqual([52.5, 82.5, 52.5, 42.5, 52.5])
  })
  it('Progrès réunit les deux ; les amis voient l’exercice une fois', () => {
    const h = [seance('f1', T, [fait('squat', 80, 10, T), fait('squat', 40, 15, T + 100, 'm1')])], [s] = suivis(h)
    expect(suivis(h)).toHaveLength(1)
    expect(points(s, 'poids')[0].valeur).toBe(80)
    expect(points(s, 'volume')[0].valeur).toBe(3 * 80 * 10 + 3 * 40 * 15)
    expect(records(s)[0].valeur).toBe('80\u00a0kg × 10')
    expect(maVitrine(donnees(h))!.seances[0].exos).toEqual([['squat', 6]])
    // deux exercices créés restent deux
    expect(maVitrine(donnees([seance('f1', T, [fait('perso-a', 10, 10, T), fait('perso-b', 10, 10, T + 50)])]))!.seances[0].exos).toEqual([['perso', 3], ['perso', 3]])
  })
  it('le nouveau nom est aux deux places', () => {
    const d: Donnees = { ...donnees([seance('f1', T, [fait('squat', 80, 10, T), fait('squat', 40, 15, T + 100, 'm1')])]), programme: avecFin() }
    expect(appliquer(d, renommerExercice(d, 'squat', 'Squat à moi')).historique[0].exercices.map((x) => x.nom)).toEqual(['Squat à moi', 'Squat à moi'])
  })
  it('se relit, se copie et se déplace avec sa mémoire ; un autre exercice à sa place n’en hérite pas', () => {
    const p = avecFin()
    expect(lireProgramme(JSON.parse(JSON.stringify(p)), cat)).toEqual(p)
    expect(ex(dupliquer(p, 'Copie', T)).map((l) => l.place)).toEqual([undefined, undefined, undefined, 'm1', 'm2'])
    expect(bouger(ex(p), 3, -1).map((l) => l.place)).toEqual([undefined, undefined, 'm1', 'm2', undefined])
    expect(ex(enleverLigne(p, 's1', 's')).find((l) => l.exercice === 'squat')!.place).toBe('m1')
    expect(ex(remplacerLigne(p, 's1', 's2', { exercice: 'curl' }))[3].place).toBeUndefined()
    for (const place of ['A B', 3, '']) expect(ex(lireProgramme({ ...p, seances: [{ ...p.seances[0], exercices: ex(p).map((l) => ({ ...l, place: place as string })) }] }, cat)!).some((l) => 'place' in l)).toBe(false)
  })
  it('la sauvegarde du format 25 garde les deux places', () => {
    const s = lireSauvegarde(readFileSync('src/donnees/anciennes/format-25.json', 'utf8'))
    if ('erreur' in s) throw new Error(s.erreur)
    const { programme, historique } = s.sauvegarde, l = programme!.seances[0].exercices.filter((x) => x.exercice === 'militaire')
    expect(l.map((x) => x.place)).toEqual([undefined, 'mz1a0000place1'])
    expect(l.map((x) => derniereFois('militaire', historique, x.place)!.series[0].poids)).toEqual([42.5, 25])
  })
})

describe('enchaîner avec un exercice', () => {
  it('déplace celui de la séance ici, où que soit la place d’avant', () => {
    expect(noms(joindre(base(), 's1', 'p', ['d']))).toBe('s p d')
    expect(noms(joindre(base(), 's1', 'd', ['p']))).toBe('d p s')
    const p = joindre(changerLigne(base(), 's1', 'p', { series: 4, repos: 90 }), 's1', 'p', ['d']), [s, a, b] = ex(p)
    expect([a.groupe === b.groupe, !!a.groupe, s.groupe, b.series, b.repos]).toEqual([true, true, undefined, 4, 90])
  })
  it('en ajoute un autre, et l’ancien reste', () => {
    const p = joindre(base(), 's1', 'p', [ligne('d2', 'developpe', { place: 'm' })])
    expect(noms(p)).toBe('d s p d2')
    expect(ex(p).map((l) => !!l.groupe)).toEqual([false, false, true, true])
  })
  it('trois au plus ; un superset vidé redevient normal', () => {
    const p = joindre(avecFin(), 's1', 's2', ['p', 'd'])
    expect(noms(p)).toBe('d s s2 d2 p')
    expect(ex(p).filter((l) => l.groupe)).toHaveLength(3)
    // on prend un exercice à un superset de deux : celui qui reste seul n'est plus en superset
    const q = joindre(avecFin(), 's1', 'd', ['d2'])
    expect(noms(q)).toBe('d d2 s p s2')
    expect(ex(q).map((l) => !!l.groupe)).toEqual([true, true, false, false, false])
    expect(joindre(base(), 's1', 'x', ['d'])).toEqual(base())
    expect(joindre(base(), 's1', 'd', [])).toEqual(base())
  })
})
