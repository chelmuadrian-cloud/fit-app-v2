import { describe, expect, it } from 'vitest'
import { lireDonnees } from './base'
import { gains } from './boutique'
import { catalogue, EXERCICES, possible } from './exercices'
import type { Profil } from './profil'
import { creerProgramme, enleverSeance, lireProgramme, type Programme } from './programme'
import { creerSauvegarde, FORMAT, lireSauvegarde } from './sauvegarde'
import { SPORT_VIDE } from './sport'
import { commencer, corriger, dureeSeance, finPrevue, lancerGuide, lireSeanceFaite, seriefinie, terminer, texteSeries, type SeanceFaite } from './seance'
import { cleSaut, etatSemaine, joursDe, joursPrevus, journee, lundi, mois, numeroJour, plusJours, poserCardio, poserSeance, proposerJours, recuperation, repartir, seanceCardio, texteJours } from './semaine'
import { trophees } from './trophees'

const cat = catalogue()
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
/** lundi 4 janvier 2027, 10 h, puis les jours suivants */
const jour = (n: number, h = 10) => new Date(2027, 0, 4 + n, h).getTime()
const ligne = (id: string, exercice: string) => ({ id, exercice, series: 3, min: 8, max: 12, repos: 90 })
const p0: Programme = { id: 'p', nom: 'P', base: '', plan: [], seances: [{ id: 's1', nom: 'Séance 1', exercices: [ligne('a', 'developpe')] }, { id: 's2', nom: 'Séance 2', exercices: [ligne('b', 'squat')] }] }
/** s1 lundi, s2 mercredi, rameur tous les jours, marche dimanche : la semaine demandée */
const p = poserCardio(poserCardio(poserSeance(poserSeance(p0, 's1', 0, true, jour(-7)), 's2', 2, true, jour(-7)), 'rameur-duree', 20, [0, 1, 2, 3, 4, 5, 6], jour(-7)), 'tapis-marche', 30, [6], jour(-7))
const faite = (seance: string, debut: number): SeanceFaite => ({ id: `f${debut}`, seance, nom: 'x', debut, fin: debut + 30 * 60_000, ressenti: null, exercices: [{ exercice: 'developpe', nom: 'x', unite: 'rep', series: [1, 2, 3].map((k) => ({ poids: 50, nombre: 10, le: debut + k * 9 * 60_000 })) }], prevu: { series: 3, jours: 2 } })
const cardio = (debut: number, min = 20, exercice = 'rameur-duree'): SeanceFaite => {
  const e = lancerGuide(commencer(seanceCardio(exercice, min, cat), cat, [], `c${debut}`, debut, { mode: 'guide', tempo: 3 }), debut)
  return terminer(seriefinie(e, [], finPrevue(e)!), finPrevue(e)! + 1000)!
}

describe('semaine type', () => {
  it('pose séances et cardio, et relit le tout', () => {
    expect(joursDe(p, { seance: 's1' })).toEqual([0])
    expect(joursDe(p, { cardio: 'rameur-duree' })).toHaveLength(7)
    expect(lireProgramme(structuredClone(p), cat)).toEqual(p)
    expect(poserSeance(p, 's1', 0, true, 1)).toBe(p)
    expect(joursDe(poserSeance(p, 's1', 0, false, 1), { seance: 's1' })).toEqual([])
    expect(enleverSeance(p, 's1').plan.some((c) => 'seance' in c && c.seance === 's1')).toBe(false)
    expect([texteJours([0, 2]), texteJours([0, 1, 2, 3, 4, 5, 6]), texteJours([])]).toEqual(['Lun, Mer', 'tous les jours', 'aucun jour'])
  })
  it('garde la date de pose quand la durée ou les jours changent', () => {
    const q = poserCardio(p, 'tapis-marche', 45, [5, 6], jour(0))
    expect(q.plan.filter((c) => 'cardio' in c && c.cardio === 'tapis-marche').map((c) => [c.jour, c.le])).toEqual([[5, jour(0)], [6, jour(-7)]])
  })
  it('lit un programme d’avant la semaine type sans rien perdre, et refuse un plan abîmé', () => {
    const { plan: _, ...ancien } = creerProgramme(profil, cat)
    expect(lireProgramme(ancien, cat)).toEqual({ ...ancien, plan: [] })
    expect(lireProgramme({ ...ancien, plan: [{ id: 'x', jour: 9, le: 1, seance: 'y' }] }, cat)).toBeNull()
    expect(lireProgramme({ ...ancien, plan: [{ id: 'x', jour: 1, le: 1, cardio: 'squat', minutes: 20 }] }, cat)).toBeNull()
    // une séance disparue enlève seulement sa case
    expect(lireProgramme({ ...ancien, plan: [{ id: 'x', jour: 1, le: 1, seance: 'y' }] }, cat)?.plan).toEqual([])
  })
  it('espace les séances proposées et laisse le cardio', () => {
    for (let n = 1; n <= 6; n++) expect([repartir(n).length, repartir(n).includes(6)]).toEqual([n, false])
    const q = proposerJours(p, 1)
    expect([joursDe(q, { seance: 's1' }), joursDe(q, { seance: 's2' }), joursDe(q, { cardio: 'rameur-duree' }).length]).toEqual([[0], [3], 7])
  })
})

describe('aujourd’hui et jour raté', () => {
  it('propose la séance puis le cardio du jour', () => {
    const j = journee(p, [], [], jour(0))
    expect(j.aFaire.map((c) => ('seance' in c ? c.seance : c.cardio))).toEqual(['s1', 'rameur-duree'])
    expect(j.manquee).toBeNull()
    expect(journee(p, [faite('s1', jour(0))], [], jour(0, 18)).aFaire).toHaveLength(1)
  })
  it('signale la séance manquée sans décaler la semaine, jamais le cardio', () => {
    const j = journee(p, [], [], jour(1))
    expect(j.manquee).toMatchObject({ seance: 's1' })
    expect(j.aFaire).toMatchObject([{ cardio: 'rameur-duree' }])
    // faite un autre jour, elle compte ; sautée, elle n'est plus proposée
    expect(journee(p, [faite('s1', jour(1))], [], jour(1, 18)).manquee).toBeNull()
    expect(journee(p, [], [cleSaut(j.manquee!, jour(1))], jour(1)).manquee).toBeNull()
    // la semaine suivante repart à neuf
    expect(etatSemaine(p, [], [cleSaut(j.manquee!, jour(1))], jour(7)).find((x) => x.c.id === j.manquee!.id)?.etat).toBe('aujourdhui')
  })
  it('ne reproche pas un jour d’avant la création du plan', () => {
    expect(journee(poserSeance(p0, 's1', 0, true, jour(2)), [], [], jour(2)).manquee).toBeNull()
  })
  it('annonce la suite un jour de repos, et ignore une séance vide', () => {
    const q = poserSeance(p0, 's1', 0, true, jour(-7))
    expect(journee(q, [faite('s1', jour(0))], [], jour(3))).toMatchObject({ aFaire: [], manquee: null, prochaine: { seance: 's1' } })
    const vide: Programme = { id: 'v', nom: 'V', base: '', plan: [], seances: [{ id: 'v', nom: 'Vide', exercices: [] }] }
    expect(journee(poserSeance(vide, 'v', 0, true, jour(-7)), [], [], jour(0))).toMatchObject({ aFaire: [], prochaine: null })
  })
  it('compte juste aux changements d’heure', () => {
    const t = new Date(2027, 2, 28, 12).getTime()
    expect([numeroJour(t), new Date(lundi(t)).getDate(), new Date(plusJours(t, 1)).getHours()]).toEqual([6, 22, 0])
  })
})

describe('récupération, mois et jours prévus', () => {
  it('signale deux jours de suite et une semaine sans repos', () => {
    expect(recuperation(poserSeance(p0, 's1', 0, true, 1), cat)).toEqual({ muscles: [], sansRepos: false })
    expect(recuperation(poserSeance(poserSeance(p0, 's1', 6, true, 1), 's1', 0, true, 1), cat).muscles).toContain('pectoraux')
    // un rameur tous les jours n'est pas une faute : seulement l'absence de repos est dite
    expect(recuperation(p, cat)).toEqual({ muscles: [], sansRepos: true })
  })
  it('montre le fait, et le prévu à partir d’aujourd’hui', () => {
    const l = mois(p, [faite('s1', jour(0))], [], 2027, 0, jour(1))
    expect([l.length % 7, numeroJour(l[0].t)]).toEqual([0, 0])
    const le = (n: number) => l.find((x) => x.t === plusJours(jour(0), n))!
    expect([le(0).faites.length, le(0).prevues.length, le(1).prevues.length, le(7).prevues.length]).toEqual([1, 0, 1, 2])
  })
  it('les jours prévus suivent la semaine', () => {
    expect(joursPrevus(p, profil)).toEqual({ jours: 2, cardioSeul: false })
    expect(joursPrevus(p0, profil)).toEqual({ jours: 3, cardioSeul: false })
    expect(joursPrevus({ ...p, seances: [], plan: p.plan.filter((c) => 'cardio' in c) }, profil)).toEqual({ jours: 7, cardioSeul: true })
  })
})

describe('cardio', () => {
  it('garde la durée entière, la distance, et se relit', () => {
    const f = cardio(jour(0), 45)
    expect(dureeSeance(f)).toBe(45 * 60_000)
    expect(texteSeries(f.exercices[0].series, 's')).toBe('45\u00a0min')
    const e = lancerGuide(commencer(seanceCardio('velo', 20, cat), cat, [], 'c', 1000, { mode: 'guide', tempo: 3 }), 1000)
    const g = terminer(corriger(seriefinie(e, [], finPrevue(e)!), { distance: 8500 }), finPrevue(e)! + 1)!
    expect(texteSeries(g.exercices[0].series, 's')).toBe('20\u00a0min, 8,5\u00a0km')
    expect(lireSeanceFaite(structuredClone(g))).toEqual(g)
    expect(lireSeanceFaite({ ...g, exercices: [{ ...g.exercices[0], series: [{ ...g.exercices[0].series[0], distance: -1 }] }] })).toBeNull()
  })
  it('a ses propres points, une fois par jour, à côté de la séance', () => {
    const h = [faite('s1', jour(0)), cardio(jour(0, 12)), cardio(jour(0, 15)), cardio(jour(1), 5)]
    const g = h.map((f) => gains(h).get(f.id)!)
    expect(g.map((x) => [x.total, x.refus])).toEqual([[13, ''], [5, ''], [0, 'cardios'], [0, 'cardio']])
  })
  it('ne remplace ni une séance de la semaine ni un trophée', () => {
    const h = [faite('s1', jour(0)), cardio(jour(1)), cardio(jour(2))]
    expect([...gains(h).values()].reduce((n, g) => n + g.semaine, 0)).toBe(0)
    expect(trophees(h, []).find((x) => x.id === 'seances-1')?.le).toBe(jour(0))
    expect(trophees([cardio(jour(0))], []).filter((x) => x.le)).toEqual([])
  })
  it('chaque machine de la maison ouvre au moins un exercice', () => {
    for (const m of ['rameur', 'velo', 'elliptique', 'marche', 'tapis', 'skierg', 'escalier'] as const)
      expect(EXERCICES.some((e) => e.cardio && !possible(e, { lieu: 'maison', materiel: [] }) && possible(e, { lieu: 'maison', materiel: [m] })), m).toBe(true)
    for (const m of ['presse', 'poulie'] as const) expect(EXERCICES.some((e) => e.maison?.some((l) => l.includes(m))), m).toBe(true)
  })
})

describe('sauvegarde', () => {
  const d = { profil, programme: p, autres: [], pesees: [], perso: [], historique: [cardio(jour(0))], boutique: { achats: [], haut: '', bas: '' }, buts: [], genes: [], sport: SPORT_VIDE }
  it('garde la semaine et le cardio, et relit une sauvegarde au format 5', () => {
    const boutique = lireDonnees({ profil, programme: null })!.boutique
    const s = JSON.parse(JSON.stringify(creerSauvegarde({ ...d, boutique })))
    expect(s.format).toBe(FORMAT)
    expect(lireSauvegarde(JSON.stringify(s))).toMatchObject({ sauvegarde: { programme: p, historique: d.historique } })
    delete s.programme.plan
    s.format = 5
    expect(lireSauvegarde(JSON.stringify(s))).toMatchObject({ sauvegarde: { programme: { ...p, plan: [] } } })
  })
})
