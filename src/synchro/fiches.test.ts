import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { creerSauvegarde, FORMAT, lireSauvegarde } from '../donnees/sauvegarde'
import { VIDE } from '../donnees/base'
import { TENUE } from '../donnees/boutique'
import { dupliquer } from '../donnees/programme'
import { assembler, canon, cleSeance, dateParDefaut, differences, enFiches, genreDe, lireFiche, LISTES, PORTEE, resoudre, type Listes } from './fiches'

const sauvegarde = (n: number) => {
  const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8'))
  if ('erreur' in s) throw new Error(s.erreur)
  return s.sauvegarde
}
const listes = (d: Listes): Listes => Object.fromEntries(LISTES.map((k) => [k, d[k]])) as Listes
const complet = (): Listes => {
  const s = sauvegarde(10), p = s.programme!
  return listes({ ...s, autres: [...s.autres, dupliquer(p, 'De côté', 5)], profil: { ...s.profil!, taille: 178, age: { ans: 34, le: 1_700_000_000_000 }, cibles: [{ quoi: 'poids', valeur: 75, depart: 78.25 }] }, pesees: [{ le: 1_700_000_000_000, kg: 78.25 }, { le: 1_700_600_000_000, kg: 77.25 }] })
}

describe('découper et rassembler', () => {
  it('ARCH-01 — le stockage, les fiches et le JSON respectent la portée de chaque champ', () => {
    expect(Object.keys(PORTEE).sort()).toEqual(Object.keys(VIDE).sort())
    const { app: _, format: _f, creeLe: _c, ...json } = creerSauvegarde(VIDE)
    const attendus = Object.keys(PORTEE).filter((k) => PORTEE[k as keyof typeof PORTEE] !== 'telephone')
    expect(Object.keys(json).sort()).toEqual(attendus.sort())
    expect(Object.keys(assembler(enFiches(VIDE), VIDE)).sort()).toEqual([...LISTES].sort())
    expect(PORTEE.genes).toBe('sauvegarde')
    expect(PORTEE.historique).toBe('seances')
    expect(PORTEE.encours).toBe('telephone')
  })
  it('toutes les anciennes sauvegardes reviennent à l’identique', () => {
    for (let n = 1; n <= FORMAT; n++) {
      const d = listes(sauvegarde(n))
      expect(canon(assembler(enFiches(d), d)), `format ${n}`).toBe(canon(d))
    }
    const d = complet()
    expect(canon(assembler(enFiches(d), d))).toBe(canon(d))
    expect(canon(assembler(enFiches(VIDE), VIDE))).toBe(canon(listes(VIDE)))
  })
  it('chaque fiche passe par du texte et se relit telle quelle', () => {
    for (let n = 1; n <= FORMAT; n++) {
      const s = sauvegarde(n)
      for (const [cle, x] of [...enFiches(s), ...s.historique.map((f): [string, unknown] => [cleSeance(f.id), f])]) expect(canon(lireFiche(cle, JSON.parse(JSON.stringify(x)), s.perso)), cle).toBe(canon(x))
    }
    const d = complet()
    for (const [cle, x] of enFiches(d)) expect(canon(lireFiche(cle, JSON.parse(JSON.stringify(x)), d.perso)), cle).toBe(canon(x))
  })
  it('l’âge, la taille, le poids et son objectif ne sont que dans les fiches du corps', () => {
    const f = enFiches(complet())
    const autres = JSON.stringify([...f].filter(([cle]) => !['corps', 'pesee'].includes(genreDe(cle))))
    expect(autres).not.toMatch(/"taille"|"age"|7[78]\.25|"quoi":"poids"/)
    expect(f.get('corps/profil')).toMatchObject({ taille: 178, age: { ans: 34 }, cible: { quoi: 'poids' } })
    expect([...f.keys()].filter((x) => genreDe(x) === 'pesee')).toHaveLength(2)
  })
  it('refuse une fiche illisible ou qui ne porte pas son nom', () => {
    const s = sauvegarde(10), f = s.historique[0], p = s.programme!
    for (const [cle, x] of [['seance/autre', f], ['programme/autre', p], [cleSeance(f.id), { ...f, exercices: 'x' }], [cleSeance(f.id), null], ['pesee/5', { le: 6, kg: 70 }], ['reglage/profil', { objectif: 'x' }], ['reglage/suivi', { id: 5 }], ['reglage/buts', 'x'], ['corps/profil', { cible: { quoi: 'dc', valeur: 80, depart: 60 } }], ['autre/x', {}]] as [string, unknown][]) expect(lireFiche(cle, x, s.perso), cle).toBeNull()
  })
  it('un exercice inconnu empêche de lire le programme, plutôt que de l’abîmer', () => {
    const s = sauvegarde(10), p = structuredClone(s.programme!)
    p.seances[0].exercices[0].exercice = 'perso-inconnu'
    expect(lireFiche(`programme/${p.id}`, p, [])).toBeNull()
  })
})

describe('ce qui a changé', () => {
  it('ne voit que la fiche touchée', () => {
    const d = complet(), p = d.programme!
    const cles = (x: Partial<Listes>) => { const { mises, enlevees } = differences(enFiches(d), enFiches({ ...d, ...x })); return [[...mises.keys()], enlevees] }
    expect(cles({})).toEqual([[], []])
    expect(cles({ programme: { ...p, nom: 'Neuf' } })).toEqual([[`programme/${p.id}`], []])
    expect(cles({ autres: [] })).toEqual([[], d.autres.map((x) => `programme/${x.id}`)])
    expect(cles({ programme: d.autres[0], autres: [p, ...d.autres.slice(1)] })).toEqual([['reglage/suivi'], []])
    expect(cles({ profil: { ...d.profil!, taille: 180 } })).toEqual([['corps/profil'], []])
    expect(cles({ profil: { ...d.profil!, jours: 2 } })).toEqual([['reglage/profil'], []])
    expect(cles({ pesees: d.pesees.slice(1) })).toEqual([[], [`pesee/${d.pesees[0].le}`]])
  })
  it('un exercice créé ne s’enlève jamais', () => {
    const e = { id: 'perso-x', nom: 'X' } as never
    expect(differences(enFiches({ ...VIDE, perso: [e] }), enFiches(VIDE)).enlevees).toEqual([])
  })
})

describe('deux versions de la même fiche', () => {
  const s = sauvegarde(10), f = s.historique[0], g = { ...f, nom: 'Changée' }, p = s.programme!
  it('séance : la plus récente reste, l’autre est gardée', () => {
    expect(resoudre('seance/x', { contenu: f, le: 2 }, { contenu: g, le: 1 }, 9)).toEqual({ garder: f, perdu: 'la-bas' })
    expect(resoudre('seance/x', { contenu: f, le: 1 }, { contenu: g, le: 2 }, 9)).toEqual({ garder: g, perdu: 'ici' })
    // à égalité, la même réponse sur tous les téléphones
    expect(resoudre('seance/x', { contenu: f, le: 2 }, { contenu: g, le: 2 }, 9)).toEqual({ garder: g, perdu: 'ici' })
  })
  it('une suppression cède à une modification, et rien ne se perd si c’est pareil', () => {
    expect(resoudre('seance/x', { contenu: null, le: 5 }, { contenu: g, le: 1 }, 9)).toEqual({ garder: g, perdu: null })
    expect(resoudre('seance/x', { contenu: f, le: 1 }, { contenu: null, le: 5 }, 9)).toEqual({ garder: f, perdu: null })
    expect(resoudre('seance/x', { contenu: null, le: 1 }, { contenu: null, le: 5 }, 9)).toEqual({ garder: null, perdu: null })
    expect(resoudre('seance/x', { contenu: f, le: 1 }, { contenu: structuredClone(f), le: 5 }, 9).perdu).toBeNull()
  })
  it('programme : les deux restent, avec des noms et des identifiants différents', () => {
    const q = { ...p, nom: 'Le mien, avec un nom vraiment très long' }
    const r = resoudre(`programme/${p.id}`, { contenu: q, le: 9 }, { contenu: p, le: 1 }, 20)
    expect(r.garder).toBe(p)
    expect(r.copie!.id).not.toBe(p.id)
    expect(r.copie!.nom).toMatch(/\(autre version\)$/)
    expect(lireFiche(`programme/${r.copie!.id}`, r.copie, s.perso)).toBeTruthy()
  })
  it('achats et trophées : tout est réuni, une seule fois', () => {
    const a = { id: 'a', le: 2 }, b = { id: 'b', le: 1 }
    const r = resoudre('reglage/boutique', { contenu: { v: 2, achats: [a], tenue: { ...TENUE, peau: 1 } }, le: 1 }, { contenu: { v: 2, achats: [a, b], tenue: { ...TENUE, peau: 2 } }, le: 2 }, 9)
    expect(r).toMatchObject({ garder: { achats: [b, a], tenue: { peau: 2 } }, perdu: null })
  })
  it('sans date connue, le réglage du téléphone cède à celui du compte', () => {
    expect([dateParDefaut('reglage/profil', {}), dateParDefaut('seance/x', f), dateParDefaut('pesee/5', { le: 5, kg: 70 })]).toEqual([0, f.fin, 5])
  })
})
