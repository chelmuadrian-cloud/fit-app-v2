import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { VIDE, type Donnees } from '../donnees/base'
import { lireSauvegarde } from '../donnees/sauvegarde'
import { LES_SPORTS, noterSport, sportDe, SPORTS } from '../donnees/sport'
import { cleDe, jourDe, maVitrine, ouVoir, quandVu, quoiVu, reposDe, trophesDe } from './ma-vitrine'
import { CHOIX, lireVitrine, VITRINE_MAX, type Vitrine } from './vitrine'

const lue = lireSauvegarde(readFileSync('src/donnees/anciennes/format-15.json', 'utf8'))
if ('erreur' in lue) throw new Error(lue.erreur)
const { profil, programme, autres, historique, perso, pesees, boutique, buts, genes, sport } = lue.sauvegarde
const h = historique.map((f, i) => ({ ...f, note: 'SECRET-note', nom: 'SECRET-nom', ...(f.sport && { sport: { ...f.sport, titre: 'SECRET-titre' } }), id: `secret-${i}` }))
const D: Donnees = { ...VIDE, profil, programme, autres, historique: h, perso, pesees, boutique, buts, genes, sport }
const derniere = [...h].sort((a, b) => b.debut - a.debut)[0]

describe('ce que je montre à mes amis', () => {
  const v = maVitrine(D)!, texte = JSON.stringify(v)
  it('ne contient jamais ce qui reste à moi', () => {
    expect(texte).not.toMatch(/SECRET|secret/)
    expect(texte).not.toMatch(/"(kg|poids|note|notes|lieuSalle|genes|age|taille|pesees|titre|nom|charge)"/)
    expect(texte.length).toBeLessThan(VITRINE_MAX)
    expect(v.seances.length).toBeGreaterThan(0)
    expect(v.seances.length).toBeLessThanOrEqual(5)
    expect(v.seances[0]).toMatchObject({ cle: cleDe(derniere.id), jour: jourDe(derniere.debut) })
    // l'heure exacte ne part pas
    expect(texte).not.toContain(String(derniere.debut))
  })
  it('ne dit rien du planning', () => {
    const avec = { ...programme!, dates: [{ id: 'secretdate', date: '2031-05-06', le: 1, seance: programme!.seances[0].id }], exceptions: [{ c: programme!.plan[0].id, semaine: '2031-05-05', vers: '2031-05-08' }] }
    expect(maVitrine({ ...D, programme: avec })).toEqual(v)
    expect(texte).not.toMatch(/"(plan|dates|exceptions|programme|semaine|baisses|drop|groupe|deux)"/)
  })
  it('suit chaque choix', () => {
    const sans = (x: Partial<typeof CHOIX>) => maVitrine(D, { ...CHOIX, ...x })!
    expect(JSON.stringify(sans({ jours: false }))).not.toMatch(/20\d\d-/)
    expect(sans({ jours: false }).trophees).toEqual([])
    expect(sans({ exercices: false }).seances.every((s) => !s.exos)).toBe(true)
    expect(sans({ sports: false }).seances.every((s) => s.quoi === 'salle')).toBe(true)
    expect(sans({ carte: false }).carte).toBeNull()
    // là où l'on est ne trahit pas un sport ou un exercice caché
    const c = sans({ exercices: false, sports: false }).carte
    expect(c).toEqual({ lieu: 'salle', geste: 'droit' })
  })
  it('donne la même chose deux fois : elle ne part que si elle change', () => {
    expect(maVitrine(D)).toEqual(v)
    expect(lireVitrine(JSON.parse(texte))).toEqual(v)
  })
  it('se tait sans profil', () => expect(maVitrine({ ...D, profil: null })).toBeNull())
})

describe('lire celle d’un ami', () => {
  const T = new Date(2026, 11, 28, 20).getTime(), v = maVitrine(D)!
  it('dit quand, sans heure', () => {
    expect(quandVu({ jour: '2026-12-28', moment: 'soir' }, T)).toBe('Ce soir')
    expect(quandVu({ jour: '2026-12-28', moment: 'midi' }, T)).toBe('Cet après-midi')
    expect(quandVu({ jour: '2026-12-28' }, T)).toBe('Aujourd’hui')
    expect(quandVu({ jour: '2026-12-27', moment: 'matin' }, T)).toBe('Hier matin')
    expect(quandVu({ jour: '2026-12-24' }, T)).toBe('Jeudi')
    expect(quandVu({ jour: '2026-12-01' }, T)).toBe('1 décembre')
    expect(quandVu({}, T)).toBe('')
  })
  it('compte les jours de repos', () => {
    expect(reposDe({ ...v, dernier: '2026-12-28' }, T)).toBe(0)
    expect(reposDe({ ...v, dernier: '2026-12-21' }, T)).toBe(7)
    expect(reposDe({ ...v, dernier: null }, T)).toBeNull()
  })
  it('dit la séance en une ligne, même quand l’app de l’ami est plus récente', () => {
    expect(quoiVu({ cle: 'a', quoi: 'basket', genre: 'match', minutes: 90 })).toBe('Basket, match, 1\u00a0h\u00a030')
    expect(quoiVu({ cle: 'a', quoi: 'salle', exos: [['squat', 4], ['perso', 3]] })).toBe('Salle, 2\u00a0exercices, 7\u00a0séries')
    expect(quoiVu({ cle: 'a', quoi: 'salle' })).toBe('Salle')
    expect(quoiVu({ cle: 'a', quoi: 'escrime', minutes: 60 })).toBe('Sport')
    expect(quoiVu({ cle: 'a', quoi: 'velo', genre: 'inconnu', minutes: 60 })).toBe('Vélo, sortie, 1\u00a0h')
  })
  it('retrouve les trophées, buts compris, et laisse de côté les inconnus', () => {
    const x: Vitrine = { ...v, trophees: [['seances-1', '2026-01-02'], ['but-pompes-20', '2026-03-01'], ['futur-1', '2026-04-01']] }
    expect(trophesDe(x).map((t) => t.id)).toEqual(['but-pompes-20', 'seances-1'])
    expect(trophesDe(v).length).toBe(v.trophees.length)
  })
  it('sait où le dessiner', () => {
    expect(ouVoir({ ...v, pose: '', carte: { lieu: 'velo', geste: '' } })).toEqual({ lieu: 'velo', geste: '' })
    expect(ouVoir({ ...v, pose: 'biceps', carte: { lieu: 'lune', geste: 'x' } })).toEqual({ lieu: 'salle', geste: 'biceps' })
    expect(ouVoir({ ...v, pose: '', carte: null })).toEqual({ lieu: 'salle', geste: 'droit' })
  })
})

describe('les sports sur la carte', () => {
  it('chaque sport passe la relecture du serveur, avec son nom, là où l’app sait dessiner', () => {
    for (const k of LES_SPORTS) {
      const t = Date.now(), v = lireVitrine(JSON.parse(JSON.stringify(maVitrine({ ...D, historique: [noterSport(sportDe(k), t, t, 1)] }))))!
      expect(v.seances[0].quoi, k).toBe(k)
      expect(v.carte, k).toEqual({ lieu: SPORTS[k].lieu, geste: '' })
      expect(ouVoir(v).lieu).toBe(SPORTS[k].lieu)
      expect(quoiVu(v.seances[0])).toContain(SPORTS[k].nom)
    }
    // sans endroit à lui, un sport est dehors, comme « Autre »
    expect([SPORTS.tennis.lieu, SPORTS.ski.lieu, SPORTS.basket.lieu]).toEqual(['autre', 'autre', 'basket'])
  })
  it('un sport que cette version ne connaît pas s’appelle « Sport »', () => {
    expect(quoiVu({ cle: 'a', quoi: 'curling', minutes: 60 })).toBe('Sport')
  })
})
