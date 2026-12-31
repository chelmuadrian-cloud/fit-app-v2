import { afterEach, expect, it, vi } from 'vitest'
import { demarrerNavigation, finirQuestions, noterNavigation, ongletProgres, ouvrirDepuis, origineBilanIA, origineSeance, provenance, visite } from './navigation'

afterEach(() => vi.unstubAllGlobals())

function navigateur() {
  const h = { state: null as unknown, replaceState: (s: unknown) => { h.state = s }, go: vi.fn() }
  const l = { hash: '' }
  vi.stubGlobal('history', h)
  vi.stubGlobal('location', l)
  demarrerNavigation()
  const ouvrir = (page: string, etat: unknown = null) => {
    l.hash = '#/' + page
    h.state = etat
    noterNavigation()
    return h.state
  }
  return { h, l, ouvrir }
}

it('ouvre Progrès sur les séances en essai et garde les fiches dans leur onglet', () => {
  expect(ongletProgres(undefined, false, true)).toBe('seances')
  expect(ongletProgres('seances', false, true)).toBe('seances')
  expect(ongletProgres('exercices', false, true)).toBe('exercices')
  expect(ongletProgres('objectif', false, true)).toBe('objectifs')
  expect(ongletProgres('objectifs', false, true)).toBe('objectifs')
  expect(ongletProgres(undefined, false, false)).toBe('objectifs')
})

it('revient au bon onglet après Bilan IA, même après avoir rechargé la page', () => {
  const { ouvrir } = navigateur()
  for (const onglet of ['progres', 'progres/seances', 'progres/exercices', 'progres/objectifs']) {
    ouvrir(onglet)
    ouvrir('progres/ia')
    expect(origineBilanIA()).toBe(onglet)
    demarrerNavigation()
    expect(origineBilanIA()).toBe(onglet)
  }
})

it('revient à Progrès pour un accès direct au bilan ou une provenance hors onglet', () => {
  const { ouvrir } = navigateur()
  expect(origineBilanIA()).toBe('progres')
  ouvrir('progres/objectif/0')
  ouvrir('progres/ia')
  expect(origineBilanIA()).toBe('progres')
})

it('conserve les heures en premier dans Mon sport et permet de revoir les séances', () => {
  expect(ongletProgres(undefined, true, true)).toBe('heures')
  expect(ongletProgres('seances', true, true)).toBe('seances')
  expect(ongletProgres('exercices', true, true)).toBe('exercices')
})

it('revient à la liste de séances, au calendrier ou aux dates du mouvement, avec un repli sûr', () => {
  const { ouvrir } = navigateur()
  expect(origineSeance('programme')).toBe('programme')
  for (const a of ['salle/mois/2026-12-29', 'salle/jour/2026-12-29', 'programme/mois/jour/2026-12-29', 'progres', 'progres/seances', 'progres/exercice/presse/seances']) {
    ouvrir(a)
    ouvrir('progres/seance/abc')
    demarrerNavigation()
    expect(origineSeance('programme')).toBe(a)
  }
  expect(origineSeance('programme', true)).toBe('progres/exercices')
})

it('conserve deux défilements par visite et oublie la branche remplacée', () => {
  const { ouvrir } = navigateur()
  const liste = ouvrir('programme')
  visite().set('liste1', 155).set('liste2', 1359)
  ouvrir('progres/seance/abc')
  visite().set('page', 5)
  ouvrir('programme', liste)
  expect([...visite().values()]).toEqual([155, 1359])
  ouvrir('progres/seance/abc')
  expect(visite().size).toBe(0)
  expect(provenance()).toBe('programme')
})

it('ouvre le réglage d’un exercice créé sans empiler les écrans de sélection', () => {
  const { h, l, ouvrir } = navigateur()
  const parent = 'programme/p/seance/a'
  const etat = ouvrir(parent)
  ouvrir('programme/p/ajouter/a')
  ouvrir('programme/p/ajouter/a/exo')
  ouvrirDepuis(parent, 'programme/p/ligne/a/b')
  expect(h.go).toHaveBeenCalledWith(-2)
  ouvrir(parent, etat)
  expect(l.hash).toBe('#/programme/p/ligne/a/b')
})

it('ne remonte les questions qu’à la validation du profil', () => {
  const { h, l, ouvrir } = navigateur()
  const depart = ouvrir('salle')
  for (let n = 1; n <= 6; n++) ouvrir('questions/' + n)
  expect(h.go).not.toHaveBeenCalled()
  finirQuestions()
  expect(h.go).toHaveBeenCalledWith(-6)
  ouvrir('salle', depart)
  expect(l.hash).toBe('#/moi/personnage/depart')
})
