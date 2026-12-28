import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gains, pointsSport, totalGagne } from './boutique'
import { bilan, bilanDu } from './coach'
import { profilRapide, lireProfil } from './profil'
import { resumeSeance, suivis } from './progres'
import { lireSauvegarde } from './sauvegarde'
import { dureeSeance, lireSeanceFaite, volume, type SeanceFaite } from './seance'
import { journee, lundi, plusJours } from './semaine'
import { aConfirmer, corrigerSport, enleverChaqueSemaine, lireMonSport, lireSport, noterSport, parSemaine, parSport, passer, poserChaqueSemaine, prochainSport, semaineSport, SPORT_VIDE, sportDe, texteMinutes, type UnSport } from './sport'
import { comptees, trophees } from './trophees'

// un lundi à 20 h, à l'heure du téléphone
const LUNDI = new Date(2026, 11, 28, 20).getTime()
const jour = (n: number, h = 20) => { const d = new Date(plusJours(LUNDI, n)); d.setHours(h, 0, 0, 0); return d.getTime() }
const basket: UnSport = { quoi: 'basket', genre: 'entrainement', minutes: 90 }
const muscu = (id: string, debut: number, series = 12, jours = 3): SeanceFaite => ({ id, seance: 'a1', nom: 'Pousser', debut, fin: debut + 50 * 60_000, ressenti: null, prevu: { series, jours }, exercices: [{ exercice: 'pompes', nom: 'Pompes', unite: 'rep', series: Array.from({ length: series }, (_, k) => ({ poids: null, nombre: 10, le: debut + (k + 1) * 240_000 })) }] })

describe('une séance de sport', () => {
  it('aujourd’hui, elle vient de finir ; un autre jour, aucune heure n’est inventée', () => {
    const f = noterSport(basket, LUNDI, LUNDI, 1)
    expect([f.debut, f.fin, f.nom, f.seance]).toEqual([LUNDI - 90 * 60_000, LUNDI, 'Basket', 'sport'])
    expect(new Date(noterSport(basket, jour(-3), LUNDI, 1).debut).getHours()).toBe(12)
    // juste après minuit, une longue sortie reste le jour où elle est notée
    const t = new Date(2026, 11, 28, 0, 30).getTime()
    expect(new Date(noterSport({ ...basket, minutes: 180 }, t, t, 1).debut).getDate()).toBe(28)
  })
  it('se relit telle quelle, et une séance abîmée est refusée plutôt que vidée', () => {
    const f = noterSport({ quoi: 'velo', genre: 'sortie', minutes: 195, metres: 72_000 }, LUNDI, LUNDI, 2)
    expect(lireSeanceFaite(JSON.parse(JSON.stringify(f)))).toEqual(f)
    expect(lireSeanceFaite({ ...f, sport: undefined })).toBeNull()
    expect(lireSeanceFaite({ ...f, sport: { quoi: 'curling', genre: 'match', minutes: 60 } })).toBeNull()
    expect(lireSeanceFaite({ ...f, seance: 'a1' })).toBeNull()
    expect(lireSport({ quoi: 'autre', genre: 'seance', minutes: 60, titre: 'x'.repeat(80) })?.titre).toHaveLength(25)
  })
  it('se corrige : durée, distance enlevée, nom', () => {
    const f = noterSport({ quoi: 'autre', genre: 'seance', minutes: 60, metres: 2000, titre: 'Natation' }, LUNDI, LUNDI, 1)
    expect(f.nom).toBe('Natation')
    const g = corrigerSport(f, { minutes: 45, metres: undefined, titre: '' })
    expect(g).toMatchObject({ nom: 'Autre', sport: { minutes: 45 } })
    expect('metres' in g.sport!).toBe(false)
    expect(dureeSeance(g)).toBe(45 * 60_000)
    expect(volume(g)).toBe(0)
  })
  it('se lit en une ligne', () => {
    expect(resumeSeance(noterSport(basket, LUNDI, LUNDI, 1))).toBe('Entraînement, 1\u00a0h\u00a030')
    expect(resumeSeance(noterSport({ quoi: 'raquettes', genre: 'sortie', minutes: 120, metres: 6500 }, LUNDI, LUNDI, 1))).toBe('2\u00a0h, 6,5\u00a0km')
    expect(texteMinutes(45)).toBe('45\u00a0min')
  })
})

describe('les points', () => {
  it('10 par séance, 1 par 5 minutes, 30 au plus ; rien sous un quart d’heure', () => {
    expect([15, 45, 90, 100, 300].map(pointsSport)).toEqual([13, 19, 28, 30, 30])
    const f = noterSport({ ...basket, minutes: 10 }, LUNDI, LUNDI, 3)
    expect(gains([f]).get(f.id)).toMatchObject({ total: 0, refus: 'courte' })
  })
  it('une seule séance paie par jour, salle ou sport', () => {
    const a = muscu('a', jour(0, 8), 8), b = noterSport(basket, LUNDI, LUNDI, 7)
    const g = gains([a, b])
    expect(g.get(b.id)!.total).toBe(28)
    expect(g.get('a')).toMatchObject({ total: 0, refus: 'jour' })
  })
  it('chacun tient sa semaine à son rythme : une fois suffit si c’est son choix', () => {
    const f = noterSport(basket, LUNDI, LUNDI, 1)
    expect(gains([f]).get(f.id)!.semaine).toBe(20)
    expect(gains([noterSport(basket, LUNDI, LUNDI, 2)]).values().next().value!.semaine).toBe(0)
    // la salle et le sport s'additionnent
    const l = [muscu('a', jour(0, 8)), muscu('b', jour(1, 8)), noterSport(basket, jour(2), jour(2), 3)]
    expect(gains(l).get(l[2].id)!.semaine).toBe(20)
  })
  it('sans sport, rien ne change pour les anciennes séances', () => {
    for (let n = 3; n <= 13; n++) {
      const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8'))
      if ('erreur' in s) throw new Error(s.erreur)
      expect(s.sauvegarde.sport).toEqual(SPORT_VIDE)
      expect(totalGagne(s.sauvegarde.historique), `format ${n}`).toBe(ANCIENS[n])
    }
  })
})
/** Les points de chaque ancienne sauvegarde, comptés par la version 2.10.0. */
const ANCIENS: Record<number, number> = { 3: 300, 4: 300, 5: 300, 6: 305, 7: 305, 8: 305, 9: 305, 10: 305, 11: 305, 12: 305, 13: 305 }

describe('les trophées', () => {
  it('le sport compte dans les séances et a ses heures', () => {
    const l = Array.from({ length: 10 }, (_, i) => noterSport({ ...basket, minutes: 60 }, jour(-2 * i), jour(-2 * i), 1, `s${i}`))
    const t = new Map(trophees(l, []).map((x) => [x.id, x]))
    expect(comptees(l)).toHaveLength(10)
    expect(t.get('seances-10')!.le).toBe(l[0].debut)
    expect(t.get('sport-10')!.le).toBe(l[0].debut)
    expect(t.get('sport-50')).toMatchObject({ le: null, manque: 'Encore 40\u00a0h' })
    // aucune force inventée
    expect(t.get('squat-60')!.le).toBeNull()
  })
})

describe('la semaine', () => {
  const m = poserChaqueSemaine({ ...SPORT_VIDE, mode: 'sport', principal: 'basket' }, basket, 4, jour(-10))
  it('demande ce qui était prévu, une fois, et jamais d’avant', () => {
    expect(aConfirmer(m, [], jour(0))!.jour).toBe(new Date(2026, 11, 25).getTime())
    const vendredi = aConfirmer(m, [], jour(4))!
    expect(new Date(vendredi.jour).getDay()).toBe(5)
    expect(aConfirmer(m, [noterSport(basket, vendredi.jour, jour(4), 1)], jour(4))).toBeNull()
    expect(aConfirmer(passer(m, vendredi.c, vendredi.jour, jour(4)), [], jour(4))).toBeNull()
    // posé aujourd'hui : rien à demander pour la semaine d'avant
    expect(aConfirmer(poserChaqueSemaine(SPORT_VIDE, basket, 4, jour(0)), [], jour(0))).toBeNull()
    // un autre sport ce jour-là ne répond pas à la place du basket
    expect(aConfirmer(m, [noterSport(sportDe('velo'), vendredi.jour, jour(4), 1)], jour(4))).not.toBeNull()
  })
  it('montre le prochain, et les sept jours', () => {
    expect(new Date(prochainSport(m, jour(0))!.jour).getDate()).toBe(1)
    const s = semaineSport(m, [noterSport(sportDe('course'), jour(1), jour(1), 1)], jour(0))
    expect(s.map((j) => [j.faites.length, j.prevues.length])).toEqual([[0, 0], [1, 0], [0, 0], [0, 0], [0, 1], [0, 0], [0, 0]])
    expect(enleverChaqueSemaine(m, m.plan[0].id).plan).toEqual([])
  })
  it('additionne les heures par semaine et par sport', () => {
    const l = [noterSport(basket, jour(0), jour(0), 1), noterSport(basket, jour(-7), jour(-7), 1), noterSport({ quoi: 'velo', genre: 'sortie', minutes: 200, metres: 60_000 }, jour(-6), jour(-6), 1), muscu('a', jour(-1))]
    expect(parSemaine(l, jour(0), 3).map((x) => x.minutes)).toEqual([0, 290, 90])
    expect(parSemaine(l, jour(0), 3)[2].le).toBe(lundi(LUNDI))
    expect(parSport(l).map((x) => [x.nom, x.seances, x.minutes, x.metres])).toEqual([['Vélo', 1, 200, 60_000], ['Basket', 2, 180, 0]])
  })
})

describe('la salle ne s’en mêle pas', () => {
  it('ni les exercices, ni le bilan, ni la séance du jour', () => {
    const l = [noterSport(basket, jour(-70), jour(-70), 1), noterSport(basket, jour(0), jour(0), 1)]
    expect(suivis(l)).toEqual([])
    expect(bilanDu(l, null, jour(0))).toBe(false)
    expect(bilan([...l, muscu('a', jour(-5))], null, jour(0)).seances).toBe(1)
    expect(journee({ id: 'p', nom: 'P', base: '', seances: [], plan: [] } as never, l, [], jour(0)).dejaFait).toBe(false)
  })
  it('un profil sans les questions se relit et se reconnaît', () => {
    expect(lireProfil(profilRapide('femme'))).toEqual(profilRapide('femme'))
    expect(lireMonSport(JSON.parse(JSON.stringify(poserChaqueSemaine(SPORT_VIDE, basket, 2, 5))))?.plan).toHaveLength(1)
    expect(lireMonSport({ ...SPORT_VIDE, rythme: 9 })).toBeNull()
    expect(lireMonSport(undefined)).toEqual(SPORT_VIDE)
  })
})
