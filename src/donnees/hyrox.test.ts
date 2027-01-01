import { describe, expect, it } from 'vitest'
import { conseiller } from './coach'
import { geneDe } from './genes'
import { catalogue, EXERCICES, possible } from './exercices'
import {
  ATELIERS, changerCourse, chargeOfficielle, creerHyrox, dateProposee, enDate, joursAvant, lireDate, palierPropose, passerPalier, prochaineCourse, REUSSITES, texteCharge, versionMaison,
} from './hyrox'
import { DUREES, JOURS, MATERIEL, NIVEAUX, type Profil } from './profil'
import { VIDE } from './base'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { changerSeance, creerProgramme, dupliquer, lireProgramme, minutes, texteLigne } from './programme'
import { commencer, seriefinie, type SeanceFaite } from './seance'
import { plusJours, recuperation } from './semaine'

const cat = catalogue()
const T = new Date(2026, 11, 28, 10).getTime()
const profil: Profil = { objectif: 'hyrox', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 4, duree: 60, personnage: 'homme', cibles: [] }
const r = { nom: 'Hyrox', qui: 'hommes' as const, division: 'open' as const, date: null, jours: 4 as const }
const prog = creerHyrox(r, profil, cat, T)
const seance = (p: typeof prog, nom: string) => p.seances.find((s) => s.nom === nom)!

it('respecte les zones à éviter dans les ateliers, les enchaînements et la course d’entraînement', () => {
  const genes = [{ zone: 'genou', cote: 'd', evite: true, le: T } as const]
  for (const lieu of ['maison', 'salle'] as const) {
    const q = creerHyrox(r, { ...profil, lieu }, cat, T, genes)
    expect(lireProgramme(q, cat)).not.toBeNull()
    expect(q.plan.some((c) => 'cardio' in c)).toBe(false)
    for (const s of q.seances) for (const l of s.exercices) expect(geneDe(cat.get(l.exercice)!, genes)?.evite).not.toBe(true)
    expect(seance(q, 'Ateliers').exercices.length).toBeLessThan(ATELIERS.length)
    expect(seance(q, 'Course et ateliers').exercices.every((l) => l.repos > 0)).toBe(true)
    expect(seance(passerPalier(q, 2, cat, T), 'Course et ateliers').exercices.every((l) => l.repos > 0)).toBe(true)
  }
  expect(seance(prog, 'Ateliers').exercices).toHaveLength(8)
})
const normal = (x: string) => x.replaceAll('\u00a0', ' ')

describe('ateliers officiels', () => {
  it('garde l’ordre, les distances et les charges de la course', () => {
    expect(ATELIERS.map((a) => [a.id, a.total])).toEqual([['skierg', 1000], ['sled-push', 50], ['sled-pull', 50], ['burpee-saut', 80], ['rameur', 1000], ['farmers', 200], ['fentes-sac', 100], ['wall-balls', 100]])
    const charges = (qui: 'femmes' | 'hommes', division: 'open' | 'pro') => ATELIERS.flatMap((a) => chargeOfficielle(a, { qui, division }) ?? [])
    expect(charges('femmes', 'open')).toEqual([102, 78, 16, 10, 4])
    expect(charges('femmes', 'pro')).toEqual([152, 103, 24, 20, 6])
    expect(charges('hommes', 'open')).toEqual([152, 103, 24, 20, 6])
    expect(charges('hommes', 'pro')).toEqual([202, 153, 32, 30, 9])
    expect(normal(texteCharge(ATELIERS[5], r))).toBe('2 × 24 kg')
    // le dernier palier est la distance officielle, d'un trait
    for (const a of ATELIERS) expect(a.paliers.at(-1)).toEqual([1, a.total])
  })
})

describe('programme Hyrox', () => {
  it('pose la semaine : force, course, ateliers, course et ateliers', () => {
    expect(prog.seances.map((s) => s.nom)).toEqual(['Force', 'Ateliers', 'Course et ateliers'])
    expect(prog.plan.map((c) => c.jour).sort()).toEqual([0, 1, 3, 5])
    expect(seance(prog, 'Ateliers').exercices.map((l) => l.exercice)).toEqual(ATELIERS.map((a) => a.id))
    expect(seance(prog, 'Course et ateliers').exercices.map((l) => l.exercice)).toEqual(['course', 'sled-push', 'course', 'burpee-saut', 'course', 'fentes-sac', 'course', 'wall-balls'])
    expect(normal(texteLigne(seance(prog, 'Ateliers').exercices[1], cat.get('sled-push')!))).toBe('25 m à 152 kg, repos 1 min 30')
  })

  it('reste possible, lisible, dans le temps et sans mêmes muscles deux jours de suite, pour tous les profils', () => {
    const tout = Object.keys(MATERIEL) as Profil['materiel']
    const materiels: Profil['materiel'][] = [[], ['halteres'], ['elastiques'], ['kettlebell'], ['barre', 'banc'], ['halteres', 'banc', 'rameur', 'marche'], tout]
    for (const jours of JOURS) for (const niveau of Object.keys(NIVEAUX) as Profil['niveau'][]) for (const duree of DUREES)
      for (const m of [null, ...materiels]) {
        const p: Profil = { ...profil, niveau, duree, lieu: m ? 'maison' : 'salle', materiel: m ?? [] }
        const x = creerHyrox({ ...r, jours }, p, cat, T)
        expect(lireProgramme(JSON.parse(JSON.stringify(x)), cat)).toEqual(x)
        expect(new Set(x.plan.map((c) => c.jour)).size).toBe(jours)
        expect(recuperation(x, cat, T)).toEqual({ muscles: [], sansRepos: false })
        for (const s of x.seances) for (const l of s.exercices) expect(possible(cat.get(l.exercice)!, p)).toBe(true)
        expect(new Set(seance(x, 'Ateliers').exercices.map((l) => l.exercice)).size).toBeGreaterThanOrEqual(6)
        for (let k = 1; k <= 4; k++) for (const nom of ['Ateliers', 'Course et ateliers']) {
          const n = minutes(seance(passerPalier(x, k, cat, T), nom), cat)
          expect(n).toBeGreaterThanOrEqual(30)
          expect(n).toBeLessThanOrEqual(70)
        }
      }
  })

  it('remplace ce qui manque à la maison, et le dit', () => {
    const p: Profil = { ...profil, lieu: 'maison', materiel: ['halteres', 'rameur'] }
    const l = seance(creerHyrox(r, p, cat, T), 'Ateliers').exercices
    expect(l.find((x) => x.exercice === 'rameur')).toBeTruthy()
    expect(l.find((x) => x.exercice === 'farmers')!.kg).toBe(24)
    expect(l.some((x) => x.exercice === 'sled-push')).toBe(false)
    expect([versionMaison(p, cat), versionMaison(profil, cat)]).toEqual([true, false])
    for (const a of ATELIERS) for (const id of a.sinon) expect(EXERCICES.some((e) => e.id === id)).toBe(true)
  })

  it('conserve la charge officielle ou le choix explicite et la distance du palier après une séance allégée', () => {
    const s = seance(prog, 'Ateliers')
    expect(commencer(s, cat, [], 'x', T).poids).toBeNull()
    const push = { ...s, exercices: [s.exercices[1]] }
    expect(commencer(push, cat, [], 'x', T).poids).toBe(152)
    const faite: SeanceFaite = { id: 'a', seance: s.id, nom: 'Ateliers', debut: T, fin: T + 1, ressenti: null, exercices: [{ exercice: 'sled-push', nom: 'Sled push', unite: 'm', series: [{ poids: 120, nombre: 25, le: T }] }] }
    const e = commencer({ ...push, exercices: [{ ...push.exercices[0], min: 50, max: 50 }] }, cat, [faite], 'x', T)
    expect([e.poids, e.nombre]).toEqual([152, 50])
    const adapte = { ...push, exercices: [{ ...push.exercices[0], poids: { kg: 90, le: T - 1 } }] }
    expect(commencer(adapte, cat, [faite], 'x', T + 1).poids).toBe(90)
    expect(conseiller(s.exercices[7], cat.get('wall-balls')!, [faite], T)).toBeNull()
    // enchaîné : aucun repos entre la course et l'atelier
    const c = commencer(seance(prog, 'Course et ateliers'), cat, [], 'x', T)
    expect(seriefinie(c, [], T + 1000)).toMatchObject({ phase: 'serie', i: 1 })
  })

  it('une copie garde ses propres séances, et changer de catégorie change les charges', () => {
    const c = dupliquer(prog, 'Copie', T)
    expect(c.seances.map((s) => s.id)).toContain(c.hyrox!.ateliers)
    expect(c.hyrox!.ateliers).not.toBe(prog.hyrox!.ateliers)
    const x = changerCourse(prog, { qui: 'femmes', division: 'pro', date: '2027-03-20' }, T + 5)
    expect(seance(x, 'Ateliers').exercices.map((l) => l.kg)).toEqual([undefined, 152, 103, undefined, undefined, 24, 20, 6])
    expect([x.hyrox!.date, x.hyrox!.depuis]).toEqual(['2027-03-20', T + 5])
    expect(changerCourse(x, { qui: 'femmes', division: 'open', date: '2027-03-20' }, T + 9).hyrox!.depuis).toBe(T + 5)
  })

  it('passe par la sauvegarde, et une sauvegarde d’avant se relit', () => {
    const d = { ...VIDE, profil, programme: prog }
    const lue = lireSauvegarde(JSON.stringify(creerSauvegarde(d)))
    expect('sauvegarde' in lue && lue.sauvegarde.programme).toEqual(prog)
    const ancien = creerProgramme({ ...profil, objectif: 'muscle' }, cat, T)
    const vieille = lireSauvegarde(JSON.stringify({ ...creerSauvegarde({ ...d, programme: ancien }), format: 7 }))
    expect('sauvegarde' in vieille && vieille.sauvegarde.programme).toEqual(ancien)
  })

  it('refuse un programme abîmé', () => {
    for (const h of [{ date: '2027-02-31' }, { palier: 5 }, { qui: 'x' }, { ateliers: 3 }]) expect(lireProgramme({ ...prog, hyrox: { ...prog.hyrox, ...h } }, cat)).toBeNull()
    expect(lireProgramme({ ...prog, seances: [{ id: 'a', nom: 'A', exercices: [{ ...prog.seances[1].exercices[0], kg: -2 }] }], plan: [] }, cat)).toBeNull()
  })
})

describe('date de la course', () => {
  it('compte les jours, heure d’été comprise', () => {
    expect(joursAvant('2026-12-28', T)).toBe(0)
    expect(joursAvant('2027-03-29', T)).toBe(91)
    expect(joursAvant('2026-12-27', T)).toBe(-1)
    expect([lireDate('2027-02-28'), lireDate('2027-02-30'), lireDate('demain'), lireDate(null)]).toEqual(['2027-02-28', null, null, null])
    expect(new Date(`${dateProposee(T)}T12:00`).getDay()).toBe(6)
    expect(joursAvant(dateProposee(T), T)).toBeGreaterThan(80)
  })
  it('trouve la course la plus proche parmi les programmes', () => {
    const avec = (id: string, date: string | null) => ({ ...prog, id, hyrox: { ...prog.hyrox!, date } })
    expect(prochaineCourse([avec('a', null), avec('b', '2027-05-01'), avec('c', '2027-02-01'), avec('d', '2026-01-01')], T)).toMatchObject({ programme: { id: 'c' }, jours: 35 })
    expect(prochaineCourse([avec('a', null)], T)).toBeNull()
  })
})

describe('paliers', () => {
  it('SPORT-02 — distingue le remplaçant automatique des pompes ajoutées, même après copie et relecture', () => {
    const maison = creerHyrox(r, { ...profil, lieu: 'maison' }, cat, T)
    const pompes = { id: 'moi', exercice: 'pompes', series: 4, min: 6, max: 6, repos: 120 }
    const identique = { id: 'manuel', exercice: 'pompes', series: 2, min: 12, max: 12, repos: 90 }
    const perso = changerSeance(maison, maison.hyrox!.ateliers, (s) => ({ ...s, exercices: [...s.exercices, pompes, identique] }))
    for (const p of [perso, dupliquer(perso, 'Copie', T)]) {
      const relu = lireProgramme(JSON.parse(JSON.stringify(p)), cat)!
      const suite = passerPalier(relu, 2, cat, T + 1)
      const lignes = seance(lireProgramme(suite, cat)!, 'Ateliers').exercices.filter((l) => l.exercice === 'pompes')
      expect(lignes.map((l) => [l.series, l.min, l.max, l.repos])).toEqual([[3, 12, 12, 60], [4, 6, 6, 120], [2, 12, 12, 90]])
    }
  })
  it('SPORT-02 — conserve un atelier personnalisé, y compris dans un programme antérieur', () => {
    const perso = changerSeance(prog, prog.hyrox!.ateliers, (s) => ({ ...s, exercices: s.exercices.map((l, i) => i === 0 ? { ...l, repos: 127 } : l) }))
    const ancien = {
      ...perso, hyrox: { ...perso.hyrox!, ateliers: 'avant' },
      seances: perso.seances.map((s) => s.id === perso.hyrox!.ateliers ? { ...s, id: 'avant', exercices: s.exercices.map((l, i) => ({ ...l, id: `x${i}` })) } : s),
    }
    for (const p of [perso, ancien]) {
      const lignes = seance(passerPalier(p, 2, cat, T + 1), 'Ateliers').exercices
      expect(lignes[0]).toEqual(seance(p, 'Ateliers').exercices[0])
      expect(lignes[1]).toMatchObject({ series: 2, max: 20, repos: 60 })
    }
  })
  const faite = (le: number, ressenti: SeanceFaite['ressenti'], series = 14): SeanceFaite => ({
    id: `f${le}`, seance: prog.hyrox!.ateliers, nom: 'Ateliers', debut: le, fin: le + 1, ressenti, prevu: { series: 14, jours: 3 },
    exercices: [{ exercice: 'rameur', nom: 'Rameur', unite: 'm', series: Array.from({ length: series }, (_, i) => ({ poids: null, nombre: 250, le: le + i })) }],
  })
  it('libre : deux séances réussies font monter, une séance dure ou incomplète ne compte pas', () => {
    const h = prog.hyrox!
    expect(REUSSITES).toBe(2)
    expect(palierPropose(h, [faite(T + 1, 'juste')], T + 9)).toBeNull()
    expect(palierPropose(h, [faite(T + 1, 'juste'), faite(T + 2, 'dur'), faite(T + 3, null, 9)], T + 9)).toBeNull()
    expect(palierPropose(h, [faite(T + 1, 'juste'), faite(T + 2, null)], T + 9)).toEqual({ palier: 2, raison: 'Palier 2 sur 4' })
    // au nouveau palier, on recommence à compter
    const p = passerPalier(prog, 2, cat, T + 10)
    expect(palierPropose(p.hyrox!, [faite(T + 1, 'juste'), faite(T + 2, null)], T + 20)).toBeNull()
    expect(palierPropose({ ...h, palier: 4 }, [faite(T + 1, 'juste'), faite(T + 2, null)], T + 9)).toBeNull()
  })
  it('avec une date : quatre paliers répartis, un par semaine au plus, puis une semaine légère', () => {
    const suivre = (jours: number) => {
      const date = enDate(plusJours(T, jours))
      let p = changerCourse(prog, { qui: 'hommes', division: 'open', date }, T)
      const l: string[] = []
      for (let j = 0; j <= jours + 3; j++) {
        const x = palierPropose(p.hyrox!, [], plusJours(T, j) + 36e6)
        if (!x) continue
        p = passerPalier(p, x.palier, cat, plusJours(T, j) + 36e6)
        l.push(`${jours - j}:${x.palier}`)
      }
      return l
    }
    const long = suivre(84)
    expect(long.map((x) => x.split(':')[1])).toEqual(['2', '3', '4', '1'])
    expect(long.at(-1)).toBe('7:1')
    // une course dans trois semaines : on ne saute pas au palier 4
    expect(suivre(21).map((x) => x.split(':')[1])).toEqual(['2', '1'])
    expect(suivre(5)).toEqual([])
  })
  it('change seulement ce qui vient du programme', () => {
    const s = seance(prog, 'Ateliers')
    const perso = { ...prog, seances: prog.seances.map((x) => (x === s ? { ...x, exercices: [...x.exercices, { id: 'moi', exercice: 'curl', series: 3, min: 10, max: 12, repos: 60 }] } : x)) }
    const p = passerPalier(perso, 4, cat, T)
    expect(seance(p, 'Ateliers').exercices.map((l) => [l.series, l.max])).toEqual([...ATELIERS.map((a) => [1, a.total]), [3, 12]])
    expect(seance(p, 'Course et ateliers').exercices.map((l) => l.max)).toEqual([1000, 50, 1000, 80, 1000, 100, 1000, 100])
    expect(seance(p, 'Force')).toEqual(seance(prog, 'Force'))
  })
})
