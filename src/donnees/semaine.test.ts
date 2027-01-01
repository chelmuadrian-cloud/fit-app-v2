import { describe, expect, it } from 'vitest'
import { lireDonnees } from './base'
import { gains } from './boutique'
import { catalogue, EXERCICES, possible } from './exercices'
import type { Profil } from './profil'
import { creerProgramme, enleverSeance, lireProgramme, type Programme } from './programme'
import { creerSauvegarde, FORMAT, lireSauvegarde } from './sauvegarde'
import { SPORT_VIDE } from './sport'
import { bilanPartiel, commencer, corriger, dureeSeance, finPrevue, lancerGuide, lireSeanceFaite, seriefinie, terminer, texteSeries, type SeanceFaite } from './seance'
import {
  affichageJour, cardiosDe, datesAVenir, DATES_MAX, dejaLe, deplacer, dernierJour, enDate, enlever, enleverCardio, etatSemaine, jourDe, joursDe, joursPrevus, journee, lireDates, lundi, mois, numeroJour, plein, plusJours, poserCardio, poserSeance, prevoir, prevuPret, prevusJour, prevusSemaine, prochaine,
  proposerJours, recuperation, repartir, reprendreSauts, sansJour, sauter, seanceCardio, semaineDe, texteJour, texteJours, texteMois, texteQuand, type Prevu,
} from './semaine'
import { trophees } from './trophees'

const cat = catalogue()
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
/** lundi 4 janvier 2027, 10 h, puis les jours suivants */
const jour = (n: number, h = 10) => new Date(2027, 0, 4 + n, h).getTime()
const ligne = (id: string, exercice: string) => ({ id, exercice, series: 3, min: 8, max: 12, repos: 90 })
const p0: Programme = { id: 'p', nom: 'P', base: '', plan: [], seances: [{ id: 's1', nom: 'Séance 1', exercices: [ligne('a', 'developpe')] }, { id: 's2', nom: 'Séance 2', exercices: [ligne('b', 'squat')] }] }
it.each(['2027-01-08', '2026-12-25', '2027-03-26', '2027-10-29'])('SPORT-04 — avance une récurrence au %s sans perdre les exceptions ultérieures', (date) => {
  const debut = jourDe(date), suivant = plusJours(debut, 7), maintenant = plusJours(debut, -1)
  const quoi = { seance: 's1' }
  const p = prevoir(p0, quoi, suivant, true, maintenant)
  const exception = { c: p.plan[0].id, semaine: enDate(lundi(plusJours(debut, 14))), vers: enDate(plusJours(debut, 15)) }
  const avance = prevoir({ ...p, exceptions: [exception] }, quoi, debut, true, maintenant)
  expect(avance.plan).toHaveLength(1)
  expect(avance.exceptions).toEqual([exception])
  expect([debut, suivant, plusJours(debut, 14), plusJours(debut, 15)].map((t) => prevusJour(avance, t).length)).toEqual([1, 1, 0, 1])
  expect(prevusJour(p, debut)).toHaveLength(0)
})

it('conserve une première date ponctuelle quand la séance est vidée puis complétée', () => {
  const q = prevoir(p0, { seance: 's1' }, jour(5), false, jour(0))
  const vide = { ...q, seances: [{ ...q.seances[0], exercices: [] }] }
  const date = prevusJour(vide, jour(5))[0]
  expect(date.une).toBe(true)
  expect(prevuPret(vide, date)).toBe(false)
  expect(journee(vide, [], jour(5)).aFaire).toEqual([])
  expect(journee({ ...vide, seances: p0.seances }, [], jour(5)).aFaire).toEqual([date])
  expect(prevusJour(q, jour(12))).toEqual([])
})

it('la durée commune du vélo change partout, le départ ponctuel ne touche pas au plan', () => {
  const jours = [0, 1, 2, 3, 4, 5, 6]
  const une = prevoir(p0, { cardio: 'velo', minutes: 20 }, jour(9), false, jour(0))
  const q = poserCardio(une, 'velo', 25, jours, jour(0))
  expect(q.plan.map((c) => 'cardio' in c && c.minutes)).toEqual(Array(7).fill(25))
  expect(q.dates?.[0]).toMatchObject({ minutes: 25 })
  expect(seanceCardio('velo', 15, cat).exercices[0].min).toBe(900)
  expect(cardiosDe(q, jour(0))[0].minutes).toBe(25)
})

/** s1 lundi, s2 mercredi, rameur tous les jours, marche dimanche : la semaine demandée */
const p = poserCardio(poserCardio(poserSeance(poserSeance(p0, 's1', 0, true, jour(-7)), 's2', 2, true, jour(-7)), 'rameur-duree', 20, [0, 1, 2, 3, 4, 5, 6], jour(-7)), 'tapis-marche', 30, [6], jour(-7))
const faite = (seance: string, debut: number): SeanceFaite => ({ id: `f${debut}`, seance, nom: 'x', debut, fin: debut + 30 * 60_000, ressenti: null, exercices: [{ exercice: 'developpe', nom: 'x', unite: 'rep', series: [1, 2, 3].map((k) => ({ poids: 50, nombre: 10, le: debut + k * 9 * 60_000 })) }], prevu: { series: 3, jours: 2 } })

it('une séance partielle reste cochée avec son vrai total, sans déduire une cible inconnue', () => {
  const f = faite('s1', jour(0))
  f.exercices[0].series.pop()
  f.prevu = { series: 10, jours: 2 }
  expect(etatSemaine(p, [f], jour(0)).find((x) => x.f === f)?.etat).toBe('fait')
  expect(bilanPartiel(f)).toBe('2 séries sur 10')
  expect(bilanPartiel({ ...f, prevu: undefined })).toBeNull()
  expect(bilanPartiel(faite('s1', jour(0)))).toBeNull()
})
const cardio = (debut: number, min = 20, exercice = 'rameur-duree'): SeanceFaite => {
  const e = lancerGuide(commencer(seanceCardio(exercice, min, cat), cat, [], `c${debut}`, debut, { mode: 'guide', tempo: 3 }), debut)
  return terminer(seriefinie(e, [], finPrevue(e)!), finPrevue(e)! + 1000)!
}

it('montre le jour réel sans compter deux fois une séance décalée', () => {
  const h = [faite('s1', jour(1)), faite('s1', jour(1, 15))]
  const { etats } = semaineDe(poserSeance(p0, 's1', 0, true, jour(-1)), h, jour(1))
  expect(affichageJour(etats, h, jour(0, 0))).toMatchObject({ faites: [], decalees: [etats[0]], reste: [] })
  expect(affichageJour(etats, h, jour(1, 0))).toEqual({ faites: h, decalees: [], reste: [] })
})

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
  it('dit la prochaine chose prévue : ni celle d’aujourd’hui, ni une déjà faite, même dans plusieurs semaines', () => {
    const q = poserSeance(poserSeance(p0, 's1', 0, true, jour(-7)), 's2', 2, true, jour(-7)), dit = (x: Prevu | null) => x && [enDate(x.t), 'seance' in x && x.seance]
    expect(dit(prochaine(q, [], jour(0)))).toEqual(['2027-01-06', 's2'])
    expect(dit(prochaine(q, [], jour(2)))).toEqual(['2027-01-11', 's1'])
    // faite en avance lundi : mercredi est déjà réglé
    expect(dit(prochaine(q, [faite('s2', jour(0))], jour(0)))).toEqual(['2027-01-11', 's1'])
    // sautée : la suivante
    const saut = sauter(q, prevusJour(q, jour(2))[0], jour(0))
    expect(dit(prochaine(saut, [], jour(0)))).toEqual(['2027-01-11', 's1'])
    expect(dit(prochaine(prevoir(p0, { seance: 's2' }, jour(40), false, jour(0)), [], jour(0)))).toEqual([enDate(jour(40)), 's2'])
    expect(prochaine(p0, [], jour(0))).toBeNull()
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
    const j = journee(p, [], jour(0))
    expect(j.aFaire.map((c) => ('seance' in c ? c.seance : c.cardio))).toEqual(['s1', 'rameur-duree'])
    expect(j.manquee).toBeNull()
    expect(journee(p, [faite('s1', jour(0))], jour(0, 18)).aFaire).toHaveLength(1)
  })
  it('signale la séance manquée sans décaler la semaine, jamais le cardio', () => {
    const j = journee(p, [], jour(1))
    expect(j.manquee).toMatchObject({ seance: 's1' })
    expect(j.aFaire).toMatchObject([{ cardio: 'rameur-duree' }])
    // faite un autre jour, elle compte ; sautée, elle n'est plus proposée
    expect(journee(p, [faite('s1', jour(1))], jour(1, 18)).manquee).toBeNull()
    const q = sauter(p, j.manquee!, jour(1))
    expect(journee(q, [], jour(1)).manquee).toBeNull()
    // la semaine suivante repart à neuf
    expect(etatSemaine(q, [], jour(7)).find((x) => x.c.c === j.manquee!.c)?.etat).toBe('aujourdhui')
  })
  it('ne reproche pas un jour d’avant la création du plan', () => {
    expect(journee(poserSeance(p0, 's1', 0, true, jour(2)), [], jour(2)).manquee).toBeNull()
  })
  it('ne propose rien un jour de repos, et ignore une séance vide', () => {
    const q = poserSeance(p0, 's1', 0, true, jour(-7))
    expect(journee(q, [faite('s1', jour(0))], jour(3))).toEqual({ aFaire: [], dejaFait: false, manquee: null })
    const vide: Programme = { id: 'v', nom: 'V', base: '', plan: [], seances: [{ id: 'v', nom: 'Vide', exercices: [] }] }
    expect(journee(poserSeance(vide, 'v', 0, true, jour(-7)), [], jour(0))).toMatchObject({ aFaire: [] })
  })
  it('compte juste aux changements d’heure', () => {
    const t = new Date(2027, 2, 28, 12).getTime()
    expect([numeroJour(t), new Date(lundi(t)).getDate(), new Date(plusJours(t, 1)).getHours()]).toEqual([6, 22, 0])
  })
})

describe('récupération, mois et jours prévus', () => {
  it('signale deux jours de suite et une semaine sans repos', () => {
    expect(recuperation(poserSeance(p0, 's1', 0, true, 1), cat, jour(0))).toEqual({ muscles: [], sansRepos: false })
    expect(recuperation(poserSeance(poserSeance(p0, 's1', 6, true, 1), 's1', 0, true, 1), cat, jour(0)).muscles).toContain('pectoraux')
    // un rameur tous les jours n'est pas une faute : seulement l'absence de repos est dite
    expect(recuperation(p, cat, jour(0))).toEqual({ muscles: [], sansRepos: true })
  })
  it('montre le fait, et le prévu à partir d’aujourd’hui', () => {
    const l = mois(p, [faite('s1', jour(0))], 2027, 0, jour(1))
    expect([l.length % 7, numeroJour(l[0].t)]).toEqual([0, 0])
    const le = (n: number) => l.find((x) => x.t === plusJours(jour(0), n))!
    expect([le(0).faites.length, le(0).prevues.length, le(1).prevues.length, le(7).prevues.length]).toEqual([1, 0, 1, 2])
  })
  it('les jours prévus suivent la semaine', () => {
    expect(joursPrevus(p, profil, jour(0))).toEqual({ jours: 2, cardioSeul: false })
    expect(joursPrevus(p0, profil, jour(0))).toEqual({ jours: 3, cardioSeul: false })
    expect(joursPrevus({ ...p, seances: [], plan: p.plan.filter((c) => 'cardio' in c) }, profil, jour(0))).toEqual({ jours: 7, cardioSeul: true })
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

describe('le planning à la date', () => {
  const S1 = { seance: 's1' }, S2 = { seance: 's2' }
  const le = (q: Programme, n: number) => prevusJour(q, jour(n)).filter((x) => 'seance' in x).map((x) => ('seance' in x ? x.seance : ''))
  const un = (q: Programme, n: number, quoi = 's1'): Prevu => prevusJour(q, jour(n)).find((x) => 'seance' in x && x.seance === quoi)!
  /** s1 chaque lundi */
  const chaque = poserSeance(p0, 's1', 0, true, jour(-7))

  it('une fois, ou chaque semaine à partir de ce jour', () => {
    const a = prevoir(p0, S1, jour(9), false, jour(0))
    expect([le(a, 9), le(a, 16), le(a, 2)]).toEqual([['s1'], [], []])
    const b = prevoir(p0, S1, jour(9), true, jour(0))
    expect([le(b, 2), le(b, 9), le(b, 16), le(b, 9 + 7 * 50)]).toEqual([[], ['s1'], ['s1'], ['s1']])
    // relu tel quel
    expect(lireProgramme(structuredClone(a), cat)).toEqual(a)
    expect(a.dates).toEqual([{ id: a.dates![0].id, date: '2027-01-13', le: jour(0), seance: 's1' }])
  })
  it('les semaines déjà posées continuent à l’identique, sans rien écrire', () => {
    for (let s = -1; s < 53; s++) expect(prevusSemaine(p, jour(7 * s)).filter((x) => 'seance' in x).map((x) => [numeroJour(x.t), 'seance' in x && x.seance])).toEqual([[0, 's1'], [2, 's2']])
    // mais elles n'existaient pas avant d'être posées
    expect(prevusSemaine(p, jour(-14))).toEqual([])
    expect(lireProgramme(structuredClone(p), cat)).toEqual(p)
  })
  it('la même séance plusieurs fois, mais une seule fois par jour', () => {
    const a = prevoir(prevoir(prevoir(p0, S1, jour(1), false, jour(0)), S1, jour(3), false, jour(0)), S1, jour(1), false, jour(0))
    expect(a.dates).toHaveLength(2)
    expect(prevoir(chaque, S1, jour(7), false, jour(0))).toBe(chaque)
    // « chaque semaine » remplace les dates du même jour, pas les autres
    const b = prevoir(a, S1, jour(1), true, jour(0))
    expect(b).toBe(a)
    const c = prevoir(prevoir(p0, S1, jour(15), false, jour(0)), S1, jour(8), true, jour(0))
    expect([c.dates, le(c, 15)]).toEqual([undefined, ['s1']])
    // posée deux fois par deux téléphones, elle ne se voit qu'une fois
    expect(le({ ...chaque, dates: [{ id: 'x', date: '2027-01-04', le: 1, seance: 's1' }] }, 0)).toEqual(['s1'])
  })
  it('déplace un seul jour, même dans une autre semaine, puis le remet', () => {
    const a = deplacer(chaque, un(chaque, 7), jour(9), false, jour(0))
    expect([le(a, 7), le(a, 9), le(a, 14)]).toEqual([[], ['s1'], ['s1']])
    const b = deplacer(a, un(a, 9), jour(15), false, jour(0))
    expect([le(b, 7), le(b, 9), le(b, 14), le(b, 15)]).toEqual([[], [], ['s1'], ['s1']])
    expect(b.exceptions).toHaveLength(1)
    const c = deplacer(b, un(b, 15), jour(7), false, jour(0))
    expect(c).toEqual(chaque)
    // pas deux fois le même jour
    expect(deplacer(chaque, un(chaque, 7), jour(14), false, jour(0))).toBe(chaque)
    const d = prevoir(p0, S1, jour(2), false, jour(0)), e = deplacer(d, un(d, 2), jour(30), false, jour(0))
    expect([le(e, 2), le(e, 30), e.dates!.length]).toEqual([[], ['s1'], 1])
  })
  it('déplace toutes les semaines, sans rien reprocher des jours passés', () => {
    const a = deplacer(chaque, un(chaque, 0), jour(3), true, jour(0))
    expect([le(a, 0), le(a, 3), le(a, 10), a.exceptions]).toEqual([[], ['s1'], ['s1'], undefined])
    // mercredi, déplacée au mardi : hier n'est pas « pas fait »
    const b = deplacer(chaque, un(chaque, 7), jour(8), true, jour(2))
    expect(etatSemaine(b, [], jour(2)).map((x) => x.etat)).toEqual(['passe'])
    // déjà faite lundi, elle compte aussi pour son nouveau jour
    expect(etatSemaine(a, [faite('s1', jour(0))], jour(0, 20)).map((x) => x.etat)).toEqual(['fait'])
  })
  it('enlève un seul jour, ou toutes les semaines', () => {
    const a = enlever(chaque, un(chaque, 7), false, jour(0))
    expect([le(a, 0), le(a, 7), le(a, 14)]).toEqual([['s1'], [], ['s1']])
    // on peut l'y remettre
    expect(le(prevoir(a, S1, jour(7), true, jour(0)), 7)).toEqual(['s1'])
    expect(prevoir(a, S1, jour(7), true, jour(0))).toEqual(chaque)
    const b = enlever(a, un(a, 14), true, jour(0))
    expect(b).toEqual(p0)
    const c = prevoir(p0, S1, jour(2), false, jour(0))
    expect(enlever(c, un(c, 2), false, jour(0))).toEqual(p0)
  })
  it('sautée : elle se voit, elle ne se propose plus, et peut encore être déplacée', () => {
    const c = prevoir(p0, S1, jour(1), false, jour(0))
    for (const [q, n] of [[chaque, 0], [c, 1], [deplacer(chaque, un(chaque, 0), jour(1), false, jour(0)), 1]] as const) {
      const s = sauter(q, un(q, n), jour(2))
      expect(etatSemaine(s, [], jour(2)).map((x) => [x.etat, numeroJour(x.c.t)])).toEqual([['saute', n]])
      expect(journee(s, [], jour(2)).manquee).toBeNull()
      expect(etatSemaine(deplacer(s, un(s, n), jour(4), false, jour(2)), [], jour(2)).map((x) => [x.etat, numeroJour(x.c.t)])).toEqual([['prevu', 4]])
      expect(lireProgramme(structuredClone(s), cat)).toEqual(s)
    }
  })
  it('une séance faite un autre jour de la semaine compte ; prévue une fois, elle ne se coche qu’une fois', () => {
    const q = prevoir(prevoir(p0, S1, jour(1), false, jour(0)), S1, jour(3), false, jour(0))
    const h = [faite('s1', jour(2))]
    expect(etatSemaine(q, h, jour(4)).map((x) => [x.etat, x.f?.debut])).toEqual([['fait', jour(2)], ['manque', undefined]])
    expect(etatSemaine(q, h, jour(9), jour(9))).toEqual([])
    // faite sans être prévue, elle se voit quand même
    expect(semaineDe(q, [...h, faite('s2', jour(4))], jour(5)).enPlus.map((f) => f.seance)).toEqual(['s2'])
    // la semaine d'avant garde ce qui n'a pas été fait, sans le proposer aujourd'hui
    expect(etatSemaine(q, h, jour(8), jour(1)).map((x) => x.etat)).toEqual(['fait', 'manque'])
    expect(journee(q, h, jour(8)).manquee).toBeNull()
  })
  it('semaine tenue : les jours prévus cette semaine-là, sinon la réponse du profil', () => {
    const q = prevoir(prevoir(chaque, S2, jour(2), false, jour(0)), S2, jour(9), false, jour(0)), n = (x: Programme, j: number) => joursPrevus(x, profil, jour(j)).jours
    expect([n(q, 0), n(q, 7), n(q, 14), n(p0, 0)]).toEqual([2, 2, 1, 3])
    expect(n(enlever(q, un(q, 14), false, jour(0)), 14)).toBe(3)
    // déplacée dans la semaine d'après, elle compte là-bas ; sautée, elle compte toujours
    const d = deplacer(q, un(q, 0), jour(8), false, jour(0))
    expect([n(d, 0), n(d, 7)]).toEqual([1, 3])
    expect(n(sauter(q, un(q, 0), jour(1)), 1)).toBe(2)
  })
  it('les points et les trophées déjà gagnés ne baissent jamais', () => {
    // chaque séance garde le nombre de jours prévus quand elle a été faite : le planning d'après n'y change rien
    const h = [faite('s1', jour(0)), faite('s2', jour(2))], avant = [...gains(h).values()].map((g) => g.total)
    expect([...gains(h).values()].some((g) => g.semaine > 0)).toBe(true)
    expect([...gains(structuredClone(h)).values()].map((g) => g.total)).toEqual(avant)
    expect(h.every((f) => f.prevu?.jours === 2)).toBe(true)
  })
  it('enlever une séance enlève ses jours et ses dates, pas les autres', () => {
    const q = deplacer(prevoir(prevoir(chaque, S1, jour(9), false, jour(0)), S2, jour(9), false, jour(0)), un(chaque, 7), jour(8), false, jour(0))
    expect(enleverSeance(q, 's1')).toEqual({ ...p0, seances: [p0.seances[1]], dates: [q.dates![1]] })
    expect(enleverSeance(q, 's2').dates).toEqual([q.dates![0]])
  })
  it('un cardio : une seule durée, chaque semaine ou une fois', () => {
    const q = prevoir(poserCardio(p0, 'velo-duree', 20, [1], jour(0)), { cardio: 'rameur-duree', minutes: 30 }, jour(9), false, jour(0))
    expect(cardiosDe(q, jour(0))).toEqual([{ cardio: 'velo-duree', minutes: 20 }, { cardio: 'rameur-duree', minutes: 30 }])
    expect(poserCardio(q, 'rameur-duree', 45, [], jour(0)).dates![0]).toMatchObject({ minutes: 45 })
    expect(enleverCardio(q, 'rameur-duree', jour(0))).toEqual({ ...q, dates: undefined, ...(delete (q as Partial<Programme>).dates, {}) })
    expect(sansJour(p0, jour(0))).toBe(true)
  })
  it('un jour du calendrier, pas une heure : changement d’heure, 31 décembre et voyage', () => {
    const zone = process.env.TZ
    try {
      for (const tz of ['Europe/Zurich', 'America/New_York', 'Pacific/Auckland', 'Asia/Tokyo']) {
        process.env.TZ = tz
        const t = new Date(2026, 11, 28, 22).getTime()
        let q = p0
        for (const d of ['2026-12-31', '2027-01-01', '2027-03-28', '2027-10-31', '2027-03-14']) q = prevoir(q, S1, jourDe(d), false, t)
        expect(q.dates!.map((x) => x.date), tz).toEqual(['2026-12-31', '2027-01-01', '2027-03-28', '2027-10-31', '2027-03-14'])
        // une semaine à cheval sur deux années, sept jours chacune, sans trou ni doublon
        expect(prevusSemaine(q, t).map((x) => enDate(x.t)), tz).toEqual(['2026-12-31', '2027-01-01'])
        const vus = new Set(Array.from({ length: 60 }, (_, k) => plusJours(lundi(t), 7 * k)).flatMap((l) => prevusSemaine(q, l).map((x) => enDate(x.t))))
        expect([...vus].sort(), tz).toEqual(['2026-12-31', '2027-01-01', '2027-03-14', '2027-03-28', '2027-10-31'])
        // prévue ici, lue ailleurs : le même jour
        process.env.TZ = 'America/Los_Angeles'
        expect(prevusJour(q, new Date(2026, 11, 31, 9).getTime()), tz).toHaveLength(1)
        expect(enDate(jourDe('2027-03-28'))).toBe('2027-03-28')
      }
    } finally {
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    }
  })
  it('un an d’avance, et une fiche qui reste petite', () => {
    let q = p0
    for (let k = 0; k <= 420; k++) q = prevoir(q, k % 2 ? S1 : S2, jour(k), false, jour(0))
    expect([q.dates!.length, plein(q, jour(0))]).toEqual([DATES_MAX, true])
    expect(JSON.stringify(q.dates).length).toBeLessThan(30_000)
    expect(enDate(dernierJour(jour(0)))).toBe('2028-01-04')
    // les vieilles dates s'en vont toutes seules, au bout de huit semaines
    expect(prevoir(q, S1, jour(200), false, jour(150)).dates!.every((d) => jourDe(d.date) >= jour(150 - 57))).toBe(true)
  })
  it('une date abîmée est laissée de côté, sans perdre le programme', () => {
    const bon = { id: 'x', date: '2027-01-06', le: 1, seance: 's1' }
    const lu = lireProgramme({ ...p0, dates: [bon, { ...bon, date: '2027-02-31' }, { ...bon, seance: 'perdue' }, { ...bon, id: 'é' }, null, { ...bon, seance: undefined, cardio: 'squat', minutes: 20 }], exceptions: [{ c: 'perdue', semaine: '2027-01-04' }, 5] }, cat)
    expect(lu).toEqual({ ...p0, dates: [bon] })
    expect(lireDates('x', [], cat)).toEqual([])
  })
  it('reprend les séances sautées d’avant la version 2.29, une seule fois', () => {
    const c = chaque.plan[0], q = reprendreSauts(chaque, [`${c.id}|${lundi(jour(0))}`, 'perdue|5', 'abime'])
    expect(etatSemaine(q, [], jour(1)).map((x) => x.etat)).toEqual(['saute'])
    expect(reprendreSauts(q, [`${c.id}|${lundi(jour(0))}`])).toBe(q)
    expect(reprendreSauts(chaque, [])).toBe(chaque)
  })
  it('dit quand', () => {
    const q = prevoir(prevoir(chaque, S1, jour(9), false, jour(0)), S1, jour(12), false, jour(0))
    expect([texteQuand(q, S1, jour(0)), texteQuand(q, S2, jour(0)), datesAVenir(q, S1, jour(10)).length, dejaLe(q, S1, jour(9))]).toEqual(['Lun, mer 13 janv. +1', '', 1, true])
    expect([texteMois(jour(0)), texteMois(jour(-7)), texteMois(jour(23)), texteJour(jour(2), jour(-30)), texteJour(jour(2), jour(-300))]).toEqual(['Janvier 2027', 'Déc. 2026 – janv. 2027', 'Janvier 2027', 'mercredi 6 janvier', 'mercredi 6 janvier 2027'])
  })
})
