/** Les 27 exercices de la version 2.27 : rien ne manque à aucun, et chaque muscle a au moins trois choix. */
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { DESSINS } from '../dessins'
import { mouvement } from '../scene3d'
import { assembler, enFiches, lireFiche } from '../synchro/fiches'
import { appliquer, renommerExercice, charger, enregistrer, lireDonnees, VIDE, type Donnees } from './base'
import { proposer } from './coach'
import { catalogue, changerPreference, chercherExercices, lirePerso, EXERCICES, MUSCLES, PRECISIONS, trouve, travaille, unOuDeux, type Muscle, type Precision } from './exercices'
import { ZONES } from './genes'
import { PRETS } from './pret'
import type { Profil } from './profil'
import { composer, equivalents, modeles, type Programme } from './programme'
import { points, records, suivis } from './progres'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { commencer, seriefinie, volume, type SeanceFaite } from './seance'

const cat = catalogue(), neufs = EXERCICES.filter((e) => e.horsProposition)
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 45, personnage: 'homme', cibles: [] }
const lue = (nom: string) => { const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/${nom}.json`, 'utf8')); if ('erreur' in s) throw new Error(s.erreur); return s.sauvegarde }

describe('chaque nouvel exercice est complet', () => {
  it('il y en a 27, avec un nom et un identifiant à eux', () => {
    expect(neufs).toHaveLength(27)
    expect(new Set(EXERCICES.map((e) => e.id)).size).toBe(EXERCICES.length)
    expect(new Set(EXERCICES.map((e) => e.nom)).size).toBe(EXERCICES.length)
  })
  it.each(neufs.map((e) => [e.nom, e] as const))('%s', (_, e) => {
    expect(e.consigne.length).toBeGreaterThan(20)
    expect(e.consigne.length).toBeLessThan(95)
    expect(e.muscles.length).toBeGreaterThan(0)
    expect(e.unite).toBe('rep')
    // un dessin et un mouvement à lui, pas celui d'un autre
    const m = mouvement(e.id)!
    expect(DESSINS).toContain(m)
    expect(EXERCICES.filter((x) => mouvement(x.id) === m).map((x) => x.id)).toEqual([e.id])
    // de quoi le remplacer
    expect(equivalents(e, cat, profil).length).toBeGreaterThanOrEqual(2)
    // ses gênes ; comme « Tirage vertical », la prise serrée ne force sur aucune zone en particulier
    if (e.id !== 'tirage-serre') expect(Object.values(ZONES).some((z) => z.exercices.has(e.id))).toBe(true)
    if (e.charge) expect(proposer({ series: 3, min: 8, max: 12 }, e, { historique: [], pesees: [{ le: 1, kg: 70 }], profil }, 2)).toBeNull()
  })
  it('les zones ne nomment que des exercices qui existent', () => {
    for (const [nom, z] of Object.entries(ZONES)) for (const id of z.exercices) expect(cat.has(id), `${nom} : ${id}`).toBe(true)
  })
})

describe('le choix', () => {
  it('au moins trois exercices visent chaque famille et chaque partie, en salle', () => {
    const n = (m: Muscle, p?: Precision) => EXERCICES.filter((e) => travaille(e, m, p) === 'vise').length
    for (const m of Object.keys(MUSCLES) as Muscle[]) expect(n(m), m).toBeGreaterThanOrEqual(3)
    for (const p of Object.keys(PRECISIONS) as Precision[]) expect(n(PRECISIONS[p].de, p), p).toBeGreaterThanOrEqual(3)
  })
  it('le programme proposé ne prend jamais un nouvel exercice', () => {
    for (const objectif of ['force', 'muscle', 'forme', 'hyrox'] as const) for (const lieu of ['salle', 'maison'] as const) for (const jours of [2, 3, 4, 5, 6] as const) {
      const p: Profil = { ...profil, objectif, lieu, jours, duree: 75, materiel: ['halteres', 'banc', 'barre'] }, vus = new Map<string, number>()
      for (const m of modeles(p)) for (const l of composer(m, p, cat, vus).exercices) expect(cat.get(l.exercice)!.horsProposition, l.exercice).toBeUndefined()
    }
  })
  it('« 2 × » pour les poulies à deux poignées, jamais pour une barre ou une seule poignée', () => {
    expect(['ecartes-poulie', 'oiseau-poulie', 'curl-marteau', 'squat-bulgare', 'shrugs-halteres'].map((x) => unOuDeux(cat.get(x)!))).toEqual([true, true, true, true, true])
    expect(['shrugs-barre', 'pull-over-poulie', 'elevations-poulie', 'leg-curl', 'dips', 'crunch', 'triceps-poulie'].map((x) => unOuDeux(cat.get(x)!))).toEqual([false, false, false, false, false, false, false])
  })
  it('la recherche comprend le nom anglais', () => {
    const premier = (mots: string) => EXERCICES.filter((e) => trouve(e, mots) === 2).map((e) => e.id)
    expect(premier('Leg Curl')).toEqual(['leg-curl'])
    expect(premier('hammer curl')).toEqual(['curl-marteau'])
    expect(premier('shrugs')).toEqual(['shrugs-barre', 'shrugs-halteres'])
    expect(premier('deadlift')).toEqual(['souleve', 'souleve-roumain'])
    expect(premier('ecartes a la poulie')).toEqual(['ecartes-poulie'])
    expect(premier('haussements d’épaules')).toEqual(premier('haussements d\'epaules'))
    for (const mots of ['hip thrust', 'hip raise', 'Hip raisers']) expect(premier(mots), mots).toContain('hip-thrust')
    expect(EXERCICES.filter((e) => /hip.?(thrust|raise)/i.test(e.nom))).toHaveLength(1)
  })
})

describe('le programme d’essai de l’ancienne app', () => {
  beforeEach(() => { globalThis.indexedDB = new IDBFactory() })
  const brut = JSON.parse(readFileSync('src/donnees/anciennes/fit-app-0.19.json', 'utf8')) as Pick<Donnees, 'programme' | 'autres' | 'perso' | 'historique'>
  it('ses 19 exercices existent tous, comptés pareil', () => {
    const prets = brut.perso.filter((p) => p.id.startsWith('perso-pret-'))
    expect(prets.map((p) => p.id).sort()).toEqual(Object.keys(PRETS).sort())
    for (const p of prets) expect([cat.get(PRETS[p.id])?.unite, cat.get(PRETS[p.id])?.charge], p.nom).toEqual(['rep', true])
    expect([cat.get(PRETS['perso-pret-poignets-extension'])!.muscles, cat.get(PRETS['perso-pret-poignets-flexion'])!.muscles]).toEqual([['avantbras'], ['avantbras']])
  })
  it('restauré, il est relié aux vrais exercices, sans rien perdre', () => {
    const d = lue('fit-app-0.19'), sans = (x: unknown) => JSON.stringify(x)
    expect(sans(d)).not.toContain('perso-pret-')
    // ce qu'elle a créé elle-même reste
    expect(d.perso).toEqual(brut.perso.filter((p) => !p.id.startsWith('perso-pret-')))
    // les mêmes lignes, dans le même ordre, avec leurs supersets et « 2 × »
    const lignes = (p: Programme) => p.seances.map((s) => s.exercices.map(({ exercice, ...l }) => [PRETS[exercice] ?? exercice, l]))
    expect(lignes(d.programme!)).toEqual(lignes(brut.programme!))
    // les mêmes séances : séries, poids, dates, volume
    const simple = (h: SeanceFaite[]) => h.map((f) => ({ ...f, exercices: f.exercices.map(({ nom: _, exercice, ...e }) => ({ ...e, exercice: PRETS[exercice] ?? exercice })) }))
    expect(simple(d.historique)).toEqual(simple(brut.historique))
    expect(d.historique.reduce((v, f) => v + volume(f), 0)).toBe(brut.historique.reduce((v, f) => v + volume(f), 0))
    // une courbe et des records par vrai exercice, avec son vrai nom
    const avant = suivis(brut.historique), apres = suivis(d.historique)
    for (const [ancien, vrai] of Object.entries(PRETS)) {
      const a = avant.find((s) => s.id === ancien)!, b = apres.find((s) => s.id === vrai)!
      expect(points(b, 'poids'), vrai).toEqual(points(a, 'poids'))
      expect(records(b)).toEqual(records(a))
      expect(b.nom).toBe(cat.get(vrai)!.nom)
    }
  })
  it('déjà dans la v2 avant cette version : relié aussi, séance ouverte comprise, et la suite s’enregistre', async () => {
    // écrit tel quel, comme l'aurait fait une version d'avant
    const { profil: p, programme, autres, perso, historique } = brut as Donnees
    const ouverte = commencer({ id: 's', nom: 'Essai', exercices: programme!.seances[0].exercices.map((l) => ({ ...l, exercice: 'curl' })) }, cat, [], 'ouverte', 1000)
    await enregistrer({ profil: p, programme, autres, perso, encours: { ...ouverte, lignes: ouverte.lignes.map((l, i) => ({ ...l, exercice: programme!.seances[0].exercices[i].exercice, nom: 'Ancien nom' })) }, seances: historique })
    const d = await charger()
    expect(JSON.stringify(d)).not.toContain('perso-pret-')
    expect(d.encours!.lignes[1]).toMatchObject({ exercice: 'curl-incline', nom: 'Curl incliné haltères' })
    expect(d.historique).toHaveLength(historique.length)
    await enregistrer({ encours: seriefinie(d.encours!, d.historique, 2000), perso: [...d.perso, { id: 'perso-neuf', nom: 'À moi', muscle: 'dos', materiel: 'salle', unite: 'rep' }] }, d)
    const e = await charger()
    expect(JSON.stringify(e)).not.toContain('perso-pret-')
    expect(e.perso.map((x) => x.id)).toEqual([...d.perso.map((x) => x.id), 'perso-neuf'])
    expect(e.programme).toEqual(d.programme)
  })
  it('venu d’un autre téléphone par la synchronisation : pareil', () => {
    const avant = { ...VIDE, ...(brut as Donnees) }, f = enFiches(avant)
    const lu = new Map([...f].map(([cle, x]) => { const y = lireFiche(cle, x, brut.perso); expect(y, cle).not.toBeNull(); return [cle, y] }))
    const d = assembler(lu, { ...VIDE })
    expect(JSON.stringify(d)).not.toContain('perso-pret-')
    expect(d.programme!.seances).toEqual(lue('fit-app-0.19').programme!.seances)
  })
  it('un exercice créé à la main qui porte le même nom ne se transforme pas', () => {
    const perso = [{ id: 'perso-a', nom: 'Leg curl', muscle: 'ischios', materiel: 'salle', unite: 'rep' }]
    const d = lireDonnees({ profil, perso, programme: { id: 'p', nom: 'P', base: '', seances: [{ id: 's', nom: 'S', exercices: [{ id: 'l', exercice: 'perso-a', series: 3, min: 8, max: 12, repos: 60 }] }], plan: [] } })!
    expect([d.perso, d.programme!.seances[0].exercices[0].exercice]).toEqual([perso, 'perso-a'])
    expect(lireSauvegarde(JSON.stringify(creerSauvegarde(d)))).toMatchObject({ sauvegarde: { perso } })
  })
})

describe('Choix du catalogue', () => {
  const avec = (id: string) => catalogue(changerPreference([], cat.get(id)!, 'favori'))
  const sans = (id: string) => catalogue(changerPreference([], cat.get(id)!, 'ecarte'))
  it('croise muscle et équipement, y compris sans accents et dans un autre ordre', () => {
    const liste = (q: string) => chercherExercices(EXERCICES, q, profil).map((e) => e.id)
    expect(liste('dos haltères')).toContain('rowing-halteres')
    expect(liste('HALTERES   Dos')).toEqual(liste('dos haltères'))
    expect(liste('dos haltères')).not.toContain('rowing-barre')
    expect(liste('jambes poids du corps')).toContain('squat-corps')
    expect(liste('sans matériel')).toContain('pompes')
    expect(liste('hammer curl')).toContain('curl-marteau')
  })
  it('retrouve un exercice renommé par ses deux noms et conserve son choix', () => {
    const perso = changerPreference([], cat.get('squat')!, 'favori')
    const d = { ...VIDE, profil, perso }
    const apres = appliquer(d, renommerExercice(d, 'squat', 'Mon mouvement'))
    const e = catalogue(apres.perso).get('squat')!
    expect(e.preference).toBe('favori')
    expect(trouve(e, 'mon mouvement')).toBe(2)
    expect(trouve(e, 'squat à la barre')).toBe(2)
    const x = changerPreference(apres.perso, e, 'ecarte')
    expect(x).toEqual([{ id: 'squat', nom: 'Mon mouvement', preference: 'ecarte' }])
    expect(changerPreference(x, e, 'ecarte')).toEqual([{ id: 'squat', nom: 'Mon mouvement' }])
    expect(lirePerso({ ...x[0], preference: 'inconnue' })).toEqual({ id: 'squat', nom: 'Mon mouvement' })
  })
  it('garde exercice personnel, favoris et exclusions en sauvegarde et en synchronisation', () => {
    const d = { ...VIDE, ...lue('format-27') }
    const perso = d.perso
    expect(lireSauvegarde(JSON.stringify(creerSauvegarde(d)))).toMatchObject({ sauvegarde: { perso } })
    const fiches = new Map([...enFiches(d)].map(([k, v]) => [k, lireFiche(k, v, perso)]))
    const autre = assembler(fiches, { ...VIDE })
    expect(autre.perso).toHaveLength(3)
    expect(autre.perso).toEqual(expect.arrayContaining(perso))
    expect(autre.programme!.seances).toEqual(d.programme!.seances)
    const c = catalogue(autre.perso)
    const reset = changerPreference(autre.perso, c.get('perso-abc')!, 'favori')
    expect(reset.find((x) => x.id === 'perso-abc')).toEqual({ id: 'perso-abc', nom: 'Mon mouvement', muscle: 'dos', materiel: 'corps', unite: 'rep' })
    const choix = [...c.values()]
    expect(chercherExercices(choix, '', profil, 'ecarte').map((x) => x.id)).toEqual(['squat'])
    expect(chercherExercices(choix, '', profil, 'favori').map((x) => x.id)).toEqual(['curl-marteau', 'perso-abc'])
    expect(chercherExercices(choix, 'squat', profil).some((x) => x.id === 'squat')).toBe(false)
  })
  it('n’inclut un favori complémentaire que si son rôle, le matériel et les gênes le permettent', () => {
    const c = avec('curl-marteau')
    const ids = (s: Programme['seances'][number]) => s.exercices.map((x) => x.exercice)
    expect(ids(composer('tirer', profil, c))).toContain('curl-marteau')
    expect(ids(composer('tirer', { ...profil, lieu: 'maison' }, c))).not.toContain('curl-marteau')
    expect(ids(composer('tirer', profil, c, new Map(), [{ zone: 'coude', cote: 'd', evite: true, le: 1 }]))).not.toContain('curl-marteau')
    expect(ids(composer('jambes', profil, avec('leg-extension')))).not.toContain('leg-extension')
    expect(ids(composer('jambes', { ...profil, niveau: 'debutant' }, avec('squat')))).not.toContain('squat')
  })
  it('ne propose pas un mouvement écarté en remplacement ou dans un nouveau programme', () => {
    const c = sans('squat')
    expect(equivalents(c.get('presse')!, c, profil).some((x) => x.id === 'squat')).toBe(false)
    expect(composer('jambes', profil, c).exercices.some((x) => x.exercice === 'squat')).toBe(false)
    expect(c.get('squat')).toBeDefined()
  })
})
